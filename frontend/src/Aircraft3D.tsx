import {useEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {asset} from './base';
import {addLivery} from './aircraftLivery';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import type {Cabin, Seat} from './SeatPicker';
import type {Language} from './i18n';
import {addAirport,addCabinDetails} from './aircraftDetails';
import {calibrateAircraft,addCalibratedLandingGear} from './aircraftCalibration';
import {addAircraftAttachments} from './aircraftAttachments';

type Props={cabin:Cabin;selected:Seat|undefined;interior:boolean;lang:Language;instant:boolean;onSelect:(seat:Seat)=>void};
const words={en:{airport:'Airport',loading:'Loading 3D aircraft…',failed:'3D is unavailable. You can still choose a seat below.',retry:'Retry 3D',hint:'Drag to rotate · pinch to zoom',reset:'Reset view',left:'Rotate left',right:'Rotate right',in:'Zoom in',out:'Zoom out'},ru:{airport:'Аэропорт',loading:'Загружаем 3D-самолёт…',failed:'3D недоступно. Вы можете выбрать место на схеме ниже.',retry:'Повторить 3D',hint:'Потяните для вращения · сведите пальцы для масштаба',reset:'Исходный вид',left:'Повернуть влево',right:'Повернуть вправо',in:'Приблизить',out:'Отдалить'}};
function dispose(root:THREE.Object3D){
 const resources=new Set<THREE.BufferGeometry|THREE.Material|THREE.Texture>();
 root.traverse(o=>{if(o instanceof THREE.Mesh){resources.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){resources.add(m);for(const v of Object.values(m))if(v instanceof THREE.Texture)resources.add(v);}}});
 resources.forEach(r=>{if(r instanceof THREE.Texture&&typeof ImageBitmap!=='undefined'&&r.source.data instanceof ImageBitmap)r.source.data.close();r.dispose();});
}
export default function Aircraft3D(props:Props){
 const {cabin,lang}=props,c=words[lang],host=useRef<HTMLDivElement>(null),marker=useRef<HTMLDivElement>(null),current=useRef(props);current.current=props;
 const commands=useRef<{update:()=>void;control:(action:string)=>void}|null>(null);
 const [state,setState]=useState<'loading'|'ready'|'error'>('loading'),[retry,setRetry]=useState(0);
 useEffect(()=>{
  const element=host.current!;let stopped=false,frame=0,renderer:THREE.WebGLRenderer;
  setState('loading');
  try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});}catch{setState('error');return;}
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.3;renderer.localClippingEnabled=true;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const canvas=renderer.domElement;canvas.setAttribute('aria-label',cabin.model+' 3D');canvas.setAttribute('role','img');element.append(canvas);
  const scene=new THREE.Scene();const room=new RoomEnvironment(),pmrem=new THREE.PMREMGenerator(renderer),environment=pmrem.fromScene(room,.04);scene.environment=environment.texture;scene.environmentIntensity=.45;room.dispose();pmrem.dispose();scene.background=new THREE.Color('#0d1626');scene.fog=new THREE.Fog('#0d1626',180,380);
  const camera=new THREE.PerspectiveCamera(36,1,.1,500),controls=new OrbitControls(camera,canvas);
  controls.enablePan=false;controls.enableZoom=false;controls.minDistance=5;controls.maxDistance=220;controls.maxPolarAngle=Math.PI*.49;
  controls.touches.TWO=THREE.TOUCH.DOLLY_ROTATE;
  // Keep wheel scrolling in the booking dialog; zoom uses buttons or a two-finger pinch.
  const pinch=(e:TouchEvent)=>{if(e.touches.length===2)controls.enableZoom=true;};
  const endPinch=()=>{controls.enableZoom=false;};canvas.addEventListener('touchstart',pinch,{passive:true});canvas.addEventListener('touchend',endPinch);
  scene.add(new THREE.HemisphereLight(0xe6f4ff,0x8a8580,3));const sun=new THREE.DirectionalLight(0xfff2df,3);sun.position.set(-30,60,-20);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-32,right:32,top:32,bottom:-32,near:1,far:140});sun.shadow.bias=-.0003;scene.add(sun);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(600,600),new THREE.MeshStandardMaterial({color:0x2b3647,roughness:1}));ground.receiveShadow=true;ground.rotation.x=-Math.PI/2;ground.position.y=0;scene.add(ground);
  function box(w:number,h:number,d:number,x:number,y:number,z:number,material:THREE.Material,parent:THREE.Object3D=scene){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.position.set(x,y,z);parent.add(m);return m;}
  addAirport(scene,cabin);
  const aircraft=new THREE.Group(),seats=new THREE.Group();scene.add(aircraft,seats);
  let floorY=3.75;const start=-cabin.length*.30,pitch=cabin.length*.62/(cabin.rows-1),width=cabin.columns.length===4?2.65:3.5;
  box(width,.12,cabin.rows*pitch,0,floorY-.08,start+(cabin.rows-1)*pitch/2,new THREE.MeshStandardMaterial({color:0x858a8c,roughness:1}),seats);
  const seatGeometry=new RoundedBoxGeometry(.43,.14,.45,2,.055),backGeometry=new RoundedBoxGeometry(.43,.69,.12,2,.055),headGeometry=new RoundedBoxGeometry(.29,.18,.14,2,.045);
  const fabric=new THREE.MeshStandardMaterial({color:0x263d4d,roughness:.9}),selectedMaterial=new THREE.MeshStandardMaterial({color:0xb35b3c,roughness:.65}),occupiedMaterial=new THREE.MeshStandardMaterial({color:0x999f9e,roughness:1}),metal=new THREE.MeshStandardMaterial({color:0x78848b,metalness:.65,roughness:.35});
  const seatMeshes=new Map<string,THREE.Group>();const pickable:THREE.Mesh[]=[];
  for(const seat of cabin.seats){
   const index=cabin.columns.indexOf(seat.letter),half=cabin.columns.length/2,x=(index-half+(index<half?.05:.95))*.48,z=start+(seat.row-1)*pitch;
   const group=new THREE.Group();group.position.set(x,floorY,z);group.userData.seat=seat;seats.add(group);seatMeshes.set(seat.number,group);
   for(const [geometry,y,dz] of [[seatGeometry,.47,0],[backGeometry,.84,.18],[headGeometry,1.17,.15]] as const){const mesh=new THREE.Mesh(geometry,seat.occupied?occupiedMaterial:fabric);mesh.position.set(0,y,dz);mesh.userData.seat=seat;group.add(mesh);pickable.push(mesh);}
   for(const side of [-1,1]){box(.035,.04,.43,side*.24,.66,0,metal,group);box(.035,.4,.035,side*.16,.23,.1,metal,group);}
  }
  const {details,sideDetails}=addCabinDetails(seats,cabin,floorY,start,pitch,width);
  const point=new THREE.Vector3();let model:THREE.Group|undefined,livery:THREE.Group|undefined,attachments:{exits:THREE.Group;bridge:THREE.Group}|undefined;
  let transition:{from:THREE.Vector3;to:THREE.Vector3;targetFrom:THREE.Vector3;targetTo:THREE.Vector3;start:number}|null=null;
  function draw(){
   if(stopped)return;
   const nearSide=camera.position.x>=0?1:-1;
   for(const detail of sideDetails){const near=detail.userData.side===nearSide;detail.visible=!near||(detail.name==='overhead-bin'&&Boolean(current.current.selected)&&Math.abs(detail.userData.row-current.current.selected!.row)>5);}
   renderer.render(scene,camera);
   const selected=current.current.selected,anchor=selected&&seatMeshes.get(selected.number);
   if(marker.current){marker.current.hidden=!anchor||!current.current.interior;if(anchor&&current.current.interior){anchor.getWorldPosition(point);point.y+=1.23;point.project(camera);marker.current.hidden=point.z>1||Math.abs(point.x)>1||Math.abs(point.y)>1;marker.current.style.left=`${(point.x+1)*50}%`;marker.current.style.top=`${(1-point.y)*50}%`;}}
  }
  function tick(now:number){frame=0;if(stopped)return;if(transition){const t=Math.min((now-transition.start)/650,1),e=1-Math.pow(1-t,3);camera.position.lerpVectors(transition.from,transition.to,e);controls.target.lerpVectors(transition.targetFrom,transition.targetTo,e);controls.update();if(t===1)transition=null;else frame=requestAnimationFrame(tick);}draw();}
  function move(to:THREE.Vector3,target:THREE.Vector3){cancelAnimationFrame(frame);frame=0;if(current.current.instant||matchMedia('(prefers-reduced-motion: reduce)').matches){transition=null;camera.position.copy(to);controls.target.copy(target);controls.update();draw();}else{transition={from:camera.position.clone(),to,targetFrom:controls.target.clone(),targetTo:target,start:performance.now()};frame=requestAnimationFrame(tick);}}
  function update(){
   const {interior,selected}=current.current;seats.visible=interior;if(livery)livery.visible=!interior;if(attachments){attachments.exits.visible=!interior;attachments.bridge.visible=!interior;}
   if(model)model.traverse(o=>{if(o instanceof THREE.Mesh)for(const material of Array.isArray(o.material)?o.material:[o.material]){material.clippingPlanes=interior?[new THREE.Plane(new THREE.Vector3(0,-1,0),floorY+.25),new THREE.Plane(new THREE.Vector3(0,0,1),-(start+cabin.rows*pitch)),new THREE.Plane(new THREE.Vector3(0,0,-1),start-.6)]:[];material.clipIntersection=true;material.needsUpdate=true;}});
   for(const [number,group] of seatMeshes)for(const m of group.children.slice(0,3) as THREE.Mesh[])m.material=number===selected?.number?selectedMaterial:group.userData.seat.occupied?occupiedMaterial:fabric;
   const anchor=selected&&seatMeshes.get(selected.number),target=interior&&anchor?anchor.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,.6,0)):new THREE.Vector3(0,floorY,0);
   const distance=cabin.length*(camera.aspect<1.2?1.65:1.12);
   move(interior&&anchor?target.clone().add(new THREE.Vector3(5,3.1,-5.8)):target.clone().add(new THREE.Vector3(distance*.8,distance*.36,-distance*.85)),target);
   element.dataset.view=interior?'cabin':'aircraft';element.dataset.selected=selected?.number??'';
  }
  commands.current={update,control(action){transition=null;cancelAnimationFrame(frame);if(action==='reset'){update();return;}if(action==='airport'){const target=new THREE.Vector3(-27,8,-15);move(target.clone().add(new THREE.Vector3(90,68,-90).multiplyScalar(Math.max(1,1.6/camera.aspect))),target);return;}const delta=camera.position.clone().sub(controls.target);if(action==='left'||action==='right')delta.applyAxisAngle(new THREE.Vector3(0,1,0),action==='left'?-.3:.3);else delta.multiplyScalar(action==='in'?.8:1.25);delta.clampLength(controls.minDistance,controls.maxDistance);camera.position.copy(controls.target).add(delta);controls.update();draw();}};
  const resize=new ResizeObserver(()=>{const {width,height}=element.getBoundingClientRect();if(!width||!height)return;camera.aspect=width/height;camera.updateProjectionMatrix();renderer.setSize(width,height);draw();});resize.observe(element);
  camera.position.set(40,30,-45);controls.target.set(0,3,0);controls.update();controls.addEventListener('change',draw);controls.addEventListener('start',()=>{transition=null;cancelAnimationFrame(frame);});
  const down=new THREE.Vector2(),raycaster=new THREE.Raycaster();
  const pointerDown=(e:PointerEvent)=>down.set(e.clientX,e.clientY);
  const pointerUp=(e:PointerEvent)=>{if(!current.current.interior||down.distanceTo(new THREE.Vector2(e.clientX,e.clientY))>5)return;const r=canvas.getBoundingClientRect();raycaster.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),camera);const blockers:THREE.Object3D[]=[];details.traverseVisible(o=>{if(o instanceof THREE.Mesh)blockers.push(o);});const hit=raycaster.intersectObjects([...pickable,...blockers],false)[0];const seat=hit?.object.userData.seat as Seat|undefined;if(seat&&!seat.occupied&&cabin.remaining>0)current.current.onSelect(seat);};
  canvas.addEventListener('pointerdown',pointerDown);canvas.addEventListener('pointerup',pointerUp);
  const lost=(event:Event)=>{event.preventDefault();setState('error');cancelAnimationFrame(frame);};canvas.addEventListener('webglcontextlost',lost);
  const abort=new AbortController();
  fetch(asset(`models/${cabin.code}.glb`),{signal:abort.signal}).then(r=>{if(!r.ok)throw new Error('model');return r.arrayBuffer();}).then(data=>new GLTFLoader().parseAsync(data,asset('models/'))).then(gltf=>{
   if(stopped){dispose(gltf.scene);return;}
   model=gltf.scene;model.traverse(o=>{if(o instanceof THREE.Light)o.visible=false;if(o instanceof THREE.Mesh){o.castShadow=true;o.receiveShadow=true;for(const m of Array.isArray(o.material)?o.material:[o.material])for(const value of Object.values(m))if(value instanceof THREE.Texture){value.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());value.needsUpdate=true;}}});
   aircraft.add(model);const calibration=calibrateAircraft(model,cabin);floorY=calibration.floorY;seats.position.y=floorY-3.75;addCalibratedLandingGear(scene,model,calibration);attachments=addAircraftAttachments(scene,model,cabin,calibration);livery=addLivery(aircraft,calibration,Math.min(8,renderer.capabilities.getMaxAnisotropy()));setState('ready');element.dataset.model=cabin.code;update();
  }).catch(error=>{if(!stopped&&error.name!=='AbortError')setState('error');});
  return()=>{stopped=true;abort.abort();cancelAnimationFrame(frame);resize.disconnect();commands.current=null;controls.dispose();canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('touchstart',pinch);canvas.removeEventListener('touchend',endPinch);canvas.removeEventListener('pointerdown',pointerDown);canvas.removeEventListener('pointerup',pointerUp);dispose(scene);environment.dispose();renderer.dispose();renderer.forceContextLoss();canvas.remove();};
 },[cabin,retry]);
 useEffect(()=>{commands.current?.update();},[props.selected?.number,props.interior,props.instant]);
 return <div className="aircraft-3d" data-state={state}>
  <div className="aircraft-viewport" ref={host}><div ref={marker} hidden className="aircraft-3d-marker" aria-hidden="true">{props.selected?.number}<i/></div></div>
  {state!=='ready'&&<div className="aircraft-3d-status" role="status">{state==='loading'?c.loading:c.failed}{state==='error'&&<button type="button" onClick={()=>setRetry(n=>n+1)}>{c.retry}</button>}</div>}
  {state==='ready'&&<div className="aircraft-3d-tools"><span>{c.hint}</span><div>{(['left','right','in','out','reset','airport'] as const).map((action,i)=><button type="button" key={action} aria-label={c[action]} onClick={()=>commands.current?.control(action)}>{['↶','↷','+','−',c.reset,c.airport][i]}</button>)}</div></div>}
 </div>;
}
