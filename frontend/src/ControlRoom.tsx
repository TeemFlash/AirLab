import {useEffect, useMemo, useRef, useState, type ReactElement} from 'react';
import type {Airport, Flight, Route} from './types';
import type {Language} from './i18n';

export type QueryMeta = {ms:number; tables:string[]; queries:{sql:string; rows:number; ms?:number; binds?:Record<string,unknown>}[]};
type Copy = Record<string,string>;
const words:Record<Language,Copy> = {
  en:{routesEyebrow:'Route radar',routesTitle:'Every route, one query.',routesLead:'Each arc is a row group from A9_FLIGHTS joined to A9_AIRPORTS. Pick a route to filter the timetable.',
    from:'from',flights:'flights',days:'dates',showRoute:'Show flights',boardEyebrow:'Departures',boardTitle:'Live board.',time:'Time',flight:'Flight',route:'Route',aircraft:'Aircraft',seats:'Seats left',price:'From',
    hood:'Under the hood',hoodTitle:'What Oracle just ran',close:'Close',tables:'Tables touched',rows:'rows',copy:'Copy SQL',copied:'Copied',binds:'Bind variables',source:'Data source',
    erEyebrow:'Database',erTitle:'The schema behind it.',erLead:'Tables and columns this site reads or writes. Arrows are foreign keys; the unique index AL_WEB_ACTIVE_SEAT_UQ on A9_TICKETS keeps one active ticket per seat.',
    connected:'Oracle connected',offline:'Oracle offline',noData:'No data yet.',catalog:'Catalog',timetable:'Timetable'},
  ru:{routesEyebrow:'Радар маршрутов',routesTitle:'Каждый маршрут - один запрос.',routesLead:'Каждая дуга - группа строк A9_FLIGHTS, связанная с A9_AIRPORTS. Выберите маршрут, чтобы отфильтровать расписание.',
    from:'от',flights:'рейсов',days:'дат',showRoute:'Показать рейсы',boardEyebrow:'Вылеты',boardTitle:'Табло.',time:'Время',flight:'Рейс',route:'Маршрут',aircraft:'Самолёт',seats:'Мест',price:'От',
    hood:'Под капотом',hoodTitle:'Что выполнила Oracle',close:'Закрыть',tables:'Таблицы',rows:'строк',copy:'Копировать SQL',copied:'Скопировано',binds:'Bind-переменные',source:'Источник данных',
    erEyebrow:'База данных',erTitle:'Схема под сайтом.',erLead:'Таблицы и столбцы, которые читает или пишет сайт. Стрелки - внешние ключи; уникальный индекс AL_WEB_ACTIVE_SEAT_UQ на A9_TICKETS допускает один активный билет на место.',
    connected:'Oracle подключена',offline:'Oracle недоступна',noData:'Данных пока нет.',catalog:'Каталог',timetable:'Расписание'},
};
export const crText = (lang:Language,key:string) => words[lang][key] ?? key;

// ---- coordinates (public airport locations) for the radar; unknown codes are skipped ----
const coords:Record<string,[number,number]> = {ALA:[43.35,77.04],NQZ:[51.02,71.47],IST:[41.26,28.74],DXB:[25.25,55.36],SCO:[43.86,51.09],CIT:[42.36,69.48],GUW:[47.12,51.82],KGF:[49.67,73.33],OSS:[40.61,72.79],TAS:[41.26,69.28],FRU:[43.06,74.48],SVO:[55.97,37.41],DME:[55.41,37.9],LED:[59.8,30.26],FRA:[50.03,8.57],LHR:[51.47,-0.45],PEK:[40.08,116.58],ICN:[37.46,126.44],DEL:[28.56,77.1],AUH:[24.43,54.65],DOH:[25.27,51.61],TBS:[41.67,44.95],GYD:[40.47,50.05]};
const VW = 1000, VH = 520;
function makeProject(codes:string[]) {
  const pts = codes.filter(c=>coords[c]).map(c=>coords[c]);
  if(!pts.length) return null;
  const lats = pts.map(p=>p[0]), lons = pts.map(p=>p[1]);
  const lat0 = (Math.min(...lats)+Math.max(...lats))/2, lon0 = (Math.min(...lons)+Math.max(...lons))/2, cos = Math.cos(lat0*Math.PI/180);
  const dx = (Math.max(...lons)-Math.min(...lons))*cos, dy = Math.max(...lats)-Math.min(...lats);
  const k = Math.min((VW-220)/Math.max(dx,8), (VH-170)/Math.max(dy,8));
  return {lat0,lon0,k,at:(c:string)=>{const [la,lo]=coords[c];return [VW/2+(lo-lon0)*cos*k, VH/2-(la-lat0)*k] as [number,number];}};
}

