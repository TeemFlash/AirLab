from contextlib import asynccontextmanager
from datetime import date
from pathlib import Path
import hashlib, hmac, json, logging, os, secrets, time, uuid
import oracledb
from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, EmailStr, Field, field_validator
from typing import Literal
from .seating import cabin_layout, seat_inventory

ROOT = Path(__file__).resolve().parents[1]
for line in (ROOT / '.env').read_text().splitlines():
    if line and not line.startswith('#'):
        k, v = line.split('=', 1)
        os.environ.setdefault(k, v)
KEY = os.environ['SESSION_KEY'].encode()
logger = logging.getLogger('airlab')

@asynccontextmanager
async def lifespan(app):
    app.state.pool = oracledb.create_pool(user=os.environ['ORACLE_USER'], password=os.environ['ORACLE_PASSWORD'], dsn=os.environ['ORACLE_DSN'], min=1, max=5, increment=1)
    yield
    app.state.pool.close()

app = FastAPI(title='Temirlan Airlines / AirLab', lifespan=lifespan)

@app.middleware('http')
async def secure_response(request: Request, call_next):
    response = await call_next(request)
    response.headers['X-Content-Type-Options'] = 'nosniff'
    response.headers['Referrer-Policy'] = 'same-origin'
    response.headers['X-Frame-Options'] = 'DENY'
    if request.url.path.startswith('/api'):
        response.headers['Cache-Control'] = 'no-store'
    return response

@app.exception_handler(oracledb.Error)
async def database_error(request, exc):
    logger.error('Oracle request failed: %s', exc.args[0].code)
    return JSONResponse(status_code=503, content={'detail': 'База временно недоступна. Повторите попытку.'})

def rows(cursor):
    names = [c[0].lower() for c in cursor.description]
    return [dict(zip(names, row)) for row in cursor.fetchall()]

def digest(value):
    return hmac.new(KEY, value.encode(), hashlib.sha256).hexdigest()

def get_session(request):
    cookie = request.cookies.get('airlab_session', '')
    parts = cookie.split('.')
    if len(parts) == 2 and len(parts[0]) == 64 and hmac.compare_digest(digest(parts[0]), parts[1]):
        return parts[0]
    return None

@app.get('/api/session')
def session(request: Request, response: Response):
    token = get_session(request) or secrets.token_hex(32)
    response.set_cookie('airlab_session', token + '.' + digest(token), httponly=True, samesite='strict', max_age=86400)
    return {'csrf': digest('csrf:' + token)}

AIRPORTS_SQL = 'SELECT airport_id, iata_code, city, airport_name, country FROM BARRY.A9_AIRPORTS ORDER BY city'
SCHEDULE_SQL = """
            SELECT f.departure_airport_id,f.arrival_airport_id,
                   TO_CHAR(f.departure_time,'YYYY-MM-DD') day,
                   COUNT(DISTINCT f.flight_id) flight_count,MIN(x.price) min_price
            FROM BARRY.A9_FLIGHTS f
            JOIN BARRY.AL_WEB_FARES x ON x.flight_id=f.flight_id
            WHERE f.departure_time>CAST(SYSTIMESTAMP AT TIME ZONE 'Asia/Almaty' AS TIMESTAMP)
              AND f.status='SCHEDULED'
            GROUP BY f.departure_airport_id,f.arrival_airport_id,TO_CHAR(f.departure_time,'YYYY-MM-DD')
            ORDER BY day,f.departure_airport_id,f.arrival_airport_id
        """

