# Temirlan Airlines · Airport Control Room

A web front end and API for an **Oracle airport database (AirLab)**. Customers search flights, pick a seat in a 3D cabin and book. The site also shows what the database is doing: every widget can reveal the exact SQL, bind values, row counts and timings that Oracle executed, and a booking is replayed as a step-by-step transaction.

**Live site:** https://teemflash.github.io/AirLab/

![Hero with the 3D Boeing 737-800](docs/screenshots/01-hero.jpg)

## What to look at

| Feature | What it demonstrates | Where |
|---|---|---|
| **Route radar** | Aggregation (`GROUP BY`, `COUNT`, `MIN`) over `A9_FLIGHTS` joined to fares; click a route to filter the timetable | `SCHEDULE_SQL` in [backend/app.py](backend/app.py), [ControlRoom.tsx](frontend/src/ControlRoom.tsx) |
| **Departures board** | Multi-table `JOIN` across flights, airports, aircraft, fares with a correlated sub-query for seats left | `FLIGHTS` in [backend/app.py](backend/app.py) |
| **Under the hood drawer** | The exact SQL, bind variables, tables touched, row count and execution time for the data on screen | `meta` in `/api/catalog` and `/api/flights` |
| **Booking transaction view** | One transaction: row lock, sequences, `INSERT`s, idempotency key, `COMMIT` | `create_booking` and `Traced` in [backend/app.py](backend/app.py) |
| **Seat picker (3D)** | Seat inventory computed from the aircraft capacity and the tickets already issued | [backend/seating.py](backend/seating.py), [SeatPicker.tsx](frontend/src/SeatPicker.tsx) |
| **Schema diagram** | The tables and keys the site reads or writes | [ControlRoom.tsx](frontend/src/ControlRoom.tsx) (`TABLES`, `edges`) |
| **Hero 3D aircraft** | Parametric Boeing 737-800 built with Blender, compressed for the web | [design/boeing-737-800](design/boeing-737-800), `compress_for_web.mjs` |

| Route radar | Departures board |
|---|---|
| ![Route radar](docs/screenshots/02-route-radar.jpg) | ![Departures board](docs/screenshots/03-departures-board.jpg) |

| Under the hood | Booking transaction |
|---|---|
| ![SQL drawer](docs/screenshots/05-under-the-hood.jpg) | ![Transaction view](docs/screenshots/06-booking-transaction.jpg) |

## Database concepts used

- **Joins and aggregation** for the timetable and route catalog.
- **Bind variables everywhere.** No user value is concatenated into SQL. Optional filters use the `(:x IS NULL OR col = :x)` pattern.
- **Sequences** `AL_WEB_PASSENGER_SEQ` and `AL_WEB_TICKET_SEQ` produce ids ([backend/setup.sql](backend/setup.sql)).
- **Pessimistic locking.** `SELECT … FOR UPDATE WAIT 5` on the flight row serialises concurrent bookings before seats are counted.
- **A single transaction.** Passenger, ticket, hotel package and idempotency key are committed together; any error runs `ROLLBACK`.
- **Constraints.** `PRIMARY KEY`, `REFERENCES`, `CHECK` (fare class, positive price, currency) and a function-based unique index `AL_WEB_ACTIVE_SEAT_UQ` that allows only one active ticket per seat ([backend/seat_setup.sql](backend/seat_setup.sql)).
- **Idempotent bookings.** `AL_WEB_REQUESTS(request_id, session_hash, payload_hash)` makes a retried request return the original ticket instead of booking twice.
- **Least privilege.** The site connects as a dedicated user that can read the needed tables and insert tickets, not as the schema owner ([docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)).

```mermaid
erDiagram
  A9_AIRPORTS ||--o{ A9_FLIGHTS : "departure / arrival"
  A9_AIRCRAFT ||--o{ A9_FLIGHTS : flies
  A9_FLIGHTS  ||--o{ AL_WEB_FARES : "priced by"
  A9_FLIGHTS  ||--o{ A9_TICKETS : "sold as"
  A9_PASSENGERS ||--o{ A9_TICKETS : holds
  A9_TICKETS  ||--o| AL_WEB_REQUESTS : "idempotency key"
  A9_TICKETS  ||--o| AL_WEB_TOUR_BOOKINGS : "hotel package"
```

`A9_*` tables are the original airport schema. `AL_WEB_*` tables were added for the web application ([backend/setup.sql](backend/setup.sql), [tour_setup.sql](backend/tour_setup.sql), [seat_setup.sql](backend/seat_setup.sql), [subscription_setup.sql](backend/subscription_setup.sql)).

## Architecture

```mermaid
flowchart LR
  B[Browser<br/>React + Three.js] -- /api --> F[FastAPI<br/>Pydantic validation]
  F -- python-oracledb pool 1-5 --> O[(Oracle AirLab)]
```

| Layer | Tech |
|---|---|
| Front end | React 19, TypeScript, Vite, Motion, Three.js, Lucide icons |
| API | FastAPI, Pydantic 2, python-oracledb (connection pool, bind variables) |
| Database | Oracle (pluggable database `AirLab`) |
| 3D | Boeing 737-800 (Blender, parametric) for the hero; A320 / B738 / A321 / E190 GLBs for the seat picker |

### API

| Method and path | Purpose |
|---|---|
| `GET /api/session` | Signed session cookie and CSRF token |
| `GET /api/catalog` | Served airports, routes with dates and minimum prices, plus `meta` (SQL, ms, tables) |
| `GET /api/flights?departure&arrival&day&fare_class` | Timetable with seats left, plus `meta` |
| `GET /api/flights/{id}/seats` | Cabin layout and seat occupancy |
| `GET /api/tours` | Flight + hotel packages |
| `POST /api/bookings` | The booking transaction; requires CSRF header; returns the receipt and the statement `trace` |
| `POST /api/subscriptions` | Email subscription with explicit consent |

