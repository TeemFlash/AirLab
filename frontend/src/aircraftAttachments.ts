import * as THREE from 'three';
import type {Cabin} from './SeatPicker';
import type {AircraftCalibration,AircraftDoor} from './aircraftCalibration';


function box(parent:THREE.Object3D,size:THREE.Vector3,position:THREE.Vector3,material:THREE.Material){
 const mesh=new THREE.Mesh(new THREE.BoxGeometry(size.x,size.y,size.z),material);mesh.position.copy(position);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function panel(parent:THREE.Object3D,points:THREE.Vector3[],material:THREE.Material){
 const geometry=new THREE.BufferGeometry().setFromPoints(points);geometry.setIndex([0,1,2,0,2,3]);geometry.computeVertexNormals();const mesh=new THREE.Mesh(geometry,material);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}

export function addAircraftAttachments(parent:THREE.Object3D,model:THREE.Object3D,_cabin:Cabin,calibration:AircraftCalibration){
 model.updateWorldMatrix(true,true);
 const exits=new THREE.Group(),bridge=new THREE.Group();exits.name='aircraft-exits';bridge.name='boarding-bridge';parent.add(exits,bridge);
 const ray=new THREE.Raycaster(),origin=Math.max(Math.abs(calibration.bodyBounds.min.x),Math.abs(calibration.bodyBounds.max.x))+2;
 // Project every outline point onto the loaded hull instead of assuming a cylindrical fuselage.
 const materials=new Map<THREE.Material,THREE.Side>();for(const mesh of calibration.bodyMeshes)for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material])if(!materials.has(material)){materials.set(material,material.side);material.side=THREE.DoubleSide;}
 function surface(side:number,y:number,z:number,offset=.014){
  ray.set(new THREE.Vector3(side*origin,y,z),new THREE.Vector3(-side,0,0));
  const hit=ray.intersectObjects(calibration.bodyMeshes,false).find(h=>h.point.x*side>0);
  return hit?hit.point.clone().add(new THREE.Vector3(side*offset,0,0)):null;
 }
 try{
  const finishes=[new THREE.MeshStandardMaterial({color:0x287c63,roughness:.65}),new THREE.MeshStandardMaterial({color:0xc79035,roughness:.65})];
  const attached:AircraftDoor[]=[];
  for(const door of calibration.doors){
   const inset=.025,outlineBottom=door.bottom+inset,outlineTop=door.top-inset,outlineWidth=door.width-inset*2;
   const height=outlineTop-outlineBottom,r=Math.min(.1,door.width*.16,height*.1),points:THREE.Vector3[]=[];
   for(const [z,y,startAngle] of [[door.z+outlineWidth/2-r,outlineTop-r,0],[door.z-outlineWidth/2+r,outlineTop-r,90],[door.z-outlineWidth/2+r,outlineBottom+r,180],[door.z+outlineWidth/2-r,outlineBottom+r,270]]){
    for(let step=0;step<=8;step++){const angle=(startAngle+step*90/8)*Math.PI/180,point=surface(door.side,y+r*Math.sin(angle),z+r*Math.cos(angle));if(point)points.push(point);}
   }
   if(points.length!==36)continue;
   // Straight edge spans also need hull samples: upper and lower surfaces curve along the door width.
   const sampled:THREE.Vector3[]=[];
   for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length],steps=Math.max(1,Math.ceil(a.distanceTo(b)/.08));
    for(let j=0;j<steps;j++){const t=j/steps,p=surface(door.side,THREE.MathUtils.lerp(a.y,b.y,t),THREE.MathUtils.lerp(a.z,b.z,t));if(p)sampled.push(p);}
   }
   const group=new THREE.Group();group.name=door.emergency?'emergency-exit':'boarding-door';group.userData={...door,surfacePoints:sampled.map(p=>p.toArray())};exits.add(group);
   const curve=new THREE.CatmullRomCurve3(sampled,true,'centripetal');const outline=new THREE.Mesh(new THREE.TubeGeometry(curve,sampled.length*2,.018,5,true),finishes[door.emergency?1:0]);group.add(outline);attached.push(door);
  }
  const door=attached.filter(d=>d.side<0&&!d.emergency).sort((a,b)=>a.z-b.z)[0];
  if(!door)return {exits,bridge};
  const left=door.z-door.width/2-.045,right=door.z+door.width/2+.045,bottom=door.bottom,top=door.top;
  const contact=(y:number,z:number)=>surface(-1,y,z,.004);
  const corners=[contact(bottom,left),contact(bottom,right),contact(top,right),contact(top,left)];
  if(corners.some(p=>!p))return {exits,bridge};
  const terminalX=-31.9,collarX=Math.min(...(corners as THREE.Vector3[]).map(p=>p.x))-.6,joinX=collarX-1.2;
  const white=new THREE.MeshStandardMaterial({color:0xd6dedf,roughness:.6,side:THREE.DoubleSide}),metal=new THREE.MeshStandardMaterial({color:0x67777d,metalness:.5,roughness:.45,side:THREE.DoubleSide}),glass=new THREE.MeshStandardMaterial({color:0x5e8999,metalness:.35,roughness:.25,side:THREE.DoubleSide}),seal=new THREE.MeshStandardMaterial({color:0x323b40,roughness:.95,side:THREE.DoubleSide});
  const length=joinX-terminalX,centre=(joinX+terminalX)/2,h=top-bottom;
  box(bridge,new THREE.Vector3(length,.14,1.8),new THREE.Vector3(centre,bottom-.07,door.z),metal);
  box(bridge,new THREE.Vector3(length,.12,1.92),new THREE.Vector3(centre,top+.06,door.z),white);
  for(const side of [-1,1]){
   box(bridge,new THREE.Vector3(length,h,.07),new THREE.Vector3(centre,bottom+h/2,door.z+side*.9),glass);
   for(let x=terminalX+.3;x<joinX;x+=2)box(bridge,new THREE.Vector3(.065,h,.1),new THREE.Vector3(x,bottom+h/2,door.z+side*.9),white);
  }
  // The final vestibule narrows to the real door; its flexible seal follows the fuselage curvature.
  for(let edge=0;edge<4;edge++){
   const a=(corners as THREE.Vector3[])[edge],b=(corners as THREE.Vector3[])[(edge+1)%4];
   const nearA=new THREE.Vector3(collarX,a.y,a.z),nearB=new THREE.Vector3(collarX,b.y,b.z);
   const wideA=new THREE.Vector3(joinX,a.y,door.z+(a.z<door.z?-.9:.9)),wideB=new THREE.Vector3(joinX,b.y,door.z+(b.z<door.z?-.9:.9));
   panel(bridge,[wideA,wideB,nearB,nearA],edge===0?metal:white);
   const steps=Math.max(8,Math.ceil(a.distanceTo(b)/.1));
   for(let i=0;i<steps;i++){
    const u=i/steps,v=(i+1)/steps,p=contact(THREE.MathUtils.lerp(a.y,b.y,u),THREE.MathUtils.lerp(a.z,b.z,u)),q=contact(THREE.MathUtils.lerp(a.y,b.y,v),THREE.MathUtils.lerp(a.z,b.z,v));
    if(p&&q)panel(bridge,[new THREE.Vector3(collarX,p.y,p.z),new THREE.Vector3(collarX,q.y,q.z),q,p],edge===0?metal:seal);
   }
  }
  for(const x of [terminalX+6,joinX-3]){
   box(bridge,new THREE.Vector3(.32,bottom-.14,.32),new THREE.Vector3(x,(bottom-.14)/2,door.z),metal);
   box(bridge,new THREE.Vector3(1.25,.12,1.25),new THREE.Vector3(x,.06,door.z),metal);
  }
  bridge.userData={door:{...door},threshold:bottom,contactPoints:(corners as THREE.Vector3[]).map(p=>p.toArray()),terminalX};
  return {exits,bridge};
 }finally{for(const [material,side] of materials)material.side=side;}
}
