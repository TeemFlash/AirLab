import os, uuid
from datetime import date
import pytest,oracledb
from fastapi import HTTPException
from fastapi.testclient import TestClient
from pydantic import ValidationError
from .app import app,Booking,create_booking

def body(**kw):
    data=dict(request_id=uuid.uuid4(),flight_id=101,fare_class='ECONOMY',full_name='QA Test Passenger',email=f'qa-{uuid.uuid4().hex[:12]}@example.org',city='Almaty',birth_date=date(2000,1,1),consent=True)
    data.update(kw);return Booking(**data)

@pytest.mark.parametrize('changes',[{'birth_date':date(2099,1,1)},{'consent':False},{'email':'not-an-email'},{'fare_class':'FIRST'},{'full_name':'  '}])
def test_validation(changes):
    with pytest.raises(ValidationError):body(**changes)

def test_catalog_filters_and_csrf():
    with TestClient(app) as c:
        catalog=c.get('/api/catalog').json()
        assert {a['iata_code'] for a in catalog['airports']}=={'ALA','NQZ','IST','DXB'}
        assert catalog['flight_count']==12 and catalog['route_count']==4
        flights=c.get('/api/flights?departure=1&arrival=15&fare_class=BUSINESS').json()['flights']
        assert len(flights)==3 and all(f['price']==222000 and f['fare_class']=='BUSINESS' for f in flights)
        assert c.get('/api/flights?departure=1&arrival=1').status_code==422
        assert c.get('/api/flights?departure=19&arrival=20').json()['flights']==[]
        assert c.post('/api/bookings',json=body().model_dump(mode='json')).status_code==403

def test_all_routes_and_available_dates_match_oracle_results():
    with TestClient(app) as client:
        catalog=client.get('/api/catalog').json()
        response=client.get('/api/flights')
        assert response.status_code==200
        all_flights=response.json()['flights']
        assert len(all_flights)==catalog['flight_count']==12
        assert {(f['departure_code'],f['arrival_code']) for f in all_flights}=={
            ('ALA','IST'),('NQZ','ALA'),('ALA','DXB'),('IST','ALA'),
        }
        for route in catalog['routes']:
            for day in route['dates']:
                selected=client.get('/api/flights',params={
                    'departure':route['departure_airport_id'],
                    'arrival':route['arrival_airport_id'],'day':day,
                }).json()['flights']
                assert selected
                assert all(f['departure_code']==route['departure_code']
                           and f['arrival_code']==route['arrival_code']
                           and f['departure_time'].startswith(day) for f in selected)
        arriving=client.get('/api/flights?arrival=1').json()['flights']
        assert len(arriving)==6 and all(f['arrival_code']=='ALA' for f in arriving)
        departing=client.get('/api/flights?departure=1').json()['flights']
        assert len(departing)==6 and all(f['departure_code']=='ALA' for f in departing)


def test_empty_date_does_not_silently_return_different_flights():
    with TestClient(app) as client:
        for day in ('2026-10-01','2099-01-01'):
            response=client.get('/api/flights',params={'day':day})
            assert response.status_code==200 and response.json()['flights']==[]
        assert client.get('/api/flights?day=not-a-date').status_code==422
        assert len(client.get('/api/flights').json()['flights'])==12


def test_oracle_booking_retry_and_rollback():
    with oracledb.connect(user=os.environ['ORACLE_USER'],password=os.environ['ORACLE_PASSWORD'],dsn=os.environ['ORACLE_DSN']) as conn:
        data=body();r=create_booking(conn,data,'test-session',commit=False)
        assert r['status']=='RESERVED' and r['price']==92500
        assert create_booking(conn,data,'test-session',commit=False)['ticket_no']==r['ticket_no']
        with conn.cursor() as c:
            c.execute('SELECT COUNT(*) FROM BARRY.A9_TICKETS WHERE ticket_no=:n',n=r['ticket_no']);assert c.fetchone()[0]==1
        conn.rollback()
        with conn.cursor() as c:
            c.execute('SELECT COUNT(*) FROM BARRY.A9_TICKETS WHERE ticket_no=:n',n=r['ticket_no']);assert c.fetchone()[0]==0
            c.execute('SELECT COUNT(*) FROM BARRY.A9_PASSENGERS WHERE email=:email',email=str(data.email));assert c.fetchone()[0]==0
        with pytest.raises(HTTPException) as e:create_booking(conn,body(flight_id=1),'test-session',commit=False)
        assert e.value.status_code==409


def test_tour_catalog_contains_outbound_flight_and_hotel():
    with TestClient(app) as client:
        response=client.get('/api/tours')
        assert response.status_code==200
        tours=response.json()['tours']
        assert {t['arrival_code'] for t in tours}=={'ALA','IST','DXB'}
        for tour in tours:
            assert tour['educational'] and tour['hotel_name'].endswith('Study Hotel')
            assert tour['price']>tour['flight_price']>0
            assert (date.fromisoformat(tour['check_out'])-date.fromisoformat(tour['check_in'])).days==tour['nights']
            flights=client.get('/api/flights',params={'fare_class':tour['fare_class']}).json()['flights']
            flight=next(f for f in flights if f['flight_id']==tour['flight_id'])
            assert flight['price']==tour['flight_price']


def test_tour_booking_price_retry_and_atomic_rollback():
    with oracledb.connect(user=os.environ['ORACLE_USER'],password=os.environ['ORACLE_PASSWORD'],dsn=os.environ['ORACLE_DSN']) as conn:
        data=body(tour_id=1)
        result=create_booking(conn,data,'tour-test-session',commit=False)
        assert result['tour_id']==1 and result['price']==182500 and result['flight_price']==92500
        assert result['hotel_name']=='Bosphorus Study Hotel' and result['nights']==3
        assert create_booking(conn,data,'tour-test-session',commit=False)==result
        with conn.cursor() as c:
            c.execute('''SELECT t.price,b.total_price,b.nights FROM BARRY.AL_WEB_TOUR_BOOKINGS b
                JOIN BARRY.A9_TICKETS t ON t.ticket_id=b.ticket_id WHERE t.ticket_no=:no''',no=result['ticket_no'])
            assert c.fetchall()==[(92500,182500,3)]
        with pytest.raises(HTTPException) as mismatch:
            create_booking(conn,data.model_copy(update={'tour_id':None}),'tour-test-session',commit=False)
        assert mismatch.value.status_code==409
        conn.rollback()
        with conn.cursor() as c:
            c.execute('SELECT COUNT(*) FROM BARRY.A9_TICKETS WHERE ticket_no=:no',no=result['ticket_no'])
            assert c.fetchone()[0]==0
            c.execute('SELECT COUNT(*) FROM BARRY.AL_WEB_REQUESTS WHERE request_id=:rid',rid=str(data.request_id))
            assert c.fetchone()[0]==0
            c.execute('SELECT COUNT(*) FROM BARRY.A9_PASSENGERS WHERE email=:email',email=str(data.email))
            assert c.fetchone()[0]==0
        for changes in ({'tour_id':999},{'tour_id':1,'flight_id':102},{'tour_id':1,'fare_class':'BUSINESS'}):
            with pytest.raises(HTTPException) as error:
                create_booking(conn,body(**changes),'tour-test-session',commit=False)
            assert error.value.status_code==409
