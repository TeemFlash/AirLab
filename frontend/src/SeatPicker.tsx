import {apiFetch} from './api';
import {lazy, Suspense, useEffect, useRef, useState, type KeyboardEvent} from 'react';
import {motion, useReducedMotion} from 'motion/react';
import {ArrowRight, LoaderCircle} from 'lucide-react';
import {errorText, type Language} from './i18n';
import './SeatPicker.css';

export type Seat = {number:string;row:number;letter:string;position:'window'|'aisle'|'middle';zone:'front'|'middle'|'rear';wing:boolean;exit:boolean;near_service:boolean;occupied:boolean};
export type Cabin = {model:string;code:string;capacity:number;columns:string;rows:number;length:number;span:number;wing_rows:number[];exit_rows:number[];reference:string;remaining:number;unassigned:number;seats:Seat[]};
type Props = {flightId:number;lang:Language;selected:string|null;onSelect:(seat:string|null)=>void;exitConsent:boolean;onExitConsent:(value:boolean)=>void;onContinue:()=>void};
const copy = {
 en:{door:'Door',emergency:'Emergency exit',title:'Make yourself comfortable.',eyebrow:'YOUR PLACE ON BOARD',cabin:'Cabin',aircraft:'Aircraft',seat:'Seat',row:'Row',window:'Window side',aisle:'Aisle',middle:'Middle seat',front:'Forward cabin',mid:'Over the centre',rear:'Rear cabin',available:'Available',occupied:'Occupied',selected:'Your seat',exit:'Exit row',pick:'Choose your seat',hint:'Select a seat to see its position and surroundings.',view:'Cabin view',wing:'Beside the wing',wingText:'The wing may be in your line of sight.',service:'Near the service area',serviceText:'People may pass your seat near the galley or lavatory.',windowText:'Beside the cabin wall. Window alignment varies by aircraft.',aisleText:'Direct access to the aisle.',middleText:'Between two other seats.',exitText:'Keep the exit clear.',confirm:'I am at least 16 and able and willing to assist the crew in an evacuation.',continue:'Continue with',auto:'Assign a seat for me',loading:'Loading seat availability…',retry:'Try again',failed:'Unable to load seats.',remaining:'places remaining',noSeats:'No seats are available.',nose:'FRONT',tail:'REAR',galley:'Galley',wc:'WC',legend:'Seat availability',back:'Return to all seats',length:'Length',span:'Wingspan',layout:'Seat layout',detail:'Seat details',metres:'m',exitLegend:'Exit row · 16+'},
 ru:{door:'Выход',emergency:'Аварийный выход',title:'Выберите своё место.',eyebrow:'ВАШЕ МЕСТО НА БОРТУ',cabin:'Салон',aircraft:'Самолёт',seat:'Место',row:'Ряд',window:'У окна',aisle:'У прохода',middle:'В середине',front:'Передняя часть',mid:'Центральная часть',rear:'Задняя часть',available:'Свободно',occupied:'Занято',selected:'Ваше место',exit:'Ряд у выхода',pick:'Выберите кресло',hint:'Нажмите на кресло, чтобы увидеть его расположение и окружение.',view:'Салон',wing:'Рядом с крылом',wingText:'Крыло может попадать в поле зрения.',service:'Рядом со служебной зоной',serviceText:'Рядом с кухней или туалетом могут проходить пассажиры.',windowText:'Рядом с бортом. Расположение иллюминаторов зависит от самолёта.',aisleText:'Прямой выход в проход.',middleText:'Между двумя другими креслами.',exitText:'Проход к выходу должен оставаться свободным.',confirm:'Мне не меньше 16 лет, я могу и готов помогать экипажу при эвакуации.',continue:'Продолжить с местом',auto:'Назначить место автоматически',loading:'Загружаем свободные места…',retry:'Повторить',failed:'Не удалось загрузить места.',remaining:'мест осталось',noSeats:'Свободных мест нет.',nose:'НОС',tail:'ХВОСТ',galley:'Кухня',wc:'WC',legend:'Доступность мест',back:'Ко всем местам',length:'Длина',span:'Размах крыла',layout:'Схема кресел',detail:'Подробности места',metres:'м',exitLegend:'Ряд у выхода · 16+'},
};

const Aircraft3D=lazy(()=>import('./Aircraft3D'));

function CabinPreview({cabin,seat,lang}:{cabin:Cabin;seat:Seat;lang:Language}) {
 const letters=cabin.seats.filter(item=>item.row===seat.row).map(item=>item.letter);
 const four=letters.length===4;
 const positions=four?[19,34.5,67,82]:[12,25.5,39,62.5,75,88.5];
 const position=positions[letters.indexOf(seat.letter)];
 // shortcut: generated cabin views illustrate surroundings; the live map defines actual allocations.
 return <div className="seat-preview" role="img" aria-label={`${copy[lang].view} · ${copy[lang][seat.position]} ${seat.number}`}>
  <div className="cabin-preview-camera" style={{transform:`translateX(${(50-position)*.06}%) scale(1.08)`}}>
  <div className="cabin-preview-photo" style={{backgroundPosition:`50% ${four?'100%':'0%'}`,clipPath:letters.length===3?'inset(0 50% 0 0)':undefined}}/>
  <div className="cabin-preview-labels" aria-hidden="true">{letters.map((letter,i)=><span key={letter} className={`preview-seat-label${letter===seat.letter?' active':''}`} style={{left:`${positions[i]}%`,top:four?'73%':'67%'}}>{seat.row}{letter}</span>)}</div>
  </div>
 </div>;
}

