export type Airport = {airport_id:number; iata_code:string; city:string};
export type Route = {departure_airport_id:number; arrival_airport_id:number; departure_code:string; arrival_code:string; departure_city:string; arrival_city:string; dates:string[]; min_price:number};
export type Flight = {flight_id:number; flight_no:string; departure_time:string; arrival_time:string; departure_code:string; departure_city:string; arrival_code:string; arrival_city:string; model:string; fare_class:string; price:number; currency:string; remaining:number};
export type Tour = Flight & {tour_id:number; name:string; hotel_name:string; nights:number; check_in:string; check_out:string; flight_price:number};
export type Receipt = {trace?:{sql:string; ms:number; rows:number|null; binds:Record<string,unknown>}[]; ticket_no:string; seat_no?:string; price:number; fare_class:string; flight_no:string; departure_time:string; departure_city:string; arrival_city:string; status:string; tour_id?:number; tour_name?:string; hotel_name?:string; nights?:number};
export type Catalog = {airports:Airport[]; dates:string[]; flight_count:number; route_count:number; routes:Route[]};
