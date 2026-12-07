// Single entry point for API calls. With VITE_DEMO=1 (GitHub Pages) it answers from a recorded snapshot of the
// real Oracle-backed API (src/demo/data.json, made by backend/record_demo.py); otherwise it calls /api.
export const DEMO = import.meta.env.VITE_DEMO === '1';
type Snapshot = {recorded_at:string; catalog:any; flights:Record<string,{flights:any[];meta:any}>; tours:any; seats:Record<string,any>; booking_trace:any[]};
let snapshot:Promise<Snapshot>|null = null;
const loadSnapshot = () => snapshot ??= import('./demo/data.json').then(m=>m.default as unknown as Snapshot);
export const demoRecordedAt = async () => (await loadSnapshot()).recorded_at;
const json = (data:unknown,status=200) => new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
const wait = (ms:number) => new Promise(r=>setTimeout(r,ms));

async function demoFetch(path:string, init?:RequestInit):Promise<Response> {
  const snap = await loadSnapshot();
  const [route,query=''] = path.split('?');
  const q = new URLSearchParams(query);
  if(route==='session') return json({csrf:'demo'});
  if(route==='catalog') return json(snap.catalog);
  if(route==='tours') return json(snap.tours);
  if(route==='subscriptions') return json({subscribed:true});
  let m = route.match(/^flights\/(\d+)\/seats$/);
  if(m) return snap.seats[m[1]] ? json(snap.seats[m[1]]) : json({detail:'Flight not found'},404);
  if(route==='flights'){
    const fare = q.get('fare_class')==='BUSINESS'?'BUSINESS':'ECONOMY', base = snap.flights[fare];
    const code = (id:string|null) => id ? snap.catalog.airports.find((a:any)=>String(a.airport_id)===id)?.iata_code : undefined;
    const dep = q.get('departure'), arr = q.get('arrival'), day = q.get('day');
    if(dep && dep===arr) return json({detail:'Выберите разные аэропорты.'},422);
    const list = base.flights.filter((f:any)=>(!dep||f.departure_code===code(dep))&&(!arr||f.arrival_code===code(arr))&&(!day||f.departure_time.slice(0,10)===day));
    const meta = {...base.meta,queries:base.meta.queries.map((x:any)=>({...x,rows:list.length,binds:{fare_class:fare,departure:dep?Number(dep):null,arrival:arr?Number(arr):null,day}}))};
    return json({flights:list,meta});
  }
  if(route==='bookings' && init?.method==='POST'){
    const body = JSON.parse(String(init.body)), fare = body.fare_class as string;
    const flight = snap.flights[fare]?.flights.find((f:any)=>f.flight_id===body.flight_id);
    if(!flight) return json({detail:'Этот рейс больше недоступен для бронирования.'},409);
    const tour = body.tour_id ? snap.tours.tours.find((t:any)=>t.tour_id===body.tour_id) : null;
    await wait(700);
    const receipt:Record<string,unknown> = {ticket_no:'DEMO'+Math.random().toString(16).slice(2,12).toUpperCase(),price:tour?tour.price:flight.price,fare_class:fare,flight_no:flight.flight_no,
      departure_time:flight.departure_time,departure_city:flight.departure_city,arrival_city:flight.arrival_city,currency:'KZT',status:'RESERVED',seat_no:body.seat_no,
      trace:[...snap.booking_trace,{sql:'COMMIT',ms:0,rows:null,binds:{}}]};
    if(tour) Object.assign(receipt,{tour_id:tour.tour_id,tour_name:tour.name,hotel_name:tour.hotel_name,nights:tour.nights,flight_price:flight.price,check_in:tour.check_in,check_out:tour.check_out,educational:true});
    return json(receipt,201);
  }
  return json({detail:'Not found'},404);
}
export const apiFetch = (path:string, init?:RequestInit):Promise<Response> => DEMO ? demoFetch(path,init) : fetch('/api/'+path,init);
