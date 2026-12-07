-- Run in SQL Developer using the existing BARRY / AirLab connection.
SELECT f.flight_no, d.iata_code departure, a.iata_code arrival,
       f.departure_time, x.fare_class, x.price, x.currency
FROM a9_flights f
JOIN a9_airports d ON d.airport_id=f.departure_airport_id
JOIN a9_airports a ON a.airport_id=f.arrival_airport_id
JOIN al_web_fares x ON x.flight_id=f.flight_id
ORDER BY f.departure_time, f.flight_no, x.fare_class;

SELECT t.ticket_no, t.seat_no, t.status, t.price, f.flight_no, p.full_name
FROM al_web_requests r
JOIN a9_tickets t ON t.ticket_id=r.ticket_id
JOIN a9_flights f ON f.flight_id=t.flight_id
JOIN a9_passengers p ON p.passenger_id=t.passenger_id
ORDER BY r.created_at DESC;

-- Educational packages and saved hotel bookings
SELECT tour_id, name, hotel_name, nights, price_per_person FROM AL_WEB_TOURS ORDER BY tour_id;
SELECT t.ticket_no, t.price flight_price, b.total_price, b.hotel_name, b.nights
FROM AL_WEB_TOUR_BOOKINGS b JOIN A9_TICKETS t ON t.ticket_id=b.ticket_id;