@app.get('/api/catalog')
def catalog(request: Request):
    with request.app.state.pool.acquire() as conn, conn.cursor() as c:
        t0 = time.perf_counter()
        c.execute(AIRPORTS_SQL)
        airports = rows(c)
        c.execute(SCHEDULE_SQL)
        schedule = rows(c)
        airport_by_id = {a['airport_id']: a for a in airports}
        routes = {}
        for item in schedule:
            departure, arrival = item['departure_airport_id'], item['arrival_airport_id']
            key = departure, arrival
            if key not in routes:
                routes[key] = {
                    'departure_airport_id': departure, 'arrival_airport_id': arrival,
                    'departure_code': airport_by_id[departure]['iata_code'],
                    'departure_city': airport_by_id[departure]['city'],
                    'arrival_code': airport_by_id[arrival]['iata_code'],
                    'arrival_city': airport_by_id[arrival]['city'],
                    'dates': [], 'min_price': item['min_price'], 'currency': 'KZT',
                }
            routes[key]['dates'].append(item['day'])
            routes[key]['min_price'] = min(routes[key]['min_price'], item['min_price'])
        ms = round((time.perf_counter() - t0) * 1000, 1)
        served_airports = {airport for route in routes for airport in route}
        return {
            'airports': [a for a in airports if a['airport_id'] in served_airports],
            'dates': sorted({r['day'] for r in schedule}), 'routes': list(routes.values()),
            'flight_count': sum(r['flight_count'] for r in schedule),
            'route_count': len(routes), 'timezone': 'Asia/Almaty', 'educational': True,
            'meta': {'ms': ms, 'queries': [{'sql': AIRPORTS_SQL.strip(), 'rows': len(airports)}, {'sql': SCHEDULE_SQL.strip(), 'rows': len(schedule)}], 'tables': ['A9_AIRPORTS', 'A9_FLIGHTS', 'AL_WEB_FARES']},
        }


FLIGHTS = """
SELECT f.flight_id,f.flight_no,f.departure_time,f.arrival_time,
 d.iata_code departure_code,d.city departure_city,a.iata_code arrival_code,a.city arrival_city,
 ac.model,x.fare_class,x.price,x.currency,
 GREATEST(0,ac.capacity-(SELECT COUNT(*) FROM BARRY.A9_TICKETS t WHERE t.flight_id=f.flight_id AND t.status<>'CANCELLED')) remaining
FROM BARRY.A9_FLIGHTS f
JOIN BARRY.A9_AIRPORTS d ON d.airport_id=f.departure_airport_id
JOIN BARRY.A9_AIRPORTS a ON a.airport_id=f.arrival_airport_id
JOIN BARRY.A9_AIRCRAFT ac ON ac.aircraft_id=f.aircraft_id
JOIN BARRY.AL_WEB_FARES x ON x.flight_id=f.flight_id
WHERE f.status='SCHEDULED' AND f.departure_time>CAST(SYSTIMESTAMP AT TIME ZONE 'Asia/Almaty' AS TIMESTAMP)
AND x.fare_class=:fare_class
AND (:departure IS NULL OR d.airport_id=:departure)
AND (:arrival IS NULL OR a.airport_id=:arrival)
AND (:day IS NULL OR TRUNC(f.departure_time)=TO_DATE(:day,'YYYY-MM-DD'))
ORDER BY f.departure_time,f.flight_id
FETCH FIRST 100 ROWS ONLY
"""
@app.get('/api/flights')
def flights(request: Request, departure: int | None = None, arrival: int | None = None, day: date | None = None, fare_class: Literal['ECONOMY','BUSINESS'] = 'ECONOMY'):
    if departure is not None and departure == arrival:
        raise HTTPException(422, 'Выберите разные аэропорты.')
    with request.app.state.pool.acquire() as conn, conn.cursor() as c:
        t0 = time.perf_counter()
        c.execute(FLIGHTS, departure=departure, arrival=arrival, day=day.isoformat() if day else None, fare_class=fare_class)
        data = rows(c)
        ms = round((time.perf_counter() - t0) * 1000, 1)
        return {'flights': data, 'meta': {'ms': ms, 'queries': [{'sql': FLIGHTS.strip(), 'rows': len(data), 'binds': {'fare_class': fare_class, 'departure': departure, 'arrival': arrival, 'day': day.isoformat() if day else None}}], 'tables': ['A9_FLIGHTS', 'A9_AIRPORTS', 'A9_AIRCRAFT', 'AL_WEB_FARES', 'A9_TICKETS']}}

