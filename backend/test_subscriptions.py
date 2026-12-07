from contextlib import nullcontext
import importlib
import os
from types import SimpleNamespace
import uuid

import oracledb
import pytest
from fastapi.testclient import TestClient

server = importlib.import_module('backend.app')


@pytest.mark.parametrize('payload', [
    {'email': 'not-an-email', 'consent': True},
    {'email': 'qa@example.org'},
    {'email': 'qa@example.org', 'consent': False},
    {'email': 'qa@example.org', 'consent': 1},
])
def test_subscription_requires_valid_email_and_explicit_consent(payload):
    with TestClient(server.app) as client:
        csrf = client.get('/api/session').json()['csrf']
        response = client.post('/api/subscriptions', json=payload, headers={'X-CSRF-Token': csrf})
        assert response.status_code == 422


def test_subscription_csrf_idempotency_and_rollback(monkeypatch):
    email = f'qa-subscription-{uuid.uuid4().hex}@example.org'
    payload = {'email': email.upper(), 'consent': True}
    with TestClient(server.app) as client:
        assert client.post('/api/subscriptions', json=payload).status_code == 403
        csrf = client.get('/api/session').json()['csrf']
        assert client.post('/api/subscriptions', json=payload, headers={'X-CSRF-Token': 'wrong'}).status_code == 403
        pool = server.app.state.pool
        with pool.acquire() as conn:
            create = server.create_subscription
            with monkeypatch.context() as patch:
                patch.setitem(server.app.state._state, 'pool', SimpleNamespace(acquire=lambda: nullcontext(conn)))
                patch.setattr(server, 'create_subscription', lambda connection, data: create(connection, data, commit=False))
                for spelling in (email.upper(), email, f'  {email}  '):
                    response = client.post('/api/subscriptions', json={'email': spelling, 'consent': True}, headers={'X-CSRF-Token': csrf})
                    assert response.status_code == 200 and response.json() == {'subscribed': True}
                with conn.cursor() as cursor:
                    cursor.execute('SELECT COUNT(*) FROM BARRY.AL_WEB_SUBSCRIPTIONS WHERE email=:email AND consented_at IS NOT NULL', email=email)
                    assert cursor.fetchone()[0] == 1
            conn.rollback()
            with conn.cursor() as cursor:
                cursor.execute('SELECT COUNT(*) FROM BARRY.AL_WEB_SUBSCRIPTIONS WHERE email=:email', email=email)
                assert cursor.fetchone()[0] == 0


def test_subscription_rolls_back_if_commit_fails():
    email = f'qa-subscription-{uuid.uuid4().hex}@example.org'
    with oracledb.connect(user=os.environ['ORACLE_USER'], password=os.environ['ORACLE_PASSWORD'], dsn=os.environ['ORACLE_DSN']) as conn:
        def fail_commit():
            raise RuntimeError('simulated commit failure')
        failing = SimpleNamespace(cursor=conn.cursor, commit=fail_commit, rollback=conn.rollback)
        with pytest.raises(RuntimeError, match='simulated commit failure'):
            server.create_subscription(failing, server.Subscription(email=email, consent=True))
        with conn.cursor() as cursor:
            cursor.execute('SELECT COUNT(*) FROM BARRY.AL_WEB_SUBSCRIPTIONS WHERE email=:email', email=email)
            assert cursor.fetchone()[0] == 0
