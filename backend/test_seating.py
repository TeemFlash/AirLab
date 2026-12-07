import hashlib,json,os,uuid,time
from concurrent.futures import ThreadPoolExecutor
from datetime import date
import pytest,oracledb
from fastapi import HTTPException
from fastapi.testclient import TestClient
from .app import app,Booking,create_booking
from .seating import CABINS,cabin_layout,seat_inventory
from .test_app import body


def connection():
    return oracledb.connect(user=os.environ['ORACLE_USER'],password=os.environ['ORACLE_PASSWORD'],dsn=os.environ['ORACLE_DSN'])


@pytest.mark.parametrize('model',CABINS)
def test_reference_cabin_has_exact_capacity_and_positions(model):
    cabin=cabin_layout(model,CABINS[model]['capacity'])
    assert len(cabin['seats'])==cabin['capacity']
    assert len({s['number'] for s in cabin['seats']})==cabin['capacity']
    assert all(s['position']=='window' for s in cabin['seats'] if s['letter'] in 'AF')
    if model=='Embraer 190':assert all(s['position']!='middle' for s in cabin['seats'])
    if model=='Airbus A321':assert all(s['position']=='aisle' for s in cabin['seats'] if s['number'] in ('37B','37E'))


def test_seat_api_has_no_passenger_information():
    with TestClient(app) as client:
        flights=client.get('/api/flights').json()['flights']
        for flight in flights[:4]:
            response=client.get(f"/api/flights/{flight['flight_id']}/seats")
            assert response.status_code==200
            data=response.json()
            assert data['remaining']==flight['remaining']
            assert len(data['seats'])==data['capacity']
            assert all(set(s)<=set('number row letter position zone wing exit near_service occupied'.split()) for s in data['seats'])
        assert client.get('/api/flights/999999/seats').status_code==404


def test_selected_seat_receipt_retry_and_atomic_rollback():
    with connection() as conn:
        data=body(seat_no='5A')
        result=create_booking(conn,data,'seats-test',commit=False)
        assert result['seat_no']=='5A'
        assert create_booking(conn,data,'seats-test',commit=False)==result
        with conn.cursor() as c:
            inventory=seat_inventory(c,101,cabin_layout('Airbus A320',180))
            assert next(s for s in inventory['seats'] if s['number']=='5A')['occupied']
        conn.rollback()
        with conn.cursor() as c:
            c.execute('SELECT COUNT(*) FROM BARRY.A9_TICKETS WHERE ticket_no=:ticket',ticket=result['ticket_no'])
            assert c.fetchone()[0]==0
            c.execute('SELECT COUNT(*) FROM BARRY.A9_PASSENGERS WHERE email=:email',email=str(data.email))
            assert c.fetchone()[0]==0


def test_conflict_and_invalid_seat_reject_without_partial_write():
    with connection() as conn:
        first=create_booking(conn,body(seat_no='6A'),'seats-test',commit=False)
        with pytest.raises(HTTPException) as error:create_booking(conn,body(seat_no='6A'),'other-session',commit=False)
        assert error.value.status_code==409
        with conn.cursor() as c:
            c.execute('SELECT COUNT(*) FROM BARRY.A9_TICKETS WHERE ticket_no=:ticket',ticket=first['ticket_no'])
            assert c.fetchone()[0]==0
        for changes in ({'seat_no':'99F'},{'flight_id':103,'seat_no':'5B'}):
            with pytest.raises(HTTPException) as error:create_booking(conn,body(**changes),'seats-test',commit=False)
            assert error.value.status_code==409


def test_database_unique_index_prevents_double_allocation():
    with connection() as conn:
        result=create_booking(conn,body(seat_no='7A'),'seat-index',commit=False)
        with conn.cursor() as c:
            c.execute('SELECT BARRY.AL_WEB_PASSENGER_SEQ.NEXTVAL FROM DUAL');pid=c.fetchone()[0]
            c.execute("INSERT INTO BARRY.A9_PASSENGERS(passenger_id,passenger_no,full_name,email,city,birth_date,registration_date) VALUES(:pid,:pno,'Seat index test',:email,'Almaty',DATE '2000-01-01',SYSDATE)",pid=pid,pno='WEB'+str(pid),email='qa-'+uuid.uuid4().hex[:12]+'@example.org')
            with pytest.raises(oracledb.IntegrityError) as error:
                c.execute("""INSERT INTO BARRY.A9_TICKETS(ticket_id,passenger_id,flight_id,ticket_no,booked_at,status,price,discount,fare_class,region_id,seat_no)
                SELECT BARRY.AL_WEB_TICKET_SEQ.NEXTVAL,:pid,flight_id,:ticket,SYSDATE,status,price,discount,fare_class,region_id,seat_no
                FROM BARRY.A9_TICKETS WHERE ticket_no=:original""",pid=pid,ticket='QA'+uuid.uuid4().hex[:20],original=result['ticket_no'])
            assert 'AL_WEB_ACTIVE_SEAT_UQ' in str(error.value)
        conn.rollback()


@pytest.mark.parametrize('changes',[{'seat_no':'12A'}, {'seat_no':'12A','exit_consent':True,'birth_date':date(2015,1,1)}])
def test_exit_row_conditions_enforced_server_side(changes):
    with connection() as conn:
        with pytest.raises(HTTPException) as error:create_booking(conn,body(**changes),'exit-test',commit=False)
        assert error.value.status_code==422


def test_exit_row_adult_and_automatic_allocation():
    with connection() as conn:
        assert create_booking(conn,body(seat_no='12A',exit_consent=True),'exit-test',commit=False)['seat_no']=='12A'
        conn.rollback()
        result=create_booking(conn,body(),'auto-test',commit=False)
        assert result['seat_no'] and not next(s for s in cabin_layout('Airbus A320',180)['seats'] if s['number']==result['seat_no'])['exit']
        conn.rollback()


def test_old_request_hash_unchanged_without_seat_selection():
    data=body()
    old=data.model_dump(mode='json',exclude={'seat_no','exit_consent'},exclude_none=True)
    expected=hashlib.sha256(json.dumps(old,separators=(',',':'),ensure_ascii=False).encode()).hexdigest()
    with connection() as conn:
        create_booking(conn,data,'hash-test',commit=False)
        with conn.cursor() as c:
            c.execute('SELECT payload_hash FROM BARRY.AL_WEB_REQUESTS WHERE request_id=:rid',rid=str(data.request_id))
            assert c.fetchone()[0]==expected
        conn.rollback()


def test_concurrent_requests_wait_for_flight_lock_without_committing():
    with connection() as first,connection() as second,ThreadPoolExecutor(max_workers=1) as executor:
        first_result=create_booking(first,body(seat_no='8A'),'first',commit=False)
        future=executor.submit(create_booking,second,body(seat_no='8A'),'second',False)
        try:
            time.sleep(.25)
            assert not future.done(), 'second request bypassed the flight lock'
        finally:
            first.rollback()
        try:
            second_result=future.result(timeout=8)
            assert second_result['seat_no']=='8A' and second_result['ticket_no']!=first_result['ticket_no']
        finally:
            second.rollback()