export function RouteRadar({lang,airports,routes,active,onPick}:{lang:Language;airports:Airport[];routes:Route[];active:string|null;onPick:(r:Route)=>void}) {
  const t = words[lang];
  const [hover,setHover] = useState<string|null>(null);
  const codes = useMemo(()=>[...new Set(airports.map(a=>a.iata_code))],[airports]);
  const proj = useMemo(()=>makeProject(codes),[codes]);
  // one arc per unordered pair; routes in both directions share the arc
  const pairs = useMemo(()=>{
    const map = new Map<string,{a:string;b:string;list:Route[]}>();
    for(const r of routes){const key=[r.departure_code,r.arrival_code].sort().join('-');const e=map.get(key)??{a:r.departure_code,b:r.arrival_code,list:[]};e.list.push(r);map.set(key,e);}
    return [...map.entries()].map(([key,v])=>({key,...v}));
  },[routes]);
  if(!proj) return <p className="cr-empty">{t.noData}</p>;
  const hubs = codes.filter(c=>coords[c]);
  const cityOf = (code:string)=>airports.find(a=>a.iata_code===code)?.city??code;
  const focus = hover ?? active;
  const grid:ReactElement[] = [];
  for(let la=Math.ceil((proj.lat0-VH/2/proj.k)/5)*5; la<=proj.lat0+VH/2/proj.k; la+=5){const y=VH/2-(la-proj.lat0)*proj.k;grid.push(<line key={'la'+la} x1={0} x2={VW} y1={y} y2={y}/>);}
  const cos = Math.cos(proj.lat0*Math.PI/180);
  for(let lo=Math.ceil((proj.lon0-VW/2/proj.k/cos)/5)*5; lo<=proj.lon0+VW/2/proj.k/cos; lo+=5){const x=VW/2+(lo-proj.lon0)*cos*proj.k;grid.push(<line key={'lo'+lo} x1={x} x2={x} y1={0} y2={VH}/>);}
  return <div className="radar">
    <svg viewBox={`0 0 ${VW} ${VH}`} role="img" aria-label={t.routesTitle}>
      <defs><radialGradient id="radar-glow" cx="50%" cy="50%" r="60%"><stop offset="0" stopColor="#8ec1ff" stopOpacity=".12"/><stop offset="1" stopColor="#8ec1ff" stopOpacity="0"/></radialGradient></defs>
      <rect width={VW} height={VH} fill="url(#radar-glow)"/>
      <g className="radar-grid">{grid}</g>
      <g className="radar-rings">{[110,210,310,410].map(r=><circle key={r} cx={VW/2} cy={VH/2} r={r}/>)}</g>
      {pairs.map(p=>{
        const [x1,y1]=proj.at(p.a),[x2,y2]=proj.at(p.b),mx=(x1+x2)/2,my=(y1+y2)/2,len=Math.hypot(x2-x1,y2-y1)||1,bend=Math.min(120,len*.28);
        const cx=mx-(y2-y1)/len*bend,cy=my+(x2-x1)/len*bend-bend*.4,d=`M${x1},${y1} Q${cx},${cy} ${x2},${y2}`;
        const on = focus===p.a||focus===p.b||active===p.key;
        return <g key={p.key} className={'arc'+(on?' is-on':'')}>
          <path d={d} className="arc-line"/>
          <path d={d} className="arc-hit" onPointerEnter={()=>setHover(p.a)} onPointerLeave={()=>setHover(null)} onClick={()=>onPick(p.list[0])}/>
          <circle r="3.2" className="arc-dot"><animateMotion dur={`${5+len/90}s`} repeatCount="indefinite" path={d}/></circle>
        </g>;
      })}
      {hubs.map(c=>{const [x,y]=proj.at(c),on=focus===c;return <g key={c} className={'hub'+(on?' is-on':'')} transform={`translate(${x},${y})`}
        onPointerEnter={()=>setHover(c)} onPointerLeave={()=>setHover(null)} tabIndex={0} onFocus={()=>setHover(c)} onBlur={()=>setHover(null)}>
        <circle r="16" className="hub-pulse"/><circle r="5" className="hub-dot"/>
        <text x="12" y="-10" className="hub-code">{c}</text><text x="12" y="6" className="hub-city">{cityOf(c)}</text></g>;})}
    </svg>
    <ul className="radar-list">{pairs.map(p=>{const r=p.list[0],min=Math.min(...p.list.map(x=>x.min_price)),n=p.list.reduce((s,x)=>s+x.dates.length,0);
      return <li key={p.key}><button type="button" className={focus===p.a||focus===p.b?'is-on':''} onPointerEnter={()=>setHover(p.a)} onPointerLeave={()=>setHover(null)} onClick={()=>onPick(r)}>
        <b>{p.a} <i>⇄</i> {p.b}</b><span>{cityOf(p.a)} - {cityOf(p.b)}</span><em>{t.from} {min.toLocaleString(lang==='ru'?'ru-RU':'en-US')} ₸ · {n} {t.days}</em></button></li>;})}</ul>
  </div>;
}

