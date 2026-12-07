"""One-time local setup. Run against the existing oracle-xe container."""
from pathlib import Path
import secrets, subprocess, os
root=Path(__file__).resolve().parents[1]
assert not (root/'.env').exists(), 'Configuration already exists; do not repeat setup.'
password='W'+secrets.token_hex(12)
key=secrets.token_hex(32)
sql=Path(__file__).with_name('setup.sql').read_text()
sql+=f'\nCREATE USER AIRLAB_WEB IDENTIFIED BY "{password}";\nGRANT CREATE SESSION TO AIRLAB_WEB;\n'
for table in ['A9_AIRPORTS','A9_AIRCRAFT','A9_FLIGHTS','A9_PASSENGERS','A9_TICKETS','AL_WEB_FARES','AL_WEB_REQUESTS']:
 sql+=f'GRANT SELECT ON BARRY.{table} TO AIRLAB_WEB;\n'
for table in ['A9_PASSENGERS','A9_TICKETS','AL_WEB_REQUESTS']:
 sql+=f'GRANT INSERT ON BARRY.{table} TO AIRLAB_WEB;\n'
sql+='GRANT UPDATE ON BARRY.A9_FLIGHTS TO AIRLAB_WEB;\n'
for seq in ['AL_WEB_PASSENGER_SEQ','AL_WEB_TICKET_SEQ']:
 sql+=f'GRANT SELECT ON BARRY.{seq} TO AIRLAB_WEB;\n'
r=subprocess.run(['docker','exec','-i','oracle-xe','bash','-lc','sqlplus -s / as sysdba'],input=sql,text=True,capture_output=True)
if r.returncode or 'ORA-' in r.stdout:
 print(r.stdout.replace(password,'[redacted]'));raise SystemExit('Setup failed; inspect existing objects before retrying.')
f=root/'.env'; fd=os.open(f,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
with os.fdopen(fd,'w') as out:out.write(f'ORACLE_USER=AIRLAB_WEB\nORACLE_PASSWORD={password}\nORACLE_DSN=127.0.0.1:1521/AirLab\nSESSION_KEY={key}\n')
print('Created 12 future educational flights, 24 fares, application user and booking support objects. Original rows preserved.')