@app.get('/api/tours')
def tours(request: Request):
    with request.app.state.pool.acquire() as conn, conn.cursor() as c:
        c.execute("""
            SELECT o.tour_id,o.name,o.hotel_name,o.nights,o.price_per_person price,
                   x.price flight_price,x.currency,f.flight_id,f.flight_no,
                   f.departure_time,f.arrival_time,x.fare_class,ac.model,
                   d.iata_code departure_code,d.city departure_city,
                   a.iata_code arrival_code,a.city arrival_city,
                   TO_CHAR(f.arrival_time,'YYYY-MM-DD') check_in,
                   TO_CHAR(f.arrival_time+NUMTODSINTERVAL(o.nights,'DAY'),'YYYY-MM-DD') check_out,
                   GREATEST(0,ac.capacity-(SELECT COUNT(*) FROM BARRY.A9_TICKETS t
                     WHERE t.flight_id=f.flight_id AND t.status<>'CANCELLED')) remaining
            FROM BARRY.AL_WEB_TOURS o
            JOIN BARRY.AL_WEB_FARES x ON x.flight_id=o.flight_id AND x.fare_class=o.fare_class
            JOIN BARRY.A9_FLIGHTS f ON f.flight_id=o.flight_id
            JOIN BARRY.A9_AIRPORTS d ON d.airport_id=f.departure_airport_id
            JOIN BARRY.A9_AIRPORTS a ON a.airport_id=f.arrival_airport_id
            JOIN BARRY.A9_AIRCRAFT ac ON ac.aircraft_id=f.aircraft_id
            WHERE f.status='SCHEDULED'
              AND f.departure_time>CAST(SYSTIMESTAMP AT TIME ZONE 'Asia/Almaty' AS TIMESTAMP)
              AND o.price_per_person>=x.price
            ORDER BY o.price_per_person,o.tour_id
        """)
        return {'tours': [dict(item, educational=True) for item in rows(c)]}

@app.get('/api/flights/{flight_id}/seats')
def flight_seats(request: Request, flight_id: int):
    with request.app.state.pool.acquire() as conn, conn.cursor() as c:
        c.execute("""SELECT ac.model,ac.capacity FROM BARRY.A9_FLIGHTS f
            JOIN BARRY.A9_AIRCRAFT ac ON ac.aircraft_id=f.aircraft_id
            WHERE f.flight_id=:fid AND f.status='SCHEDULED'
            AND f.departure_time>CAST(SYSTIMESTAMP AT TIME ZONE 'Asia/Almaty' AS TIMESTAMP)
            AND EXISTS (SELECT 1 FROM BARRY.AL_WEB_FARES x WHERE x.flight_id=f.flight_id)""",fid=flight_id)
        aircraft=c.fetchone()
        if not aircraft:
            raise HTTPException(404, 'Этот рейс больше недоступен для бронирования.')
        return seat_inventory(c,flight_id,cabin_layout(*aircraft))


class Booking(BaseModel):
    request_id: uuid.UUID
    flight_id: int = Field(gt=0)
    fare_class: Literal['ECONOMY','BUSINESS']
    tour_id: int | None = Field(default=None, gt=0)
    seat_no: str | None = Field(default=None, pattern=r"^[1-9][0-9]?[A-F]$")
    exit_consent: bool = Field(default=False, strict=True)
    full_name: str = Field(min_length=3, max_length=80)
    email: EmailStr = Field(max_length=100)
    city: str = Field(min_length=2, max_length=40)
    birth_date: date
    consent: Literal[True]

    @field_validator('full_name','city', mode='before')
    @classmethod
    def clean_text(cls, value):
        if not isinstance(value, str):
            raise ValueError('Введите текст')
        value = ' '.join(value.split())
        if any(ord(ch) < 32 for ch in value):
            raise ValueError('Недопустимые символы')
        return value

    @field_validator('birth_date')
    @classmethod
    def valid_birth(cls, value):
        if not date(1900,1,1) <= value <= date.today():
            raise ValueError('Укажите действительную дату рождения')
        return value

