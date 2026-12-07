import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import type {Cabin} from './SeatPicker';

const material=(color:number,metalness=0,roughness=.65)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
function part(parent:THREE.Object3D,geometry:THREE.BufferGeometry,finish:THREE.Material,x:number,y:number,z:number){const mesh=new THREE.Mesh(geometry,finish);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;}
function box(parent:THREE.Object3D,w:number,h:number,d:number,x:number,y:number,z:number,finish:THREE.Material,round=0){return part(parent,round?new RoundedBoxGeometry(w,h,d,2,round):new THREE.BoxGeometry(w,h,d),finish,x,y,z);}
function rod(parent:THREE.Object3D,a:THREE.Vector3,b:THREE.Vector3,r:number,finish:THREE.Material){const mesh=part(parent,new THREE.CylinderGeometry(r,r,a.distanceTo(b),12),finish,0,0,0);mesh.position.copy(a).add(b).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),b.clone().sub(a).normalize());return mesh;}
function sign(parent:THREE.Object3D,text:string,width:number,x:number,y:number,z:number,rotation=0){const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=128;const ctx=canvas.getContext('2d')!;ctx.fillStyle='#183747';ctx.fillRect(0,0,1024,128);ctx.fillStyle='#f3f4ef';ctx.font='500 56px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,512,64);const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;const mesh=part(parent,new THREE.PlaneGeometry(width,width/8),new THREE.MeshBasicMaterial({map:texture}),x,y,z);mesh.rotation.y=rotation;return mesh;}

export function addCabinDetails(parent:THREE.Object3D,cabin:Cabin,floorY:number,start:number,pitch:number,width:number){
 const details=new THREE.Group();details.name='cabin-details';parent.add(details);
 const lining=material(0xe6e3dc),edge=material(0xa7afb0,.25),dark=material(0x344951),luggage=[material(0x294e65),material(0xa67551),material(0x65756a)],light=new THREE.MeshStandardMaterial({color:0xfff2d1,emissive:0xffe6aa,emissiveIntensity:.8});
 const windowGlass=new THREE.MeshPhysicalMaterial({color:0x9cc5d6,metalness:.05,roughness:.15,transparent:true,opacity:.55});
 const sideDetails:THREE.Group[]=[];
 for(const side of [-1,1]){
  const wall=new THREE.Group();wall.userData.side=side;wall.name=side<0?'port-sidewall':'starboard-sidewall';details.add(wall);
  for(let row=1;row<=cabin.rows;row++){
   const z=start+(row-1)*pitch;
   box(wall,.09,.65,pitch,side*(width/2+.08),floorY+.325,z,lining);
   box(wall,.1,.72,pitch*.16,side*(width/2+.08),floorY+1.05,z+pitch*.42,lining);
   box(wall,.1,.28,pitch,side*(width/2+.08),floorY+1.57,z,lining);
   box(wall,.065,.55,pitch*.62,side*(width/2+.07),floorY+1.06,z,edge,.025);
   box(wall,.075,.43,pitch*.49,side*(width/2+.06),floorY+1.06,z,windowGlass,.03);
  }
  sideDetails.push(wall);
  for(let row=1;row<=cabin.rows;row+=2){
   const bin=new THREE.Group(),z=start+(row-.5)*pitch,depth=pitch*1.88,x=side*(width/2-.3);bin.name='overhead-bin';bin.userData={side,row};details.add(bin);sideDetails.push(bin);
   box(bin,.65,.07,depth,x,floorY+1.68,z,lining,.025);box(bin,.65,.08,depth,x,floorY+2.16,z,lining,.025);
   box(bin,.065,.5,depth,side*(width/2+.01),floorY+1.91,z,lining);
   for(const end of [-1,1])box(bin,.65,.5,.045,x,floorY+1.91,z+end*depth/2,lining);
   const open=row%6===1;
   if(open){
    for(let bag=0;bag<2;bag++){
     const bz=z+(bag-.5)*depth*.42;box(bin,.48,.32,depth*.36,x,floorY+1.89,bz,luggage[(row+bag)%3],.035);
     box(bin,.02,.27,depth*.37,x-side*.245,floorY+1.89,bz,edge);
     box(bin,.16,.04,.08,x,floorY+2.07,bz,dark,.015);
    }
   }
   const doorPivot=new THREE.Group();doorPivot.position.set(side*(width/2-.63),floorY+2.12,z);bin.add(doorPivot);doorPivot.rotation.z=open?side*1.15:side*.12;
   box(doorPivot,.06,.43,depth-.05,0,-.2,0,lining,.025);box(doorPivot,.075,.035,.16,-side*.025,-.32,0,edge,.008);
   box(bin,.045,.025,depth-.06,side*(width/2-.58),floorY+1.63,z,light);
   for(let j=0;j<3;j++){const vent=part(bin,new THREE.CylinderGeometry(.035,.035,.02,12),dark,x,floorY+1.63,z+(j-1)*.16);vent.rotation.z=Math.PI;}
  }
 }
 for(const side of [-1,1])box(details,.025,.012,cabin.rows*pitch,side*.32,floorY+.01,start+(cabin.rows-1)*pitch/2,light);
 // Cutaway preserves the far wall and bins; the near side opens around the selected row.
 const bulkheadZ=start-1;
 for(const side of [-1,1])box(details,(width-.65)/2,1.95,.15,side*(width+.65)/4,floorY+.98,bulkheadZ,lining,.05);
 box(details,.62,1.9,.12,0,floorY+.95,bulkheadZ,dark,.04);box(details,.07,.07,.04,.2,floorY+.85,bulkheadZ+.08,edge);
 for(const side of [-1,1]){box(details,.6,1.5,.65,side*(width/2-.35),floorY+.75,bulkheadZ-.65,edge,.025);for(let y=0;y<3;y++)box(details,.55,.025,.02,side*(width/2-.35),floorY+.3+y*.45,bulkheadZ-.31,dark);}
 return {details,sideDetails};
}

export function addAirport(parent:THREE.Object3D,cabin:Cabin){
 const airport=new THREE.Group();airport.name='airport';parent.add(airport);
 const concrete=material(0xc7cece),white=material(0xe7e9e4),metal=material(0x667782,.6,.3),glass=new THREE.MeshPhysicalMaterial({color:0x426c7d,metalness:.4,roughness:.2}),asphalt=material(0x535d61),yellow=material(0xe4b84f),rubber=material(0x22292e);
 const roofMetal=material(0x83949f,.72,.28),warm=new THREE.MeshStandardMaterial({color:0xdcb27a,emissive:0xeaa75d,emissiveIntensity:.48,metalness:.25,roughness:.2});
 const bronze=material(0x665444,.65,.3);
 // Original wave-roof geometry; the supplied image is an architectural direction, not a surveyed building.
 const roofHeight=(z:number)=>9+11*Math.pow(.5+.5*Math.cos((z+10)*Math.PI/42),1.4);
 function canopy(x0:number,x1:number,z0:number,z1:number,offset:number){
  const positions:number[]=[],indices:number[]=[],steps=120,bands=12;
  for(let i=0;i<=steps;i++)for(let j=0;j<=bands;j++){
   const z=z0+(z1-z0)*i/steps,u=j/bands;
   positions.push(x0+(x1-x0)*u,roofHeight(z)+offset+2.8*Math.pow(2*u-1,4),z);
  }
  for(let i=0;i<steps;i++)for(let j=0;j<bands;j++){const a=i*(bands+1)+j,b=a+bands+1;indices.push(a,b,a+1,b,b+1,a+1);}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();
  const finish=roofMetal.clone();finish.side=THREE.DoubleSide;const roof=part(airport,geometry,finish,0,0,0);roof.name='wave-roof';
  for(const x of [x0,x1]){
   const points=Array.from({length:121},(_,i)=>{const z=z0+(z1-z0)*i/120;return new THREE.Vector3(x,roofHeight(z)+offset+2.8,z);});
   part(airport,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),120,.17,6,false),white,0,0,0);
  }
 }
 canopy(-57,-27,-49,68,0);canopy(-73,-54,-44,72,-3.5);
 box(airport,37,.5,110,-50,.25,10,concrete);
 for(let z=-44;z<=63;z+=2){
  const h=roofHeight(z)+.45;
  box(airport,.1,h-1,1.92,-31.9,h/2+.5,z,warm);
  box(airport,.18,h,.09,-31.72,h/2,z,bronze);
  const rearHeight=roofHeight(z)-3.6;box(airport,.12,rearHeight,1.92,-68,rearHeight/2,z,glass);
  for(const y of [3.7,7.2])box(airport,.19,.075,2,-31.7,y,z,bronze);
  if(z%8===0){box(airport,.25,roofHeight(z)-.15,.25,-43,(roofHeight(z)-.15)/2,z,white);box(airport,26,.06,.1,-48,3.8,z,warm);}
 }
 for(const z of [-44,64])box(airport,36,7,.15,-50,3.5,z,glass);
 sign(airport,'TEMIRLAN AIRLINES',21,-31.5,6.1,13,Math.PI/2);
 const plaza=new THREE.MeshPhysicalMaterial({color:0x8e9ba4,metalness:.45,roughness:.2,clearcoat:.6});
 box(airport,24,.025,118,-19,.005,10,plaza);
 for(let z=-45;z<68;z+=5)box(airport,21,.01,.025,-19,.025,z,white);
 // Aircraft-specific bridge geometry is attached after the GLB is calibrated.
 const tower=part(airport,new THREE.CylinderGeometry(2.2,3.5,24,8),concrete,-50,12,-65);
 part(airport,new THREE.CylinderGeometry(5.5,4,4,8),glass,tower.position.x,26,-65);part(airport,new THREE.CylinderGeometry(6,6,.5,8),white,-50,28.3,-65);rod(airport,new THREE.Vector3(-50,28.5,-65),new THREE.Vector3(-50,33,-65),.12,metal);
 box(airport,18,.015,280,65,0,0,asphalt);
 for(let z=-130;z<=130;z+=14){box(airport,.35,.025,7,65,.02,z,white);box(airport,.14,.025,10,40,.02,z,yellow);}
 for(const x of [56.5,73.5])box(airport,.15,.025,275,x,.02,0,white);
 box(airport,.14,.025,cabin.length+18,0,.02,3,yellow);
 for(const x of [-24,24]){box(airport,.13,.025,cabin.length+16,x,.02,0,white);box(airport,10,.025,.13,x-Math.sign(x)*5,.02,-cabin.length*.5-3,white);}
 for(const z of [-cabin.length*.36,-cabin.length*.36-1])box(airport,3,.025,.15,0,.02,z,yellow);
 for(const z of [-35,8,45]){rod(airport,new THREE.Vector3(-27,0,z),new THREE.Vector3(-27,13,z),.12,metal);box(airport,2,.25,1,-27,13,z,white);}
 // Baggage tug and two carts stay outside the aircraft's wing and gear footprint.
 const tug=new THREE.Group();tug.position.set(12,0,cabin.length*.32);airport.add(tug);
 box(tug,1.5,.8,2.5,0,.7,0,white,.12);box(tug,1.3,1.1,1,0,1.5,.5,glass,.06);box(tug,1.6,.12,1.2,0,2.1,.5,white);
 for(let cart=0;cart<3;cart++){
  const z=cart===0?0:3.2*cart;
  if(cart){box(tug,1.6,.15,2.4,0,.55,z,metal);rod(tug,new THREE.Vector3(0,.5,z-2),new THREE.Vector3(0,.5,z-1.2),.06,metal);for(let bag=0;bag<3;bag++)box(tug,1.2,.55,.55,0,.9,z+(bag-1)*.65,bag%2?concrete:yellow,.06);}
  for(const x of [-.8,.8])for(const dz of [-.75,.75]){const wheel=part(tug,new THREE.CylinderGeometry(.3,.3,.18,12),rubber,x,.3,z+dz);wheel.rotation.z=Math.PI/2;}
 }
 for(const x of [-6,6])for(const z of [-cabin.length*.4,cabin.length*.35]){part(airport,new THREE.ConeGeometry(.16,.55,12),yellow,x,.275,z);box(airport,.4,.04,.4,x,.02,z,rubber);}
 return airport;
}

