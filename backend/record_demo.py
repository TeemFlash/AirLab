"""Export the live API responses to frontend/src/demo/data.json for the hosted build.

Run from the project root with the API on 127.0.0.1:8000:
    .venv/bin/python -m backend.record_demo

Besides the read-only endpoints it records ONE real booking transaction (statements, times, rows) by running
create_booking(commit=False) and rolling it back, so nothing is written to the database.
"""
import json, urllib.request, uuid, datetime, os
import oracledb
from .app import Booking, create_booking

API = 'http://127.0.0.1:8000/api/'
OUT = os.path.join(os.path.dirname(__file__), '..', 'frontend', 'src', 'demo', 'data.json')

def get(path):
    with urllib.request.urlopen(API + path) as r:
        return json.load(r)

catalog = get('catalog')
economy = get('flights?fare_class=ECONOMY')
business = get('flights?fare_class=BUSINESS')
tours = get('tours')
ids = sorted({f['flight_id'] for f in economy['flights'] + business['flights']})
seats = {}
for fid in ids:
    try:
        seats[str(fid)] = get(f'flights/{fid}/seats')
    except Exception:
        pass

# one real transaction, rolled back
flight = economy['flights'][0]
free = next(s['number'] for s in seats[str(flight['flight_id'])]['seats'] if not s['occupied'] and not s['exit'])
data = Booking(request_id=uuid.uuid4(), flight_id=flight['flight_id'], fare_class='ECONOMY', seat_no=free,
               full_name='Demo Recorder', email='demo-recorder@example.com', city='Almaty', birth_date=datetime.date(1999, 1, 1), consent=True)
conn = oracledb.connect(user=os.environ['ORACLE_USER'], password=os.environ['ORACLE_PASSWORD'], dsn=os.environ['ORACLE_DSN'])
try:
    result = create_booking(conn, data, 'demo-recorder-session', commit=False)
    trace = result['trace']
finally:
    conn.rollback()
    conn.close()

snapshot = {'recorded_at': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'),
            'catalog': catalog, 'flights': {'ECONOMY': economy, 'BUSINESS': business}, 'tours': tours, 'seats': seats, 'booking_trace': trace}
with open(OUT, 'w', encoding='utf-8') as f:
    json.dump(snapshot, f, ensure_ascii=False, separators=(',', ':'), default=str)
print('flights', len(ids), 'seat maps', len(seats), 'trace steps', len(trace), 'bytes', os.path.getsize(OUT))