def saved_booking(c, request_id, session_hash, payload_hash):
    c.execute('''SELECT r.session_hash,r.payload_hash,t.ticket_no,t.price,t.fare_class,f.flight_no,f.departure_time,d.city,a.city,
    tb.tour_id,tb.tour_name,tb.hotel_name,tb.nights,tb.total_price,
    TO_CHAR(f.arrival_time,'YYYY-MM-DD'),
    TO_CHAR(f.arrival_time+NUMTODSINTERVAL(tb.nights,'DAY'),'YYYY-MM-DD'),t.seat_no
    FROM BARRY.AL_WEB_REQUESTS r JOIN BARRY.A9_TICKETS t ON t.ticket_id=r.ticket_id
    JOIN BARRY.A9_FLIGHTS f ON f.flight_id=t.flight_id
    JOIN BARRY.A9_AIRPORTS d ON d.airport_id=f.departure_airport_id
    JOIN BARRY.A9_AIRPORTS a ON a.airport_id=f.arrival_airport_id
    LEFT JOIN BARRY.AL_WEB_TOUR_BOOKINGS tb ON tb.ticket_id=t.ticket_id
    WHERE r.request_id=:rid''', rid=request_id)
    row = c.fetchone()
    if not row:
        return None
    if row[0] != session_hash or row[1] != payload_hash:
        raise HTTPException(409, 'Этот запрос уже использован. Начните новое бронирование.')
    result = dict(ticket_no=row[2], price=row[3], fare_class=row[4], flight_no=row[5], departure_time=row[6], departure_city=row[7], arrival_city=row[8], currency='KZT', status='RESERVED',seat_no=row[16])
    if row[9] is not None:
        result.update(tour_id=row[9],tour_name=row[10],hotel_name=row[11],nights=row[12],
                      price=row[13],flight_price=row[3],check_in=row[14],check_out=row[15],educational=True)
    return result

SAFE_BINDS = {'fid','aid','pid','tid','fare','seat','price','region','tour_id','nights','tno','pno'}
class Traced:
    """Cursor proxy that records every statement of a booking (SQL, time, rows touched) for the transaction view.
    Personal bind values are masked; only ids, fare, seat and price are shown."""
    def __init__(self, cursor, trace):
        self._c, self.trace = cursor, trace
    def execute(self, sql, *args, **binds):
        t0 = time.perf_counter()
        result = self._c.execute(sql, *args, **binds)
        text = ' '.join(sql.split())
        dml = text.upper().startswith(('INSERT', 'UPDATE', 'DELETE'))
        self.trace.append({'sql': text, 'ms': round((time.perf_counter() - t0) * 1000, 2),
                           'rows': self._c.rowcount if dml else None,
                           'binds': {k: (v if k in SAFE_BINDS and isinstance(v, (int, float, str)) else '•••') for k, v in binds.items()}})
        return result
    def __getattr__(self, name):
        return getattr(self._c, name)