export default function SeatPicker({flightId,lang,selected,onSelect,exitConsent,onExitConsent,onContinue}:Props) {
 const c=copy[lang],reduce=useReducedMotion();
 const [cabin,setCabin]=useState<Cabin|null>(null),[error,setError]=useState(''),[retry,setRetry]=useState(0),[interior,setInterior]=useState(false);
 const [keyboard,setKeyboard]=useState(false);
 const map=useRef<HTMLDivElement>(null),detail=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const controller=new AbortController();setCabin(null);setError('');
  apiFetch(`flights/${flightId}/seats`,{signal:controller.signal}).then(async response=>{const data=await response.json();if(!response.ok)throw new Error(typeof data.detail==='string'?data.detail:'dataError');return data as Cabin;}).then(data=>{setCabin(data);if(selected&&!data.seats.some(s=>s.number===selected&&!s.occupied))onSelect(null);}).catch(error=>{if(error.name!=='AbortError')setError(error.message==='Failed to fetch'?'networkError':error.message);});
  return()=>controller.abort();
 },[flightId,retry]);
 const seat=cabin?.seats.find(s=>s.number===selected);
 function select(next:Seat,isKeyboard:boolean) {setKeyboard(isKeyboard);setInterior(true);onSelect(next.number);onExitConsent(false);if(!isKeyboard&&matchMedia('(max-width:760px)').matches)requestAnimationFrame(()=>detail.current?.scrollIntoView({behavior:reduce?'instant':'smooth',block:'start'}));}
 function move(event:KeyboardEvent<HTMLButtonElement>,current:Seat) {
  if(!cabin||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
  event.preventDefault();const available=cabin.seats.filter(s=>!s.occupied);let target:Seat|undefined;
  if(event.key==='Home'||event.key==='End')target=event.key==='Home'?available[0]:available.at(-1);
  else if(event.key==='ArrowUp'||event.key==='ArrowDown'){const direction=event.key==='ArrowUp'?-1:1;target=available.filter(s=>s.letter===current.letter&&(s.row-current.row)*direction>0).sort((a,b)=>Math.abs(a.row-current.row)-Math.abs(b.row-current.row))[0];}
  else {const index=available.indexOf(current);target=available[index+(event.key==='ArrowLeft'?-1:1)];}
  if(target)map.current?.querySelector<HTMLButtonElement>(`[data-seat="${target.number}"]`)?.focus();
 }
 if(!cabin)return <section className="seat-load" role="status">{error?<><h2 id="seat-title">{errorText(lang,error)}</h2><button className="btn" onClick={()=>setRetry(n=>n+1)}>{c.retry}</button></>:<><LoaderCircle className="spin"/><h2 id="seat-title">{c.loading}</h2></>}</section>;
 const focusSeat=seat&&!seat.occupied?seat:cabin.seats.find(s=>!s.occupied);
 return <section className={`seat-experience${keyboard?' keyboard-selection':''}`} aria-label={c.pick}>
  <div className="seat-heading"><div><p className="eyebrow">{c.eyebrow}</p><h2 id="seat-title">{c.title}</h2></div><div className="seat-view-toggle" role="group" aria-label={c.aircraft}><button type="button" aria-pressed={interior} onClick={event=>{setKeyboard(event.detail===0);setInterior(true);}}>{c.cabin}</button><button type="button" aria-pressed={!interior} onClick={event=>{setKeyboard(event.detail===0);setInterior(false);}}>{c.aircraft}</button></div></div>
  <div className="aircraft-stage"><div className="aircraft-model"><span>{cabin.code}</span><strong>{cabin.model}</strong><small>{cabin.capacity} · {cabin.columns.length/2}+{cabin.columns.length/2}</small></div><Suspense fallback={<div className="aircraft-3d-status" role="status">{c.loading}</div>}><Aircraft3D cabin={cabin} selected={seat} interior={interior} lang={lang} instant={Boolean(reduce)||keyboard} onSelect={next=>select(next,false)}/></Suspense><div className="aircraft-exit-key"><span><i/>{c.door}</span><span><i className="emergency"/>{c.emergency}</span></div><div className="aircraft-specs"><span>{c.length} <b>{cabin.length} {c.metres}</b></span><span>{c.span} <b>{cabin.span} {c.metres}</b></span></div></div>
  <div className="seat-layout">
   <div className="seat-map-panel"><div className="seat-map-heading"><h3>{c.cabin}</h3><span>{cabin.remaining} {c.remaining}</span></div>
    <div className="seat-legend" aria-label={c.legend}><span><i/>{c.available}</span><span><i className="taken"/>{c.occupied}</span><span><i className="chosen"/>{c.selected}</span><span><i className="exit"/>{c.exitLegend}</span></div>
    <div className="cabin-scroll" ref={map} role="group" aria-label={`${cabin.model} ${c.pick}`}>
     <div className="cabin-floor" style={{'--seat-columns':cabin.columns.length/2} as React.CSSProperties}>
      <div className="cabin-nose"><span>{c.nose}</span><strong>{cabin.code}</strong></div>
      <div className="cabin-service"><span>{c.wc}</span><span>{c.galley}</span></div><div className="cabin-doors"><span>← {c.door}</span><span>{c.door} →</span></div>
      <div className="cabin-columns">{cabin.columns.split('').flatMap((letter,i)=>i===cabin.columns.length/2?[<span key="aisle"/>,<span key={letter}>{letter}</span>]:[<span key={letter}>{letter}</span>])}</div>
      {Array.from({length:cabin.rows},(_,i)=>i+1).map(row=><div key={row} className={`cabin-row${cabin.exit_rows.includes(row)?' exit-row':''}${row>=cabin.wing_rows[0]&&row<=cabin.wing_rows[1]?' wing-row':''}`}>
       {cabin.exit_rows.includes(row)&&<div className="cabin-emergency"><span>←</span>{c.emergency}<span>→</span></div>}
       {cabin.columns.split('').flatMap((letter,index)=>{const item=cabin.seats.find(s=>s.row===row&&s.letter===letter);const button=item?<button type="button" key={letter} data-seat={item.number} className={`seat-button${item.occupied?' occupied':''}${item.number===selected?' selected':''}`} aria-label={`${c.seat} ${item.number}, ${c[item.position]}${item.exit?', '+c.exit:''}${item.occupied?', '+c.occupied:''}`} aria-pressed={item.number===selected} disabled={item.occupied||!cabin.remaining} tabIndex={item.number===focusSeat?.number?0:-1} onKeyDown={event=>move(event,item)} onClick={event=>select(item,event.detail===0)}><span>{item.occupied?'×':item.number}</span></button>:<span className="seat-gap" key={letter}/>;return index===cabin.columns.length/2?[<span className="row-number" key="row">{row}</span>,button]:[button];})}
      </div>)}
      <div className="cabin-doors"><span>← {c.door}</span><span>{c.door} →</span></div><div className="cabin-service aft"><span>{c.wc}</span><span>{c.galley}</span><span>{c.wc}</span></div><p className="cabin-tail">{c.tail}</p>
     </div>
    </div>
   </div>
   <div className="seat-detail-panel" ref={detail} aria-label={c.detail}>{seat&&<button type="button" className="seat-back-map" onClick={()=>{map.current?.scrollIntoView({behavior:reduce?'instant':'smooth',block:'start'});map.current?.querySelector<HTMLButtonElement>(`[data-seat="${seat.number}"]`)?.focus({preventScroll:true});}}>{c.back} ↑</button>}
    <motion.div className="seat-detail" initial={reduce||keyboard?false:{opacity:0,transform:'translateY(8px)'}} animate={{opacity:1,transform:'translateY(0px)'}} transition={{duration:.2,ease:[.22,1,.36,1]}}>
     {seat?<><div className="selected-seat-title"><div><span>{c.seat}</span><strong>{seat.number}</strong></div><span className="seat-type-tag">{c[seat.position]}</span></div><CabinPreview cabin={cabin} seat={seat} lang={lang}/><dl className="seat-facts"><div><dt>{c.row}</dt><dd>{seat.row} / {cabin.rows}</dd></div><div><dt>{c.cabin}</dt><dd>{seat.zone==='front'?c.front:seat.zone==='rear'?c.rear:c.mid}</dd></div></dl><ul className="seat-conditions"><li>{c[`${seat.position}Text`]}</li>{seat.wing&&<li><b>{c.wing}.</b> {c.wingText}</li>}{seat.near_service&&<li><b>{c.service}.</b> {c.serviceText}</li>}{seat.exit&&<li><b>{c.exit}.</b> {c.exitText}</li>}</ul>{seat.exit&&<label className="consent exit-consent"><input type="checkbox" checked={exitConsent} onChange={event=>onExitConsent(event.target.checked)}/><span>{c.confirm}</span></label>}</>:<div className="seat-placeholder"><span className="seat-placeholder-number">A · F</span><h3>{c.pick}</h3><p>{c.hint}</p><div className="seat-placeholder-photo" aria-hidden="true"/></div>}
    </motion.div>
    <div className="seat-proceed">{!cabin.remaining?<p role="status">{c.noSeats}</p>:<><button type="button" className="btn full" disabled={!seat||seat.occupied||(seat.exit&&!exitConsent)} onClick={onContinue}>{seat?`${c.continue} ${seat.number}`:c.pick}<ArrowRight size={18}/></button><button type="button" className="seat-auto" onClick={()=>{onSelect(null);onExitConsent(false);onContinue();}}>{c.auto}</button></>}</div>
   </div>
  </div>

 </section>;
}