The `meta` and `trace` blocks come from the same SQL that runs. No endpoint executes user-supplied SQL. Personal bind values (name, email, city, birth date) are masked as `•••` in traces. The SQL text includes the schema owner `BARRY.`, so hide the "Under the hood" feature in a public production deployment.

## Run it locally

Needs Python 3.12+, Node 22+ and an Oracle instance with the AirLab schema.

```bash
# 1. configuration
cp .env.example .env            # fill in ORACLE_* and a random SESSION_KEY

# 2. database objects added for the web app (once; see the SQL files in backend/)
#    setup.sql, tour_setup.sql, seat_setup.sql, subscription_setup.sql

# 3. API
python -m venv .venv && .venv/bin/pip install -r backend/requirements.txt
./run.sh                        # http://127.0.0.1:8000

# 4. front end (dev server proxies /api to :8000)
cd frontend && npm ci && npm run dev    # http://127.0.0.1:5173
```

For a production-style run, `npm run build` creates `frontend/dist`; the API serves it at `http://127.0.0.1:8000/`.

### Tests

- `backend/test_*.py` (pytest) run against a real Oracle instance and roll back their writes.
- `tests/*.mjs` are Playwright scripts written for the earlier design; their selectors and the hard-coded browser paths are **not** updated for the current layout and may fail.
- The checks that were run for the current version: `tsc --noEmit` and `vite build` pass; manual and headless-Chrome screenshots at 1440 px and 390 px width.

## Repository layout

```
backend/      FastAPI app, seat logic, SQL setup scripts, pytest tests
frontend/     React + Vite app (src/ControlRoom.tsx, HeroPlane.tsx, SeatPicker.tsx, Aircraft3D.tsx, api.ts)
design/       Parametric Boeing 737-800 (Blender script, specs, verification) and seat concepts
docs/         ARCHITECTURE.md, QA.md, ASSETS.md (Russian), screenshots
tests/        Playwright scripts (see Tests)
```

## What I Learned Building the Oracle Database

- **Schema design.** I extended an existing airport schema (`A9_AIRPORTS`, `A9_FLIGHTS`, `A9_AIRCRAFT`, `A9_PASSENGERS`, `A9_TICKETS`) with web-specific tables (fares, tours, tour bookings, subscriptions, request log). I kept each fact in one table (a fare is not a column of a flight) and linked tables by keys instead of copying data, which is the practical meaning of normalization to me.
- **Constraints as the last line of defence.** Primary and foreign keys, `NOT NULL`, `CHECK` (fare class, price > 0, nights 1-30, lower-cased trimmed e-mail) and a **function-based unique index** that allows only one active ticket per flight and seat. The application checks seats too, but the index is what makes a double booking impossible under concurrency.
- **Queries.** Multi-table `JOIN`s, `GROUP BY` with `COUNT`/`MIN` for the route catalog, an optional-filter pattern `(:x IS NULL OR col = :x)`, and reading the same data both for the page and for the "Under the hood" SQL view.
- **Sequences.** `CREATE SEQUENCE` for passenger and ticket ids, including starting them above the existing maximum so they do not collide with seed data.
- **Transactions and concurrency.** One booking is one transaction: lock the flight row with `SELECT … FOR UPDATE WAIT 5`, count the taken seats, insert passenger and ticket, then `COMMIT`; any error ends in `ROLLBACK`. I learned why the lock has to come before the seat check, and why `WAIT 5` is better than waiting forever.
- **Data integrity beyond the database.** An idempotency table (`AL_WEB_REQUESTS` with a payload hash) makes a retried request return the original ticket. A different payload under the same request id is rejected.
- **Connecting Oracle to the frontend.** FastAPI with a `python-oracledb` connection pool, bind variables for every user value, Pydantic validation, a signed session cookie plus a CSRF token, and JSON responses that React renders. I also learned to separate the database owner from the application user (least privilege).
- **Reading what the database does.** Wrapping the cursor to record each statement, its time and its row count taught me more about execution than the plain result sets did.
- **Not covered.** I did not use views, triggers or PL/SQL packages in this project; the rules live in constraints, the unique index and application code. They are the next things I would add, for example a trigger-maintained audit log.

## Security notes

- Secrets live in `.env` (git-ignored); `.env.example` has placeholders.
- State-changing requests need a signed session cookie and a matching `X-CSRF-Token`.
- All SQL uses bind variables; input is validated with Pydantic (seat pattern, email, consent).
- Booking is idempotent and runs in one transaction.

## Known limitations

- The radar has no coastlines; airport positions come from a lookup table by IATA code.
- The schema diagram lists only the columns this site uses.
- Aircraft models are illustrative and not certified CAD; cabin layouts are generated from capacity.
- Not tested on physical phones, Safari or Firefox.
- A failed booking shows an error message but no rollback trace.

## Credits and licences

The original code in this repository is released under the [MIT License](LICENSE). Third-party photos and 3D models keep their own licences, listed below; the MIT licence does not cover them.

Photos, 3D models and their licences are listed on the in-app credits page ([frontend/credits.html](frontend/credits.html)) and in [docs/ASSETS.md](docs/ASSETS.md). The A321 and E190 models come from FlightAirMap / FlightGear (GPL-2.0, sources included in `frontend/public/models`); the A320 and B738 models are credited there too. The hero 737-800 was built for this project from published Boeing dimensions ([design/boeing-737-800/ASSUMPTIONS.md](design/boeing-737-800/ASSUMPTIONS.md)).