def create_booking(conn, data: Booking, session_hash: str, commit=True):
    """Lock the flight before counting seats; commit passenger, ticket and retry key together."""
    rid = str(data.request_id)
    payload = data.model_dump(mode='json',exclude_none=True)
    if not data.exit_consent:
        payload.pop('exit_consent')
    payload_hash = hashlib.sha256(json.dumps(payload,separators=(',',':'),ensure_ascii=False).encode()).hexdigest()
    trace = []
    try:
        with conn.cursor() as raw:
            c = Traced(raw, trace)
            existing = saved_booking(c, rid, session_hash, payload_hash)
            if existing:
                existing['trace'] = trace
                return existing
            c.execute("SELECT aircraft_id,departure_time FROM BARRY.A9_FLIGHTS WHERE flight_id=:fid AND status='SCHEDULED' AND departure_time>CAST(SYSTIMESTAMP AT TIME ZONE 'Asia/Almaty' AS TIMESTAMP) FOR UPDATE WAIT 5", fid=data.flight_id)
            flight = c.fetchone()
            if not flight:
                raise HTTPException(409, 'Этот рейс больше недоступен для бронирования.')
            existing = saved_booking(c, rid, session_hash, payload_hash)
            if existing:
                conn.rollback()
                existing['trace'] = trace
                return existing
            c.execute('SELECT model,capacity FROM BARRY.A9_AIRCRAFT WHERE aircraft_id=:aid', aid=flight[0])
            inventory = seat_inventory(c,data.flight_id,cabin_layout(*c.fetchone()))
            if inventory['remaining'] <= 0:
                raise HTTPException(409, 'На рейсе больше нет свободных мест.')
            available=[seat for seat in inventory['seats'] if not seat['occupied']]
            chosen=next((seat for seat in available if seat['number']==data.seat_no),None) if data.seat_no else next((seat for seat in available if not seat['exit']),None)
            if not chosen:
                raise HTTPException(409, 'Место недоступно. Выберите другое место.')
            if chosen['exit']:
                departure_day=flight[1].date()
                age=departure_day.year-data.birth_date.year-((departure_day.month,departure_day.day)<(data.birth_date.month,data.birth_date.day))
                if age<16 or not data.exit_consent:
                    raise HTTPException(422, 'Для ряда у выхода требуется возраст от 16 лет и подтверждение условий.')
            c.execute('SELECT price,region_id FROM BARRY.AL_WEB_FARES WHERE flight_id=:fid AND fare_class=:fare', fid=data.flight_id, fare=data.fare_class)
            fare = c.fetchone()
            if not fare:
                raise HTTPException(409, 'Выбранный тариф недоступен.')
            tour = None
            if data.tour_id is not None:
                c.execute('''SELECT name,hotel_name,nights,price_per_person
                    FROM BARRY.AL_WEB_TOURS
                    WHERE tour_id=:tour_id AND flight_id=:fid AND fare_class=:fare''',
                    tour_id=data.tour_id,fid=data.flight_id,fare=data.fare_class)
                tour = c.fetchone()
                if not tour or tour[3] < fare[0]:
                    raise HTTPException(409, 'Тур недоступен для выбранного рейса и тарифа.')
            email = str(data.email).lower()
            c.execute('SELECT passenger_id,full_name,birth_date FROM BARRY.A9_PASSENGERS WHERE LOWER(email)=:email', email=email)
            passenger = c.fetchone()
            if passenger:
                c.execute('''SELECT COUNT(*) FROM BARRY.AL_WEB_REQUESTS r JOIN BARRY.A9_TICKETS t ON t.ticket_id=r.ticket_id WHERE r.session_hash=:session_hash AND t.passenger_id=:pid''', session_hash=session_hash,pid=passenger[0])
                if not c.fetchone()[0] or passenger[1]!=data.full_name or passenger[2].date()!=data.birth_date:
                    raise HTTPException(409, 'Email уже зарегистрирован. В учебной версии используйте новый адрес или ту же сессию и данные пассажира.')
                pid = passenger[0]
            else:
                c.execute('SELECT BARRY.AL_WEB_PASSENGER_SEQ.NEXTVAL FROM DUAL');pid=c.fetchone()[0]
                c.execute('''INSERT INTO BARRY.A9_PASSENGERS(passenger_id,passenger_no,full_name,email,city,birth_date,registration_date)
                VALUES(:pid,:pno,:name,:email,:city,:birth,SYSDATE)''',pid=pid,pno='WEB'+str(pid),name=data.full_name,email=email,city=data.city,birth=data.birth_date)
            c.execute('SELECT BARRY.AL_WEB_TICKET_SEQ.NEXTVAL FROM DUAL');tid=c.fetchone()[0]
            ticket_no='TA'+secrets.token_hex(10).upper()
            c.execute('''INSERT INTO BARRY.A9_TICKETS(ticket_id,passenger_id,flight_id,ticket_no,booked_at,status,price,discount,fare_class,region_id,seat_no)
            VALUES(:tid,:pid,:fid,:tno,SYSDATE,'RESERVED',:price,0,:fare,:region,:seat)''',tid=tid,pid=pid,fid=data.flight_id,tno=ticket_no,price=fare[0],fare=data.fare_class,region=fare[1],seat=chosen['number'])
            if tour:
                c.execute('''INSERT INTO BARRY.AL_WEB_TOUR_BOOKINGS
                    (ticket_id,tour_id,tour_name,hotel_name,nights,total_price)
                    VALUES(:tid,:tour_id,:name,:hotel,:nights,:price)''',
                    tid=tid,tour_id=data.tour_id,name=tour[0],hotel=tour[1],nights=tour[2],price=tour[3])
            c.execute('INSERT INTO BARRY.AL_WEB_REQUESTS(request_id,session_hash,payload_hash,ticket_id) VALUES(:rid,:session_hash,:payload_hash,:tid)',rid=rid,session_hash=session_hash,payload_hash=payload_hash,tid=tid)
            result=saved_booking(c,rid,session_hash,payload_hash)
        if commit:
            t0 = time.perf_counter()
            conn.commit()
            trace.append({'sql': 'COMMIT', 'ms': round((time.perf_counter() - t0) * 1000, 2), 'rows': None, 'binds': {}})
        result['trace'] = trace
        return result
    except Exception:
        conn.rollback()
        raise

