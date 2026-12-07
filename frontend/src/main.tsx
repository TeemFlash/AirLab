import React, {lazy, Suspense, useCallback, useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {AnimatePresence, motion, MotionConfig, useReducedMotion} from 'motion/react';
import {ArrowRight, ArrowUpRight, ArrowLeftRight, CalendarDays, ChevronDown, X, Check, Menu, Ticket, LoaderCircle, Minus, Maximize2, Flame, BedDouble, Mail} from 'lucide-react';
import {text, errorText, cityName, tourName, money as formatMoney, dayLabel as formatDay, countLabel, type Language, type TextKey} from './i18n';
import './style.css';
import SelectField from './SelectField';
import TravelDetails from './TravelDetails';
import JourneyCollection from './JourneyCollection';
import SeatPicker from './SeatPicker';
import './Hero.css';
import {Preloader, Cursor, SplitText, Magnetic} from './Cinematic';
import {RouteRadar, DeparturesBoard, UnderTheHood, ErDiagram, BookingTrace, traceToMeta, crText, type QueryMeta} from './ControlRoom';
import './cinematic.css';
import './controlroom.css';
import {destinationInfo} from './destinations';
import {apiFetch, DEMO, demoRecordedAt} from './api';
import {asset} from './base';
const HeroPlane = lazy(()=>import('./HeroPlane'));

import type {Route, Flight, Tour, Receipt, Catalog} from './types';
type Tab = 'flights' | 'tours' | 'directions' | 'schedule';
const tabs:Tab[] = ['flights','tours','directions','schedule'];
const time = (d:string) => d.slice(11,16);
const ease = [.22,1,.36,1] as const;
function stored(key:string) {try{return localStorage.getItem(key);}catch{return null;}}
function save(key:string,value:string) {try{localStorage.setItem(key,value);}catch{}}
async function api(path:string, init?:RequestInit) {
  let response:Response;
  try {response = await apiFetch(path,init);}
  catch {throw new Error('networkError');}
  let data;
  try {data = await response.json();} catch {throw new Error('dataError');}
  if (!response.ok) throw new Error(typeof data.detail==='string' ? data.detail : 'formError');
  return data;
}
function Brand({lang}:{lang:Language}) {
  return <a className="brand" href="#top" aria-label={text(lang,'home')}>
    <svg className="brand-mark" viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" d="M6 10h52v10H37v34H27V20H6Z"/><path fill="#e08a55" d="m41 30 17-6-6 20-5-9Z"/></svg>
  </a>;
}
function App() {
  const reduce = useReducedMotion();
  const [catalogMeta,setCatalogMeta] = useState<QueryMeta|null>(null), [flightsMeta,setFlightsMeta] = useState<QueryMeta|null>(null), [hood,setHood] = useState(false), [activeRoute,setActiveRoute] = useState<string|null>(null);
  const [demoDate,setDemoDate] = useState('');
  useEffect(()=>{if(DEMO)demoRecordedAt().then(d=>setDemoDate(d.slice(0,10)));},[]);
  const [plane3d,setPlane3d] = useState<'loading'|'ready'|'failed'>('loading');
  const planeReady = useCallback(()=>setPlane3d('ready'),[]), planeFail = useCallback(()=>setPlane3d('failed'),[]);
  const [lang,setLang] = useState<Language>(()=>stored('airlab_language')==='ru'?'ru':'en');
  const [detailKey,setDetailKey] = useState(()=>location.hash.slice(1));
  const t = (key:TextKey) => text(lang,key);
  const cityLabel = (value:string) => cityName(lang,value);
  const money = (n:number) => formatMoney(lang,n);
  const dayLabel = (d:string) => formatDay(lang,d);
  const count = (n:number,kind:'flights'|'routes'|'seats'|'nights') => countLabel(lang,n,kind);
  const [catalog,setCatalog] = useState<Catalog|null>(null);
  const [flights,setFlights] = useState<Flight[]>([]), [allFlights,setAllFlights] = useState<Flight[]>([]), [businessFlights,setBusinessFlights] = useState<Flight[]>([]), [tours,setTours] = useState<Tour[]>([]);
  const [tourLoading,setTourLoading] = useState(true);
  const [loading,setLoading] = useState(true), [error,setError] = useState(''), [tourError,setTourError] = useState('');
  const [departure,setDeparture] = useState(''), [arrival,setArrival] = useState(''), [day,setDay] = useState(''), [fare,setFare] = useState('ECONOMY');
  const [tab,setTab] = useState<Tab>('flights'), [menu,setMenu] = useState(false), [searched,setSearched] = useState(false);
  const [selected,setSelected] = useState<Flight|null>(null), [tour,setTour] = useState<Tour|null>(null), [receipt,setReceipt] = useState<Receipt|null>(null), [emptyReceipt,setEmptyReceipt] = useState(false);
  const [windowState,setWindowState] = useState<'open'|'closed'|'minimized'>('closed'), [closing,setClosing] = useState<'closed'|'minimized'|null>(null);
  const [bookingStep,setBookingStep] = useState<'seats'|'passenger'>('seats');
  const [selectedSeat,setSelectedSeat] = useState<string|null>(null), [exitConsent,setExitConsent] = useState(false);
  const [bookingError,setBookingError] = useState(''), [sending,setSending] = useState(false), [csrf,setCsrf] = useState(''), [requestId,setRequestId] = useState('');
  const [name,setName] = useState(''), [email,setEmail] = useState(''), [city,setCity] = useState(''), [birth,setBirth] = useState(''), [consent,setConsent] = useState(false);
  const [subscriberEmail,setSubscriberEmail] = useState(''), [subscriberConsent,setSubscriberConsent] = useState(false), [subscribing,setSubscribing] = useState(false), [subscribed,setSubscribed] = useState(false), [subscriptionError,setSubscriptionError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null), results = useRef<HTMLElement>(null), menuButton = useRef<HTMLButtonElement>(null);
  const searchNumber = useRef(0);

  async function loadTours() {
    setTourLoading(true);setTourError('');
    try {setTours((await api('tours')).tours);} catch(e) {setTourError((e as Error).message);}finally{setTourLoading(false);}
  }
  async function load() {
    setLoading(true); setError('');
    try {
      const [c,f,s,b] = await Promise.all([api('catalog'),api('flights'),api('session'),api('flights?fare_class=BUSINESS')]);
      setCatalog(c); setCatalogMeta(c.meta??null); setFlightsMeta(f.meta??null); setFlights(f.flights); setAllFlights(f.flights); setBusinessFlights(b.flights); setCsrf(s.csrf);
    } catch(e) {setError((e as Error).message);} finally {setLoading(false);}
  }
  useEffect(()=>{load(); loadTours();},[]);
  useEffect(()=>{document.documentElement.lang=lang;document.title=lang==='ru'?'Temirlan Airlines - рейсы и туры':'Temirlan Airlines - flights and tours';},[lang]);
  useEffect(()=>{document.documentElement.dataset.theme='dark';},[]);
  useEffect(()=>{
    const sync=()=>{setDetailKey(location.hash.slice(1));if(location.hash==='#top'||/^#(?:city|destination|tour)\//.test(location.hash))window.scrollTo({top:0,behavior:'instant'});};
    window.addEventListener('hashchange',sync);return()=>window.removeEventListener('hashchange',sync);
  },[]);
  useEffect(()=>{
    const header=document.querySelector('.site-header');
    const update=()=>header?.classList.toggle('is-scrolled',window.scrollY>24);
    update();window.addEventListener('scroll',update,{passive:true});return()=>window.removeEventListener('scroll',update);
  },[]);
  useEffect(()=>{
    const elements=document.querySelectorAll<HTMLElement>('.reveal');
    if(reduce){elements.forEach(el=>el.classList.add('is-visible'));return;}
    if(!('IntersectionObserver' in window))return;
    document.documentElement.classList.add('reveal-ready');
    const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('is-visible');observer.unobserve(entry.target);}}),{threshold:.08,rootMargin:'0px 0px 40px 0px'});
    elements.forEach(el=>observer.observe(el));
    return()=>observer.disconnect();
  },[reduce,catalog,tours,tab,detailKey]);
  useEffect(()=>{
    if(reduce||!matchMedia('(hover: hover) and (pointer: fine)').matches)return;
    let current:HTMLElement|null=null, frame=0, px=50, py=50;
    const reset=()=>{if(current){current.style.setProperty('--x','50%');current.style.setProperty('--y','0%');current.style.setProperty('--tilt-x','0deg');current.style.setProperty('--tilt-y','0deg');}};
    const move=(event:PointerEvent)=>{
      const target=(event.target as Element).closest<HTMLElement>('.glass-card');
      if(target!==current){reset();current=target;}
      if(!target)return;
      const rect=target.getBoundingClientRect();
      px=Math.max(0,Math.min(100,(event.clientX-rect.left)/rect.width*100));
      py=Math.max(0,Math.min(100,(event.clientY-rect.top)/rect.height*100));
      if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(!current)return;current.style.setProperty('--x',`${px}%`);current.style.setProperty('--y',`${py}%`);if(current.hasAttribute('data-tilt')){current.style.setProperty('--tilt-x',`${(50-py)*.045}deg`);current.style.setProperty('--tilt-y',`${(px-50)*.045}deg`);}});
    };
    const leave=()=>{reset();current=null;};
    document.addEventListener('pointermove',move,{passive:true});document.addEventListener('pointerleave',leave);
    return()=>{cancelAnimationFrame(frame);reset();document.removeEventListener('pointermove',move);document.removeEventListener('pointerleave',leave);};
  },[reduce]);
  useEffect(()=>{
    if (windowState==='open') dialog.current?.showModal();
    else dialog.current?.close();
  },[windowState]);
  useEffect(()=>{
    if (!menu) return;
    const closeMenu = (e:KeyboardEvent) => {if(e.key==='Escape'){setMenu(false);menuButton.current?.focus();}};
    const outside = (e:PointerEvent) => {if(!(e.target as Element).closest('header')) setMenu(false);};
    document.addEventListener('keydown',closeMenu); document.addEventListener('pointerdown',outside);
    return ()=>{document.removeEventListener('keydown',closeMenu);document.removeEventListener('pointerdown',outside);};
  },[menu]);

  const routes = catalog?.routes || [];
  const matchingRoutes = routes.filter(r=>(!departure||String(r.departure_airport_id)===departure)&&(!arrival||String(r.arrival_airport_id)===arrival));
  const dates = [...new Set(matchingRoutes.flatMap(r=>r.dates))].sort();
  const origins = catalog?.airports.filter(a=>routes.some(r=>r.departure_airport_id===a.airport_id)) || [];
  const destinations = catalog?.airports.filter(a=>routes.some(r=>r.arrival_airport_id===a.airport_id&&(!departure||String(r.departure_airport_id)===departure))) || [];
  const canSwap = Boolean(departure&&arrival&&routes.some(r=>String(r.departure_airport_id)===arrival&&String(r.arrival_airport_id)===departure));
  const scrollResults = () => results.current?.scrollIntoView({behavior:reduce?'instant':'smooth'});
  function navigate(next:Tab) {setTab(next);setMenu(false);setDetailKey('flights');location.hash='flights';requestAnimationFrame(scrollResults);}
  function showDetails(key:string) {setDetailKey(key);location.hash=key;setMenu(false);window.scrollTo({top:0,behavior:'instant'});}
  function changeDeparture(value:string) {
    setDeparture(value);setDay('');
    if(arrival&&!routes.some(r=>(!value||String(r.departure_airport_id)===value)&&String(r.arrival_airport_id)===arrival)) setArrival('');
  }
  async function search(e?:React.FormEvent, filters?:{departure:string;arrival:string;day:string;fare:string}) {
    e?.preventDefault();
    const f = filters || {departure,arrival,day,fare};
    const call = ++searchNumber.current;
    setError('');setLoading(true);setSearched(Boolean(f.departure||f.arrival||f.day||f.fare!=='ECONOMY'));setTab('flights');
    try {
      const q = new URLSearchParams({fare_class:f.fare});
      if(f.departure) q.set('departure',f.departure);
      if(f.arrival) q.set('arrival',f.arrival);
      if(f.day) q.set('day',f.day);
      const data = await api('flights?'+q);
      if(call===searchNumber.current){setFlights(data.flights);setFlightsMeta(data.meta??null);scrollResults();}
    } catch(e) {if(call===searchNumber.current){setError((e as Error).message);setFlights([]);}}
    finally {if(call===searchNumber.current) setLoading(false);}
  }
  function reset() {
    setDeparture('');setArrival('');setDay('');setFare('ECONOMY');
    search(undefined,{departure:'',arrival:'',day:'',fare:'ECONOMY'});
  }
  function openFare(fareClass:string) {
    setDeparture('');setArrival('');setDay('');setFare(fareClass);
    search(undefined,{departure:'',arrival:'',day:'',fare:fareClass});
  }
  function pickRoute(r:Route) {
    const f={departure:String(r.departure_airport_id),arrival:String(r.arrival_airport_id),day:'',fare:'ECONOMY'};
    setDeparture(f.departure);setArrival(f.arrival);setDay('');setFare('ECONOMY');setActiveRoute([r.departure_code,r.arrival_code].sort().join('-'));search(undefined,f);
  }
  function openRoute(r:Route) {showDetails(`destination/${r.departure_code}/${r.arrival_code}`);}
  function choose(f:Flight,tourPackage:Tour|null=null) {
    setBookingStep('seats');setSelectedSeat(null);setExitConsent(false);
    setSelected(f);setTour(tourPackage);setReceipt(null);setEmptyReceipt(false);setBookingError('');setRequestId(crypto.randomUUID());setConsent(false);setClosing(null);setWindowState('open');
  }
  function finishClose() {
    if(!closing) return;
    setWindowState(closing);setClosing(null);
    if(closing==='closed'){setSelected(null);setTour(null);setReceipt(null);setEmptyReceipt(false);setBookingError('');}
  }
  const close = (target:'closed'|'minimized'='closed') => {if(!sending&&!closing) setClosing(target);};
  function viewReceipt() {
    setSelected(null);setTour(null);setReceipt(null);setClosing(null);setEmptyReceipt(true);
    try {const saved=sessionStorage.getItem('airlab_receipt');if(saved){setReceipt(JSON.parse(saved));setEmptyReceipt(false);}} catch {}
    setWindowState('open');
  }
  async function submit(e:React.FormEvent) {
    e.preventDefault();if(!selected||sending) return;
    setSending(true);setBookingError('');
    try {
      const body={request_id:requestId,flight_id:selected.flight_id,fare_class:selected.fare_class,full_name:name,email,city,birth_date:birth,consent,...(selectedSeat?{seat_no:selectedSeat,exit_consent:exitConsent}:{}),...(tour?{tour_id:tour.tour_id}:{})};
      const r=await api('bookings',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(body)});
      try {sessionStorage.setItem('airlab_receipt',JSON.stringify(r));} catch {}
      setReceipt(r);setSelected(null);setTour(null);
      const update = (f:Flight) => f.flight_id===selected.flight_id?{...f,remaining:Math.max(0,f.remaining-1)}:f;
      setFlights(old=>old.map(update));setAllFlights(old=>old.map(update));setBusinessFlights(old=>old.map(update));
      setTours(old=>old.map(item=>({...item,remaining:item.flight_id===selected.flight_id?Math.max(0,item.remaining-1):item.remaining})));
    } catch(e) {const message=(e as Error).message;setBookingError(message);if(message==='Место недоступно. Выберите другое место.')setBookingStep('seats');} finally {setSending(false);}
  }
  async function subscribe(e:React.FormEvent) {
    e.preventDefault();if(subscribing)return;
    setSubscribing(true);setSubscriptionError('');setSubscribed(false);
    try{await api('subscriptions',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify({email:subscriberEmail,consent:subscriberConsent})});setSubscribed(true);}
    catch(e){setSubscriptionError((e as Error).message);}finally{setSubscribing(false);}
  }
  function changePassenger(setter:React.Dispatch<React.SetStateAction<string>>,value:string) {setter(value);setRequestId(crypto.randomUUID());}
  const heroCode='NQZ';
  const heroCity=destinationInfo[heroCode];
  const detailParts=detailKey.split('/');
  const showDetail=['city','destination','tour'].includes(detailParts[0]);
  const detailRoute=detailParts[0]==='destination'?routes.find(r=>r.departure_code===detailParts[1]&&r.arrival_code===detailParts[2]):undefined;
  const detailTour=detailParts[0]==='tour'?tours.find(t=>String(t.tour_id)===detailParts[1]):undefined;
  const detailCity=detailRoute?.arrival_code||detailTour?.arrival_code||(detailParts[0]==='city'?detailParts[1]:'');
  const detailFlights=allFlights.filter(f=>detailRoute?f.departure_code===detailRoute.departure_code&&f.arrival_code===detailRoute.arrival_code:f.arrival_code===detailCity);
  const detailTours=tours.filter(t=>t.arrival_code===detailCity&&(!detailRoute||t.departure_code===detailRoute.departure_code));
  const panelTitle = tab==='tours'?t('tours'):tab==='directions'?t('allDirections'):tab==='schedule'?t('timetable'):searched?t('yourFlights'):t('allFlights');
  const minPrice=(items:{price:number;remaining:number}[])=>{const prices=items.filter(item=>item.remaining>0).map(item=>item.price);return prices.length?Math.min(...prices):null;};
  const prices=[{title:'pricingEconomy',detail:'economyDetail',button:'viewEconomy',value:minPrice(allFlights),action:()=>openFare('ECONOMY')},{title:'pricingBusiness',detail:'businessDetail',button:'viewBusiness',value:minPrice(businessFlights),action:()=>openFare('BUSINESS')},{title:'pricingTour',detail:'tourDetail',button:'viewTours',value:minPrice(tours),action:()=>navigate('tours')}];
  const flightRows = (items:Flight[]) => <div className="flight-list">{items.map(f=><article className="flight glass glass-card" key={f.flight_id}>
    <div className="flight-brand"><div><strong>{f.flight_no}</strong><span>{f.model}</span></div></div>
    <div className="flight-route"><div><strong>{time(f.departure_time)}</strong><span>{cityLabel(f.departure_code)} <b>{f.departure_code}</b></span></div><div className="flight-line"><small>{dayLabel(f.departure_time)}</small><span><i/></span><small>{t('direct')}</small></div><div><strong>{time(f.arrival_time)}</strong><span>{cityLabel(f.arrival_code)} <b>{f.arrival_code}</b></span></div></div>
    <div className="flight-fare"><strong>{money(f.price)}</strong><span>{t(f.fare_class==='ECONOMY'?'economy':'business')} · {count(f.remaining,'seats')}</span></div>
    <button className="btn book-button" disabled={!f.remaining} onClick={()=>choose(f)} aria-label={`${t('selectFlight')} ${f.flight_no} ${dayLabel(f.departure_time)}`}>{t('choose')} <ArrowUpRight size={18}/></button>
  </article>)}</div>;

  return <MotionConfig reducedMotion="user">
    <a href="#search" className="skip">{t('skip')}</a>
    {!showDetail&&plane3d!=="failed"&&<Suspense fallback={null}><HeroPlane onReady={planeReady} onFail={planeFail}/></Suspense>}
    {DEMO&&<div className="demo-bar" role="note">{lang==='ru'?`Статичная демо-версия: данные записаны из Oracle ${demoDate}; бронирования имитируются. Код: GitHub.`:`Static demo: data recorded from Oracle on ${demoDate}; bookings are simulated.`}</div>}
    <Preloader ready={plane3d!=="loading"} label={t('loading')}/><Cursor/>
    <header className="site-header glass"><Brand lang={lang}/><nav aria-label={t('navigation')}>{tabs.map(id=><button key={id} onClick={()=>navigate(id)}>{t(id)}</button>)}</nav>
      <div className="header-actions">
        <div className="language-switch" role="group" aria-label={t('language')}>{(['ru','en'] as const).map(code=><button key={code} lang={code} aria-label={code==='ru'?'Русский':'English'} aria-pressed={lang===code} onClick={()=>{setLang(code);save('airlab_language',code);}}>{code.toUpperCase()}</button>)}</div>
        <button className="receipt-link btn" onClick={viewReceipt}><Ticket size={17}/><span>{t('myBooking')}</span></button>
        <button ref={menuButton} className="menu-btn" aria-label={t(menu?'closeMenu':'openMenu')} aria-expanded={menu} aria-controls="mobile-menu" onClick={()=>setMenu(!menu)}>{menu?<X/>:<Menu/>}</button>
      </div>
      <AnimatePresence>{menu&&<motion.nav id="mobile-menu" aria-label={t('mobileNavigation')} className="mobile-menu glass" initial={{opacity:0,transform:reduce?'translateY(0px) scale(1)':'translateY(-8px) scale(.97)'}} animate={{opacity:1,transform:'translateY(0px) scale(1)'}} exit={{opacity:0,transform:reduce?'translateY(0px) scale(1)':'translateY(-8px) scale(.97)'}} transition={{duration:.2,ease}}>{tabs.map(id=><button key={id} onClick={()=>navigate(id)}>{t(id)}<ArrowUpRight size={16}/></button>)}<button onClick={()=>{setMenu(false);viewReceipt();}}>{t('myBooking')}<Ticket size={16}/></button></motion.nav>}</AnimatePresence>
    </header>
    <main>
      {showDetail ? (destinationInfo[detailCity] ? <TravelDetails
        lang={lang} cityCode={detailCity} route={detailRoute} tour={detailTour}
        flights={detailFlights} tours={detailTours} flightResults={flightRows(detailFlights)}
        onBook={(flight,packageTour)=>choose(flight,packageTour??null)}
        onTour={item=>showDetails(`tour/${item.tour_id}`)}
        onBack={()=>navigate(detailParts[0]==='tour'?'tours':'directions')}
      /> : <section className="wrap empty detail-unavailable"><h1>{loading||tourLoading?t('loading'):t('unavailable')}</h1><button className="btn" onClick={()=>navigate('directions')}>{t('allDirections')}<ArrowRight size={18}/></button></section>) : <>
      <section className="hero" id="top" data-enter aria-labelledby="hero-title">
        <div className="hero-city-scene" aria-hidden="true"><picture>
          <source media="(max-width: 599px)" srcSet={asset(`destinations/${heroCode}-mobile.webp`)}/>
          <img className="hero-city-image" src={heroCity.image} alt="" width="1280" height="720"
            style={{objectPosition:'25% center'}} fetchPriority="high" decoding="async"/>
        </picture></div>
        {plane3d!=="ready"&&<picture><source media="(max-width: 599px)" srcSet={asset("zhumak-aircraft-small.webp")}/>
          <img className="hero-aircraft" src={asset("zhumak-aircraft.webp")} width="1672" height="941" alt={t('aircraft')} fetchPriority="high"/>
        </picture>}
        <div className="wrap hero-content">
          <div className="hero-copy">
            <p className="eyebrow">{lang==='en'?'TEMIRLAN AIRLINES · AIRPORT CONTROL ROOM':'TEMIRLAN AIRLINES · ДИСПЕТЧЕРСКАЯ'}</p>
            <h1 id="hero-title"><span><SplitText text={lang==='en'?'Every route.':'Каждый рейс.'}/><span className="hero-title-dot">.</span></span></h1>
            <p className="hero-subtitle">{lang==='en'?'Flights, seats and bookings served live from an Oracle airport database.':'Рейсы, места и бронирования - напрямую из базы данных аэропорта Oracle.'}</p>
            <div className="hero-actions"><Magnetic><a className="btn hero-search-link" href="#search">{t('findFlights')} <ArrowRight size={18}/></a></Magnetic><button className="hero-explore-link" onClick={()=>document.getElementById('database')?.scrollIntoView({behavior:'smooth'})}>{lang==='en'?'See the database':'Смотреть базу'} <ArrowUpRight size={18}/></button></div>
          </div>
          <div className="search-wrap glass"><div className="search-top"><span>{t('flights')}</span><span>{t('oneWay')}</span></div>
            <form id="search" className="search" onSubmit={search}>
              <div className="route-fields">
                <SelectField id="departure" label={t('from')} value={departure} onChange={changeDeparture} options={[{value:'',label:t('allAirports')},...origins.map(a=>({value:String(a.airport_id),label:cityLabel(a.iata_code),detail:a.iata_code}))]}/>
                <button type="button" className="swap" aria-label={t('swap')} disabled={!canSwap} onClick={()=>{setDeparture(arrival);setArrival(departure);setDay('');}}><ArrowLeftRight size={18}/></button>
                <SelectField id="arrival" label={t('to')} value={arrival} onChange={value=>{setArrival(value);setDay('');}} options={[{value:'',label:t('allDirections')},...destinations.map(a=>({value:String(a.airport_id),label:cityLabel(a.iata_code),detail:a.iata_code}))]}/>
              </div>
              <SelectField id="departure-date" label={t('departureDate')} value={day} onChange={setDay} options={[{value:'',label:t('anyDate')},...dates.map(d=>({value:d,label:dayLabel(d)}))]}/>
              <SelectField id="cabin" label={t('cabin')} value={fare} onChange={setFare} options={[{value:'ECONOMY',label:t('economy')},{value:'BUSINESS',label:t('business')}]}/>
              <button className="btn search-button" type="submit" disabled={loading} aria-label={t('findFlights')}>{loading?<LoaderCircle className="spin" size={22}/>:<><span>{t('findFlights')}</span><ArrowRight size={22}/></>}</button>
            </form>
            <div className="hero-bottom"><span>{t('timezone')}</span></div>
            {error&&<p className="error hero-error" role="alert">{errorText(lang,error)} <button onClick={()=>catalog?search():load()}>{t('retry')}</button></p>}
          </div>
        </div>
      </section>
      <div className="wrap"><section className="stats-strip reveal" aria-label={t('timetable')}><div><strong>{catalog?.flight_count??'—'}</strong><span>{t('flightCount')}</span></div><div><strong>{catalog?.route_count??'—'}</strong><span>{t('routeCount')}</span></div><div><strong>{tourError?'—':tours.length}</strong><span>{t('tourCount')}</span></div></section></div>
      <section className="wrap cr-section reveal" id="routes" aria-labelledby="routes-title"><p className="eyebrow">{crText(lang,'routesEyebrow')}</p><h2 id="routes-title">{crText(lang,'routesTitle')}</h2><p className="cr-lead">{crText(lang,'routesLead')}</p>
        <RouteRadar lang={lang} airports={catalog?.airports??[]} routes={routes} active={activeRoute} onPick={pickRoute}/></section>
      <section className="wrap cr-section reveal" id="board" aria-labelledby="board-title"><p className="eyebrow">{crText(lang,'boardEyebrow')}</p><h2 id="board-title">{crText(lang,'boardTitle')}</h2>
        <DeparturesBoard lang={lang} flights={allFlights} onSelect={f=>choose(f)}/></section>
      <JourneyCollection lang={lang} routes={routes} tours={tours} onRoute={openRoute} onTour={item=>showDetails(`tour/${item.tour_id}`)}/>
      <section className="flights-section" id="flights" ref={results} aria-labelledby="flights-title"><div className="wrap">
        <div className="content-tabs glass" role="tablist" aria-label={t('sections')}>{tabs.map((id,index)=><button key={id} id={`tab-${id}`} role="tab" aria-selected={tab===id} aria-controls={`panel-${id}`} tabIndex={tab===id?0:-1} onClick={()=>setTab(id)} onKeyDown={e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();const next=tabs[(index+(e.key==='ArrowRight'?1:tabs.length-1))%tabs.length];setTab(next);document.getElementById(`tab-${next}`)?.focus();}}}>{id==='tours'&&<Flame size={17}/>}<span>{t(id)}</span>{tab===id&&<motion.i layoutId="tab-line" transition={{duration:reduce?0:.2,ease}}/>}</button>)}</div>
        <div className="section-heading"><h2 id="flights-title">{panelTitle}<span>.</span></h2>{tab==='flights'?<div className="result-count"><span aria-live="polite">{loading?t('loading'):count(flights.length,'flights')}</span>{searched&&<button onClick={reset}>{t('resetFilters')} <X size={14}/></button>}</div>:<span className="section-meta">{tab==='tours'?t('flightHotel'):tab==='directions'?count(routes.length,'routes'):t('timezone')}</span>}</div>
        <AnimatePresence mode="wait"><motion.div key={tab} id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:reduce?.05:.12}}>
          {tab==='flights'&&(loading?<div className="loading-state glass" role="status"><LoaderCircle className="spin"/>{t('loadingFlights')}</div>:flights.length?flightRows(flights):<div className="empty glass"><h3>{t(error?'timetableUnavailable':'noFlights')}</h3><p>{error?errorText(lang,error):t('otherDates')}</p><button className="btn" onClick={()=>catalog?reset():load()}>{t('showAllFlights')} <ArrowRight size={18}/></button></div>)}
          {tab==='directions'&&<div className="destination-grid">{routes.map(r=><button className="destination-card glass glass-card" key={`${r.departure_code}-${r.arrival_code}`} onClick={()=>openRoute(r)}><span className="destination-photo"><img src={destinationInfo[r.arrival_code]?.image} alt={cityLabel(r.arrival_code)} width="900" height="650" loading="lazy"/><span>{r.departure_code} <ArrowRight size={14}/> {r.arrival_code}</span></span><span className="destination-title"><span className="card-title">{cityLabel(r.arrival_code)}</span><ArrowUpRight size={25}/></span><span className="card-description">{t('departing')}: {cityLabel(r.departure_code)}</span><strong>{t('startingAt')} {money(r.min_price)}</strong></button>)}</div>}
          {tab==='tours'&&(tourError?<div className="empty glass"><p role="alert">{errorText(lang,tourError)}</p><button className="btn" onClick={loadTours}>{t('loadTours')}</button></div>:tours.length?<><div className="tour-grid">{tours.map(item=><article className="tour-card glass glass-card" key={item.tour_id}><div className="tour-photo"><img src={destinationInfo[item.arrival_code]?.image} alt={cityLabel(item.arrival_code)} width="900" height="650" loading="lazy"/><span className="tour-label"><Flame size={14}/>{t('educationalTour')}</span><span className="tour-nights">{count(item.nights,'nights')}</span></div><div className="tour-body"><p className="tour-origin">{cityLabel(item.departure_code)} <ArrowRight size={13}/> {cityLabel(item.arrival_code)} · {dayLabel(item.departure_time)}</p><h3>{tourName(lang,item.name)}</h3><p className="hotel"><BedDouble size={16}/>{item.hotel_name}</p><div className="tour-price"><div><small>{t('perPerson')}</small><strong>{money(item.price)}</strong></div><button className="btn" onClick={()=>showDetails(`tour/${item.tour_id}`)} disabled={!item.remaining} aria-label={`${t('selectTour')} ${tourName(lang,item.name)}`}><ArrowUpRight size={22}/></button></div></div></article>)}</div><p className="tour-note">{t('tourNote')}</p></>:<div className="empty glass"><p>{t('noTours')}</p></div>)}
          {tab==='schedule'&&<div className="schedule">{[...new Set(allFlights.map(f=>f.departure_time.slice(0,10)))].map(d=><div className="schedule-day glass" key={d}><h3><CalendarDays size={18}/>{dayLabel(d)}</h3>{allFlights.filter(f=>f.departure_time.startsWith(d)).map(f=><button className="schedule-row" key={f.flight_id} onClick={()=>choose(f)} disabled={!f.remaining}><strong>{time(f.departure_time)}</strong><span>{f.flight_no}</span><b>{cityLabel(f.departure_code)} <ArrowRight size={15}/> {cityLabel(f.arrival_code)}</b><small>{t(f.remaining?'onTime':'soldOut')}</small><ArrowUpRight size={20}/></button>)}</div>)}</div>}
        </motion.div></AnimatePresence>
      </div></section>
      <section className="pricing-section wrap reveal" aria-labelledby="pricing-title"><p className="eyebrow">{t('pricingLabel')}</p><h2 id="pricing-title">{t('pricingTitle')}</h2><div className="pricing-grid">{prices.map((price,index)=><article className={`pricing-card glass glass-card${index===1?' featured':''}`} key={price.title}><h3>{t(price.title as TextKey)}</h3><p>{t(price.detail as TextKey)}</p><div className="pricing-value">{price.value!==null?<><small>{t('startingAt')}</small><strong>{money(price.value)}</strong><span>{t('perPerson')}</span></>:<strong>{t('unavailable')}</strong>}</div><button className={`btn${index===1?'':' btn-glass'}`} disabled={price.value===null} onClick={price.action}>{t(price.button as TextKey)}<ArrowUpRight size={18}/></button></article>)}</div></section>
      <section className="faq-section wrap reveal" aria-labelledby="faq-title"><p className="eyebrow">{t('faqLabel')}</p><h2 id="faq-title">{t('faqTitle')}</h2><div className="faq-grid"><div className="faq-list">{([1,2,3,4] as const).map(n=><details className="glass" key={n}><summary>{t(`faq${n}`)}<ChevronDown size={20}/></summary><p>{t(`faq${n}Answer`)}</p></details>)}</div><div className="newsletter glass glass-card"><Mail size={28}/><h3>{t('newsletterTitle')}</h3><p>{t('newsletterText')}</p><form className="newsletter-form" onSubmit={subscribe}><label htmlFor="subscriber-email">{t('email')}</label><div className="newsletter-input"><input id="subscriber-email" type="email" autoComplete="email" maxLength={100} required placeholder={t('emailPlaceholder')} value={subscriberEmail} onChange={e=>{setSubscriberEmail(e.target.value);setSubscribed(false);}}/><button className="btn" type="submit" disabled={!csrf||subscribing}>{subscribing?<LoaderCircle className="spin" size={18}/>:<ArrowRight size={20}/>}<span className="sr-only">{t('subscribe')}</span></button></div><label className="consent"><input type="checkbox" required checked={subscriberConsent} onChange={e=>setSubscriberConsent(e.target.checked)}/><span>{t('subscribeConsent')}</span></label>{subscriptionError&&<p className="newsletter-message error" role="alert">{errorText(lang,subscriptionError)}</p>}{subscribed&&<p className="newsletter-message" role="status"><Check size={17}/>{t('subscriptionSaved')}</p>}</form><p className="form-note">{t('subscriptionNote')}</p></div></div></section>
      </>}
    </main>
    <section className="wrap cr-section reveal" id="database" aria-labelledby="er-title"><p className="eyebrow">{crText(lang,'erEyebrow')}</p><h2 id="er-title">{crText(lang,'erTitle')}</h2><p className="cr-lead">{crText(lang,'erLead')}</p><ErDiagram lang={lang}/></section>
    <UnderTheHood lang={lang} open={hood} onToggle={setHood} sources={[...(receipt?.trace?[{id:'booking',label:lang==='ru'?'Бронь':'Booking',meta:traceToMeta(receipt.trace)}]:[]),{id:'flights',label:crText(lang,'timetable'),meta:flightsMeta},{id:'catalog',label:crText(lang,'catalog'),meta:catalogMeta}]}/>
    <footer className="glass"><div className="wrap"><Brand lang={lang}/><span>© {new Date().getFullYear()} Temirlan Airlines</span></div></footer>
    <AnimatePresence>{windowState==='minimized'&&<motion.button className="minimized-window glass" initial={{opacity:0,transform:'translateY(16px)'}} animate={{opacity:1,transform:'translateY(0px) scale(1)'}} exit={{opacity:0,transform:'translateY(16px)'}} transition={{duration:.2,ease}} onClick={()=>{setClosing(null);setWindowState('open');}}><Ticket size={18}/><span>{selected?`${selected.departure_code} → ${selected.arrival_code}`:t('myBooking')}</span><Maximize2 size={17}/><span className="sr-only">{t('restore')}</span></motion.button>}</AnimatePresence>
    <dialog ref={dialog} aria-labelledby={selected&&bookingStep==='seats'?'seat-title':'modal-title'} className={[closing?'is-closing':'',selected&&bookingStep==='seats'?'seat-dialog':''].join(' ')} onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===dialog.current)close();}}>
      <motion.div className="modal glass" initial={false} animate={{opacity:closing?0:1,transform:reduce?'translateY(0px) scale(1)':closing?(closing==='minimized'?'translateY(40px) scale(.96)':'translateY(12px) scale(.96)'):'translateY(0px) scale(1)'}} transition={{duration:reduce?.08:.25,ease}} onAnimationComplete={finishClose}>
        <div className="window-controls"><button aria-label={t('minimize')} onClick={()=>close('minimized')} disabled={sending}><Minus size={21}/></button><button aria-label={t('close')} onClick={()=>close()} disabled={sending}><X size={21}/></button></div>
        {emptyReceipt?<><Ticket className="empty-ticket" size={34}/><h2 id="modal-title">{t('noBooking')}</h2><p>{t('chooseFlightTour')}</p><button className="btn full" onClick={()=>{close();navigate('flights');}}>{t('findFlight')} <ArrowRight size={18}/></button></>:receipt?<><div className="success-icon"><Check size={27}/></div><p className="eyebrow">{t('confirmed')}</p><h2 id="modal-title">{t('bonVoyage')}</h2><div className="ticket-receipt"><span>{t('bookingNumber')}</span><strong className="ticket-code">{receipt.ticket_no}</strong><div><b>{cityLabel(receipt.departure_city)} → {cityLabel(receipt.arrival_city)}</b><span>{receipt.flight_no} · {dayLabel(receipt.departure_time)} · {time(receipt.departure_time)}</span></div>{receipt.seat_no&&<p>{lang==='en'?'Seat':'Место'} <strong>{receipt.seat_no}</strong></p>}{receipt.hotel_name&&<p><BedDouble size={16}/>{receipt.hotel_name} · {count(receipt.nights||0,'nights')}</p>}<div className="total"><span>{t('total')}</span><strong>{money(receipt.price)}</strong></div></div>{receipt.trace&&<BookingTrace lang={lang} trace={receipt.trace}/>}<p className="form-note">{t('demoBooking')}</p><button className="btn full" onClick={()=>close()}>{t('done')} <Check size={18}/></button></>:selected&&(bookingStep==='seats'?<><SeatPicker flightId={selected.flight_id} lang={lang} selected={selectedSeat} exitConsent={exitConsent} onSelect={value=>{setSelectedSeat(value);setRequestId(crypto.randomUUID());if(value)setBookingError('');}} onExitConsent={value=>{setExitConsent(value);setRequestId(crypto.randomUUID());}} onContinue={()=>setBookingStep('passenger')}/>{bookingError&&<p className="error" role="alert">{errorText(lang,bookingError)}</p>}</>:<>
          <p className="eyebrow">{tour?t('bookingTour'):`${t('flight')} ${selected.flight_no}`}</p><h2 id="modal-title">{cityLabel(selected.departure_code)}<span>→ {cityLabel(selected.arrival_code)}</span></h2>
          {tour&&<div className="hotel-summary"><BedDouble size={18}/><div><b>{tour.hotel_name}</b><span>{count(tour.nights,'nights')} · {t('educationalPackage')}</span></div></div>}
          <div className="booking-summary"><span>{dayLabel(selected.departure_time)} · {time(selected.departure_time)} · {t(selected.fare_class==='ECONOMY'?'economy':'business')}</span><strong>{money(tour?.price||selected.price)}</strong></div>
          <div className="booking-seat-summary"><span>{lang==='en'?'Seat':'Место'} <strong>{selectedSeat||(lang==='en'?'Automatic assignment':'Автоматический выбор')}</strong></span><button type="button" onClick={()=>setBookingStep('seats')}>{lang==='en'?'Change seat':'Изменить место'}</button></div>
          <form onSubmit={submit} className="passenger-form"><label>{t('fullName')}<input autoFocus required minLength={3} maxLength={80} autoComplete="name" value={name} onChange={e=>changePassenger(setName,e.target.value)}/></label><label>{t('email')}<input type="email" required maxLength={100} autoComplete="email" value={email} onChange={e=>changePassenger(setEmail,e.target.value)}/></label><div className="form-pair"><label>{t('residence')}<input required minLength={2} maxLength={40} autoComplete="address-level2" value={city} onChange={e=>changePassenger(setCity,e.target.value)}/></label><label>{t('birthDate')}<input type="date" required min="1900-01-01" max={new Date().toISOString().slice(0,10)} value={birth} onChange={e=>changePassenger(setBirth,e.target.value)}/></label></div><label className="consent"><input type="checkbox" required checked={consent} onChange={e=>setConsent(e.target.checked)}/><span>{t('bookingConsent')}</span></label>{bookingError&&<p className="error" role="alert">{errorText(lang,bookingError)}</p>}<button className="btn full" disabled={sending||!csrf} type="submit">{sending?<><LoaderCircle className="spin" size={18}/>{t('saving')}</>:<>{t('confirmBooking')} <ArrowRight size={18}/></>}</button></form>
        </>)}
      </motion.div>
    </dialog>
  </MotionConfig>;
}
createRoot(document.getElementById('root')!).render(<App/>);
