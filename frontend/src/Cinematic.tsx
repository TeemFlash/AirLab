import {useEffect, useRef, useState, type ReactNode} from 'react';

// Intro screen: counter runs to 100 and the curtain lifts once the hero is ready (or after a 3.5 s cap).
export function Preloader({ready,label}:{ready:boolean;label:string}) {
  const [n,setN] = useState(0), [gone,setGone] = useState(false), [lift,setLift] = useState(false);
  const t0 = useRef(performance.now());
  useEffect(()=>{
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){setGone(true);return;}
    const cap = setTimeout(()=>setLift(true),3500); return ()=>clearTimeout(cap);
  },[]);
  useEffect(()=>{if(ready) setLift(true);},[ready]);
  // Progress follows the clock, so a busy main thread cannot stall it.
  useEffect(()=>{
    if(gone) return;
    const id = setInterval(()=>{const e=performance.now()-t0.current;setN(lift?100:Math.min(92,Math.round(e/38)));},40);
    return ()=>clearInterval(id);
  },[lift,gone]);
  useEffect(()=>{if(!lift) return;const t=setTimeout(()=>setGone(true),900);return()=>clearTimeout(t);},[lift]);
  if(gone) return null;
  return <div className={'preloader'+(lift?' is-lifting':'')} role="status" aria-label={label}>
    <span className="preloader-name">TEMIRLAN<i>AIRLINES</i></span>
    <span className="preloader-count" aria-hidden="true">{String(n).padStart(3,'0')}</span>
    <span className="preloader-bar" aria-hidden="true"><i style={{transform:`scaleX(${n/100})`}}/></span>
  </div>;
}

// Dot + ring cursor for fine pointers only; grows over links, buttons and fields.
export function Cursor() {
  const dot = useRef<HTMLDivElement>(null), ring = useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!matchMedia('(hover: hover) and (pointer: fine)').matches||matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.documentElement.classList.add('has-cursor');
    let x=-100,y=-100,rx=-100,ry=-100,frame=0;
    const move=(e:PointerEvent)=>{x=e.clientX;y=e.clientY;ring.current?.classList.toggle('is-hot',!!(e.target as Element).closest?.('a,button,input,select,summary,[role=option]'));};
    const loop=()=>{rx+=(x-rx)*.18;ry+=(y-ry)*.18;
      if(dot.current) dot.current.style.transform=`translate3d(${x}px,${y}px,0)`;
      if(ring.current) ring.current.style.transform=`translate3d(${rx}px,${ry}px,0)`;
      frame=requestAnimationFrame(loop);};
    addEventListener('pointermove',move,{passive:true}); frame=requestAnimationFrame(loop);
    return ()=>{cancelAnimationFrame(frame);removeEventListener('pointermove',move);document.documentElement.classList.remove('has-cursor');};
  },[]);
  return <><div ref={ring} className="cursor-ring" aria-hidden="true"/><div ref={dot} className="cursor-dot" aria-hidden="true"/></>;
}

// Endless route ticker. Duplicated list keeps the CSS loop seamless; hidden from screen readers.
export function Marquee({items}:{items:string[]}) {
  if(!items.length) return null;
  const row=(k:string)=><div className="marquee-row" key={k}>{items.map((s,i)=><span key={i}>{s}<b>✦</b></span>)}</div>;
  return <div className="marquee" aria-hidden="true"><div className="marquee-track">{row('a')}{row('b')}</div></div>;
}

// Splits a headline into per-letter spans for a staggered rise-in.
export function SplitText({text}:{text:string}) {
  return <span className="split" aria-label={text}>{[...text].map((c,i)=><span aria-hidden="true" key={i} style={{'--i':i} as React.CSSProperties}>{c===' '?' ':c}</span>)}</span>;
}

// Buttons drift toward the pointer.
export function Magnetic({children}:{children:ReactNode}) {
  const ref = useRef<HTMLSpanElement>(null);
  const fine = typeof matchMedia!=='undefined'&&matchMedia('(hover: hover) and (pointer: fine)').matches;
  if(!fine) return <>{children}</>;
  return <span ref={ref} className="magnetic"
    onPointerMove={e=>{const r=ref.current!.getBoundingClientRect();ref.current!.style.transform=`translate(${(e.clientX-r.left-r.width/2)*.22}px,${(e.clientY-r.top-r.height/2)*.3}px)`;}}
    onPointerLeave={()=>{ref.current!.style.transform='';}}>{children}</span>;
}