@app.post('/api/bookings',status_code=201)
def book(request: Request,data: Booking):
    token=get_session(request)
    if not token or not hmac.compare_digest(request.headers.get('X-CSRF-Token',''),digest('csrf:'+token)):
        raise HTTPException(403,'Сессия истекла. Обновите страницу.')
    with request.app.state.pool.acquire() as conn:
        try:
            return create_booking(conn,data,digest(token))
        except oracledb.IntegrityError:
            raise HTTPException(409,'Запись уже существует. Проверьте данные и повторите запрос.')


class Subscription(BaseModel):
    email: EmailStr = Field(max_length=254)
    consent: Literal[True]

    @field_validator('email')
    @classmethod
    def normalize_email(cls, value):
        return str(value).lower()

    @field_validator('consent', mode='before')
    @classmethod
    def explicit_consent(cls, value):
        if value is not True:
            raise ValueError('Consent is required')
        return value


def create_subscription(conn, data: Subscription, commit=True):
    try:
        with conn.cursor() as c:
            # Keep retries and concurrent requests indistinguishable from a new subscription.
            c.execute("""BEGIN
                INSERT INTO BARRY.AL_WEB_SUBSCRIPTIONS(email) VALUES(:email);
                EXCEPTION WHEN DUP_VAL_ON_INDEX THEN NULL;
                END;""", email=data.email)
        if commit:
            conn.commit()
        return {'subscribed': True}
    except Exception:
        conn.rollback()
        raise


@app.post('/api/subscriptions')
def subscribe(request: Request, data: Subscription):
    token = get_session(request)
    if not token or not hmac.compare_digest(request.headers.get('X-CSRF-Token', ''), digest('csrf:' + token)):
        raise HTTPException(403, 'Сессия истекла. Обновите страницу.')
    with request.app.state.pool.acquire() as conn:
        return create_subscription(conn, data)


DIST=ROOT/'frontend/dist'
if DIST.exists():
    app.mount('/',StaticFiles(directory=DIST,html=True),name='site')