// ---- split-flap text ----
const SET = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:-→';
function Flap({value,delay=0}:{value:string;delay?:number}) {
  const [shown,setShown] = useState(()=>value.toUpperCase().replace(/./g,' '));
  const calm = useRef(matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(()=>{
    const target = value.toUpperCase();
    if(calm.current){setShown(target);return;}
    let frame = 0; const start = performance.now()+delay;
    const id = setInterval(()=>{
      const t = performance.now()-start; if(t<0) return;
      const step = Math.floor(t/45);
      setShown([...target].map((ch,i)=>{const settle=6+i*2;if(step>=settle) return ch;const ti=SET.indexOf(ch);return ti<0?ch:SET[(ti+step*7+i*5)%SET.length];}).join(''));
      if(step>=6+target.length*2){clearInterval(id);setShown(target);}
      frame++;
    },45);
    return ()=>clearInterval(id);
  },[value,delay]);
  return <span className="flap" aria-label={value}>{[...shown].map((ch,i)=><i key={i} aria-hidden="true">{ch}</i>)}</span>;
}
export function DeparturesBoard({lang,flights,onSelect}:{lang:Language;flights:Flight[];onSelect:(f:Flight)=>void}) {
  const t = words[lang];
  const rows = flights.slice(0,8);
  if(!rows.length) return <p className="cr-empty">{t.noData}</p>;
  return <div className="board" role="table" aria-label={t.boardTitle}>
    <div className="board-head" role="row"><span>{t.time}</span><span>{t.flight}</span><span>{t.route}</span><span>{t.aircraft}</span><span>{t.seats}</span><span>{t.price}</span></div>
    {rows.map((f,i)=><button type="button" key={f.flight_id} className="board-row" role="row" onClick={()=>onSelect(f)}>
      <Flap value={f.departure_time.slice(11,16)} delay={i*120}/>
      <Flap value={f.flight_no} delay={i*120+60}/>
      <span className="board-route"><Flap value={f.departure_code} delay={i*120}/><b>→</b><Flap value={f.arrival_code} delay={i*120+90}/></span>
      <span className="board-craft">{f.model}</span>
      <span className={'board-seats'+(f.remaining<30?' is-low':'')}>{f.remaining}</span>
      <span className="board-price">{f.price.toLocaleString(lang==='ru'?'ru-RU':'en-US')} ₸</span>
    </button>)}
  </div>;
}

// ---- Under the hood drawer: real SQL, row counts and timings returned by the API ----
const KEYWORDS = /\b(SELECT|FROM|JOIN|ON|WHERE|AND|OR|AS|GROUP BY|ORDER BY|FETCH FIRST|ROWS ONLY|COUNT|MIN|GREATEST|DISTINCT|TO_CHAR|TO_DATE|TRUNC|CAST|IS NULL|NULL)\b/g;
function Sql({code}:{code:string}) {
  const parts = code.split(KEYWORDS);
  return <pre className="sql"><code>{parts.map((p,i)=>i%2?<b key={i}>{p}</b>:p)}</code></pre>;
}
export function UnderTheHood({lang,sources,open,onToggle}:{lang:Language;sources:{id:string;label:string;meta:QueryMeta|null}[];open:boolean;onToggle:(v:boolean)=>void}) {
  const t = words[lang], [tab,setTab] = useState(sources[0]?.id), [copied,setCopied] = useState(false);
  const current = sources.find(s=>s.id===tab)??sources[0];
  const latest = sources.find(s=>s.meta)?.meta;
  useEffect(()=>{if(!open) return;const k=(e:KeyboardEvent)=>{if(e.key==='Escape')onToggle(false);};addEventListener('keydown',k);return()=>removeEventListener('keydown',k);},[open,onToggle]);
  return <>
    <button type="button" className="hood-fab" onClick={()=>onToggle(!open)} aria-expanded={open} aria-controls="hood-panel">
      <span className={'hood-led'+(latest?' is-up':'')} aria-hidden="true"/><span>{t.hood}</span><code>{latest?`${latest.ms} ms`:t.offline}</code>
    </button>
    <aside id="hood-panel" className={'hood'+(open?' is-open':'')} aria-hidden={!open} aria-label={t.hoodTitle}>
      <header><div><p className="eyebrow">{t.source}</p><h2>{t.hoodTitle}</h2></div><button type="button" onClick={()=>onToggle(false)} aria-label={t.close}>✕</button></header>
      <div className="hood-tabs" role="tablist">{sources.map(s=><button type="button" role="tab" aria-selected={s.id===current?.id} key={s.id} onClick={()=>setTab(s.id)}>{s.label}</button>)}</div>
      {current?.meta?<div className="hood-body">
        <dl className="hood-stats"><div><dt>ms</dt><dd>{current.meta.ms}</dd></div><div><dt>SQL</dt><dd>{current.meta.queries.length}</dd></div><div><dt>{t.rows}</dt><dd>{current.meta.queries.reduce((n,q)=>n+q.rows,0)}</dd></div></dl>
        <p className="hood-label">{t.tables}</p><p className="hood-tables">{current.meta.tables.map(x=><code key={x}>{x}</code>)}</p>
        {current.meta.queries.map((q,i)=><div key={i}>{q.ms!=null&&<p className="hood-label">#{i+1} · {q.ms} ms</p>}<Sql code={q.sql}/>
          {q.binds&&<p className="hood-binds"><span>{t.binds}</span>{Object.entries(q.binds).map(([k,v])=><code key={k}>:{k} = {v===null?'NULL':String(v)}</code>)}</p>}</div>)}
        <button type="button" className="hood-copy" onClick={()=>{navigator.clipboard?.writeText(current.meta!.queries.map(q=>q.sql).join(';\n\n')+';');setCopied(true);setTimeout(()=>setCopied(false),1500);}}>{copied?t.copied:t.copy}</button>
      </div>:<p className="cr-empty">{t.noData}</p>}
    </aside>
  </>;
}

// ---- ER diagram (static: columns this site uses) ----
type Tbl = {name:string;x:number;y:number;cols:[string,string?][]};
const TABLES:Tbl[] = [
  {name:'A9_AIRPORTS',x:20,y:30,cols:[['airport_id','PK'],['iata_code'],['city'],['airport_name'],['country']]},
  {name:'A9_AIRCRAFT',x:20,y:260,cols:[['aircraft_id','PK'],['model'],['capacity']]},
  {name:'A9_FLIGHTS',x:340,y:80,cols:[['flight_id','PK'],['flight_no'],['departure_airport_id','FK'],['arrival_airport_id','FK'],['aircraft_id','FK'],['departure_time'],['arrival_time'],['status']]},
  {name:'AL_WEB_FARES',x:340,y:330,cols:[['flight_id','FK'],['fare_class'],['price'],['currency'],['region_id']]},
  {name:'A9_TICKETS',x:660,y:60,cols:[['ticket_id','PK'],['ticket_no'],['flight_id','FK'],['passenger_id','FK'],['fare_class'],['price'],['status'],['seat_no','UQ']]},
  {name:'A9_PASSENGERS',x:660,y:330,cols:[['passenger_id','PK'],['full_name'],['email'],['birth_date']]},
];
const RH = 22, HEAD = 30, TW = 230;
const edges:[string,string,string][] = [['A9_FLIGHTS','A9_AIRPORTS','airport_id x2'],['A9_FLIGHTS','A9_AIRCRAFT','aircraft_id'],['AL_WEB_FARES','A9_FLIGHTS','flight_id'],['A9_TICKETS','A9_FLIGHTS','flight_id'],['A9_TICKETS','A9_PASSENGERS','passenger_id']];
export function ErDiagram({lang}:{lang:Language}) {
  const t = words[lang], [hl,setHl] = useState<string|null>(null);
  const by = Object.fromEntries(TABLES.map(x=>[x.name,x]));
  const mid = (n:string,side:'l'|'r') => {const x=by[n];const h=HEAD+x.cols.length*RH;return [x.x+(side==='r'?TW:0),x.y+h/2] as [number,number];};
  return <div className="er">
    <svg viewBox="0 0 930 520" role="img" aria-label={t.erTitle}>
      {edges.map(([a,b,label])=>{const A=by[a],B=by[b];const aRight=A.x<B.x;const [x1,y1]=mid(a,aRight?'r':'l'),[x2,y2]=mid(b,aRight?'l':'r');const mx=(x1+x2)/2;
        const on=hl===a||hl===b;
        return <g key={a+b} className={'er-edge'+(on?' is-on':'')}><path d={`M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`}/><text x={mx} y={(y1+y2)/2-6} textAnchor="middle">{label}</text></g>;})}
      {TABLES.map(x=>{const h=HEAD+x.cols.length*RH,on=hl===x.name;return <g key={x.name} className={'er-table'+(on?' is-on':'')} transform={`translate(${x.x},${x.y})`} onPointerEnter={()=>setHl(x.name)} onPointerLeave={()=>setHl(null)}>
        <rect width={TW} height={h} rx="12"/><rect width={TW} height={HEAD} rx="12" className="er-head"/><text x="14" y="20" className="er-name">{x.name}</text>
        {x.cols.map(([c,k],i)=><g key={c} transform={`translate(0,${HEAD+i*RH})`}><text x="14" y="16" className="er-col">{c}</text>{k&&<text x={TW-14} y="16" textAnchor="end" className={'er-key er-'+k}>{k}</text>}</g>)}
      </g>;})}
    </svg>
  </div>;
}

// ---- Booking transaction view: replays the statements the booking ran, in order ----
export type TraceStep = {sql:string; ms:number; rows:number|null; binds:Record<string,unknown>};
const STEP_TEXT:{re:RegExp; kind:string; en:string; ru:string}[] = [
  {re:/^COMMIT/i,kind:'COMMIT',en:'Commit: every change becomes permanent at once',ru:'Commit: все изменения фиксируются одновременно'},
  {re:/FOR UPDATE/i,kind:'LOCK',en:'Lock the flight row so nobody books it at the same moment',ru:'Блокируем строку рейса, чтобы никто не бронировал одновременно'},
  {re:/AL_WEB_PASSENGER_SEQ/i,kind:'SEQUENCE',en:'Next passenger id from a sequence',ru:'Следующий id пассажира из sequence'},
  {re:/AL_WEB_TICKET_SEQ/i,kind:'SEQUENCE',en:'Next ticket id from a sequence',ru:'Следующий id билета из sequence'},
  {re:/^INSERT INTO BARRY\.A9_PASSENGERS/i,kind:'INSERT',en:'Create the passenger record',ru:'Создаём пассажира'},
  {re:/^INSERT INTO BARRY\.A9_TICKETS/i,kind:'INSERT',en:'Issue the ticket; the unique index AL_WEB_ACTIVE_SEAT_UQ rejects a seat that is already taken',ru:'Выписываем билет; уникальный индекс AL_WEB_ACTIVE_SEAT_UQ отклонит занятое место'},
  {re:/^INSERT INTO BARRY\.AL_WEB_TOUR_BOOKINGS/i,kind:'INSERT',en:'Attach the hotel package',ru:'Добавляем отель к билету'},
  {re:/^INSERT INTO BARRY\.AL_WEB_REQUESTS/i,kind:'INSERT',en:'Store the idempotency key so a retry cannot book twice',ru:'Сохраняем ключ запроса: повтор не создаст вторую бронь'},
  {re:/FROM BARRY\.AL_WEB_REQUESTS/i,kind:'SELECT',en:'Check whether this request was already processed',ru:'Проверяем, не обработан ли запрос раньше'},
  {re:/A9_TICKETS WHERE flight_id/i,kind:'SELECT',en:'Read the seats already taken on this flight',ru:'Читаем занятые места рейса'},
  {re:/A9_AIRCRAFT/i,kind:'SELECT',en:'Read aircraft model and capacity',ru:'Читаем модель и вместимость самолёта'},
  {re:/AL_WEB_FARES/i,kind:'SELECT',en:'Read the fare for this flight and class',ru:'Читаем тариф рейса и класса'},
  {re:/AL_WEB_TOURS/i,kind:'SELECT',en:'Validate the hotel package',ru:'Проверяем пакет с отелем'},
  {re:/A9_PASSENGERS/i,kind:'SELECT',en:'Look up the passenger by e-mail',ru:'Ищем пассажира по e-mail'},
];
export const describeStep = (sql:string,lang:Language) => {const m=STEP_TEXT.find(x=>x.re.test(sql));return {kind:m?.kind??'SQL',text:m?m[lang]:sql.slice(0,70)};};
export function traceToMeta(trace:TraceStep[]):QueryMeta {
  const tables=[...new Set(trace.flatMap(s=>s.sql.match(/(?:A9|AL_WEB)_[A-Z_]+/g)??[]).filter(x=>!x.endsWith('_SEQ')))];
  return {ms:Math.round(trace.reduce((n,s)=>n+s.ms,0)*10)/10,tables,queries:trace.map(s=>({sql:s.sql,rows:s.rows??0,ms:s.ms,binds:s.binds}))};
}
const txt:Record<Language,Copy> = {
  en:{title:'Transaction view',lead:'Every statement Oracle ran for this booking, in order.',steps:'statements',atomic:'all or nothing',replay:'Replay',rollback:'If any step failed, Oracle would ROLLBACK and nothing above would be saved.',more:'show SQL',less:'hide SQL',total:'total'},
  ru:{title:'Транзакция',lead:'Все запросы Oracle для этой брони по порядку.',steps:'запросов',atomic:'всё или ничего',replay:'Повторить',rollback:'Если любой шаг упадёт, Oracle выполнит ROLLBACK и ничего из этого не сохранится.',more:'показать SQL',less:'скрыть SQL',total:'всего'},
};
export function BookingTrace({lang,trace}:{lang:Language;trace:TraceStep[]}) {
  const t = txt[lang], calm = useRef(matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [shown,setShown] = useState(calm.current?trace.length:0), [open,setOpen] = useState<number|null>(null), [run,setRun] = useState(0);
  useEffect(()=>{
    if(calm.current){setShown(trace.length);return;}
    setShown(0);let n=0;const id=setInterval(()=>{n++;setShown(n);if(n>=trace.length)clearInterval(id);},380);
    return()=>clearInterval(id);
  },[trace,run]);
  const total = Math.round(trace.reduce((n,s)=>n+s.ms,0)*10)/10;
  return <section className="trace" aria-label={t.title}>
    <header><div><p className="eyebrow">{t.title}</p><p className="trace-lead">{t.lead}</p></div><button type="button" onClick={()=>setRun(r=>r+1)}>{t.replay}</button></header>
    <ol>{trace.slice(0,shown).map((s,i)=>{const d=describeStep(s.sql,lang);return <li key={i} className={'trace-step kind-'+d.kind.toLowerCase()}>
      <span className="trace-n">{String(i+1).padStart(2,'0')}</span><span className="trace-kind">{d.kind}</span>
      <div><p>{d.text}</p>{open===i&&<pre className="sql"><code>{s.sql}</code></pre>}
        <button type="button" className="trace-toggle" onClick={()=>setOpen(open===i?null:i)}>{open===i?t.less:t.more}</button></div>
      <span className="trace-ms">{s.ms} ms{s.rows!=null?` · ${s.rows} ${words[lang].rows}`:''}</span></li>;})}</ol>
    <footer><b>{trace.length} {t.steps}</b><span>{total} ms {t.total}</span><span>{t.atomic}</span></footer>
    <p className="trace-note">{t.rollback}</p>
  </section>;
}
