import {useEffect, useRef} from 'react';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {asset} from './base';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

// Hero 3D aircraft: loads the Blender B737-800 (Z-up GLB), reacts to pointer and page scroll.
// Calls onFail when WebGL or the model is unavailable so the caller can show the raster fallback.
export default function HeroPlane({onReady,onFail}:{onReady:()=>void;onFail:()=>void}) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const el = host.current!;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let renderer:THREE.WebGLRenderer;
    try {renderer = new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});}
    catch {onFail();return;}
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = .85;
    el.append(renderer.domElement);
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(15,1,1,600);
    const pmrem = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment();
    const env = pmrem.fromScene(room,.04);
    scene.environment = env.texture; scene.environmentIntensity = .55;
    room.dispose(); pmrem.dispose();
    const key = new THREE.DirectionalLight(0xffffff,3.6); key.position.set(-30,40,35); scene.add(key);
    const rim = new THREE.DirectionalLight(0xff4d1a,4); rim.position.set(30,-4,-30); scene.add(rim);
    const pivot = new THREE.Group(); scene.add(pivot);
    let stopped = false, frame = 0;
    const pointer = {x:0,y:0}, eased = {x:0,y:0};
    // Scroll story: the plane parks at a pose per chapter and is damped toward the pose of the current one.
    // Pose = [x, y (fractions of the half viewport), scale, rotX, rotY, rotZ]. Portrait screens use their own set.
    type Pose = [number,number,number,number,number,number,number];
    const wide:Record<string,Pose> = {
      top:     [ .52,-.12, 1.0, .10, -.62, -.03, 1],
      routes:  [ .62, .55, .45, .05, -1.45, 0, .22],
      board:   [-.80, .35, .40, .25, -.95, -.10, .18],
      flights: [ .80,-.50, .34, .90, -2.30, .25, .14],
      pricing: [-.82, .40, .38, .20, -.95, -.10, .16],
      faq:     [ .82, .40, .40, .15,  .55,  .08, .16],
      end:     [ .00, .10, .85, .10, -1.57, 0, .55],
    };
    const tall:Record<string,Pose> = {
      top:     [ .10, .30, .95, .12, -.55, -.04, .9],
      routes:  [ .00, .70, .45, .05, -1.45, 0, .2],
      board:   [-.55, .60, .40, .20, -.95, -.10, .16],
      flights: [ .55,-.70, .38, .90, -2.30, .25, .12],
      pricing: [-.55, .55, .40, .20, -.95, -.10, .14],
      faq:     [ .55, .60, .42, .15,  .55,  .08, .14],
      end:     [ .00, .10, .90, .10, -1.57, 0, .5],
    };
    const chapters:[string,string][] = [['top','#top'],['routes','#routes'],['board','#board'],['flights','#flights'],['pricing','.pricing-section'],['faq','.faq-section'],['end','footer']];
    let tops:{key:string;y:number}[] = [], lastMeasure = -1e9;
    const measure = () => {
      tops = chapters.flatMap(([key,sel])=>{const n=document.querySelector(sel);return n?[{key,y:n.getBoundingClientRect().top+scrollY}]:[];}).sort((a,b)=>a.y-b.y);
      lastMeasure = performance.now();
    };
    const cur:Pose = [...wide.top];
    const canvasEl = renderer.domElement;
    let halfW = 25, halfH = 15.5, fit = 1;
    const resize = () => {
      const {width,height} = el.getBoundingClientRect(); if(!width||!height) return;
      camera.aspect = width/height; camera.position.set(0,0,width<height?190:110); camera.lookAt(0,0,0);
      camera.updateProjectionMatrix(); renderer.setSize(width,height,false);
      halfH = camera.position.z*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)); halfW = halfH*camera.aspect;
      fit = width<height?.62:1; measure(); draw();
    };
    const ro = new ResizeObserver(resize); ro.observe(el);
    const move = (e:PointerEvent) => {pointer.x=e.clientX/innerWidth*2-1; pointer.y=e.clientY/innerHeight*2-1;};
    if(!calm) addEventListener('pointermove',move,{passive:true});
    const smooth = (u:number) => u*u*(3-2*u);
    function target():Pose {
      const set = camera.aspect<1?tall:wide;
      if(!tops.length) return set.top;
      const ref = scrollY+innerHeight*.55;
      if(ref<=tops[0].y) return set[tops[0].key];
      for(let i=0;i<tops.length-1;i++){
        if(ref<tops[i+1].y){
          const u = smooth((ref-tops[i].y)/Math.max(tops[i+1].y-tops[i].y,1)), a = set[tops[i].key], b = set[tops[i+1].key];
          return a.map((v,k)=>v+(b[k]-v)*u) as Pose;
        }
      }
      return set[tops[tops.length-1].key];
    }
    function draw() {
      if(performance.now()-lastMeasure>800) measure();
      const to = calm ? set0() : target(), k = calm ? 1 : .07;
      for(let i=0;i<7;i++) cur[i] += (to[i]-cur[i])*k;
      eased.x += (pointer.x-eased.x)*.06; eased.y += (pointer.y-eased.y)*.06;
      const t = calm ? 0 : performance.now()/1000;
      pivot.scale.setScalar(cur[2]*fit);
      pivot.position.set(cur[0]*halfW, cur[1]*halfH+Math.sin(t*.6)*.25, 0);
      pivot.rotation.set(cur[3]+eased.y*.06, cur[4]+eased.x*.2+Math.sin(t*.4)*.04, cur[5]+Math.sin(t*.5)*.02);
      canvasEl.style.opacity = String(Math.max(0,Math.min(1,cur[6])));
      renderer.render(scene,camera);
    }
    const set0 = ():Pose => (camera.aspect<1?tall:wide).top;
    function tick() {frame=0; if(stopped) return; if(!document.hidden) draw(); frame=requestAnimationFrame(tick);}
    const lost = (e:Event) => {e.preventDefault(); onFail();};
    renderer.domElement.addEventListener('webglcontextlost',lost);
    const abort = new AbortController();
    fetch(asset('models/hero-b737.glb'),{signal:abort.signal}).then(r=>{if(!r.ok) throw new Error('model'); return r.arrayBuffer();})
      .then(data=>new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data,asset('models/'))).then(gltf=>{
        if(stopped) return;
        const model = gltf.scene;
        model.rotation.x = -Math.PI/2; // Blender export keeps Z-up
        const holder = new THREE.Group(); holder.add(model);
        const box = new THREE.Box3().setFromObject(holder), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
        model.position.sub(mid);
        holder.scale.setScalar(34/Math.max(size.x,size.z));
        pivot.add(holder); onReady(); resize();
        if(!calm) frame=requestAnimationFrame(tick);
      }).catch(e=>{if(!stopped&&e.name!=='AbortError') onFail();});
    return ()=>{
      stopped = true; abort.abort(); cancelAnimationFrame(frame); ro.disconnect();
      removeEventListener('pointermove',move); renderer.domElement.removeEventListener('webglcontextlost',lost);
      scene.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose(); for(const m of Array.isArray(o.material)?o.material:[o.material]){for(const v of Object.values(m)) if(v instanceof THREE.Texture) v.dispose(); m.dispose();}}});
      env.dispose(); renderer.dispose(); renderer.domElement.remove();
    };
  },[onReady,onFail]);
  return <div className="hero-plane-3d" ref={host} aria-hidden="true"/>;
}
