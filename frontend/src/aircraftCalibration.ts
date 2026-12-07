import * as THREE from 'three';
import type {Cabin} from './SeatPicker';

export type AircraftDoor={side:-1|1;z:number;bottom:number;top:number;width:number;emergency:boolean};
export type AircraftCalibration={floorY:number;bodyMeshes:THREE.Mesh[];bodyBounds:THREE.Box3;doors:AircraftDoor[];noseGearZ:number;mainGearZ:number;gearTrack:number};

// The two compact assets combine fuselage, wings and engines in one mesh.
function splitFuselage(mesh:THREE.Mesh){
 const geometry=mesh.geometry,position=geometry.getAttribute('position'),count=position.count,parents=Array.from({length:count},(_,i)=>i),vertices=new Map<string,number>();
 const find=(i:number):number=>parents[i]===i?i:parents[i]=find(parents[i]);
 const join=(a:number,b:number)=>{parents[find(a)]=find(b);};
 for(let i=0;i<count;i++){const key=[position.getX(i),position.getY(i),position.getZ(i)].map(n=>n.toFixed(4)).join(',');const prior=vertices.get(key);if(prior!==undefined)join(i,prior);else vertices.set(key,i);}
 const indices=geometry.index?Array.from(geometry.index.array):parents.map((_,i)=>i);
 for(let i=0;i<indices.length;i+=3){join(indices[i],indices[i+1]);join(indices[i],indices[i+2]);}
 const totals=new Map<number,number>();for(let i=0;i<count;i++){const root=find(i);totals.set(root,(totals.get(root)??0)+1);}
 const body=[...totals].sort((a,b)=>b[1]-a[1])[0][0],bodyIndices:number[]=[],otherIndices:number[]=[];
 for(let i=0;i<indices.length;i+=3)(find(indices[i])===body?bodyIndices:otherIndices).push(indices[i],indices[i+1],indices[i+2]);
 const bodyGeometry=geometry.clone(),otherGeometry=geometry.clone();bodyGeometry.setIndex(bodyIndices);otherGeometry.setIndex(otherIndices);
 // Bounding boxes must use referenced vertices, not the retained shared position attribute.
 for(const g of [bodyGeometry,otherGeometry]){const points=g.index!.array,box=new THREE.Box3();for(const i of points)box.expandByPoint(new THREE.Vector3().fromBufferAttribute(position,i));g.boundingBox=box;g.computeBoundingSphere();}
 const rest=mesh.clone();rest.name=mesh.name+'-wings-engines';rest.geometry=otherGeometry;mesh.parent!.add(rest);mesh.geometry=bodyGeometry;mesh.name+='-fuselage';geometry.dispose();return mesh;
}

export function surfacePoint(calibration:AircraftCalibration,side:-1|1,y:number,z:number){
 const origin=new THREE.Vector3(side*(calibration.bodyBounds.getSize(new THREE.Vector3()).x+2),y,z),ray=new THREE.Raycaster(origin,new THREE.Vector3(-side,0,0));
 const hit=ray.intersectObjects(calibration.bodyMeshes,false).find(h=>h.point.x*side>0&&Math.abs(h.point.x)<calibration.bodyBounds.getSize(new THREE.Vector3()).x*.6);
 if(!hit?.face)return;const normal=hit.face.normal.clone().transformDirection(hit.object.matrixWorld);if(normal.x*side<0)normal.negate();return {point:hit.point,normal,object:hit.object as THREE.Mesh};
}

export function calibrateAircraft(model:THREE.Group,cabin:Cabin):AircraftCalibration{
 model.rotation.y=['A320','B738'].includes(cabin.code)?Math.PI/2:Math.PI;
 let bounds=new THREE.Box3().setFromObject(model);model.scale.multiplyScalar(cabin.length/bounds.getSize(new THREE.Vector3()).z);bounds.setFromObject(model);const centre=bounds.getCenter(new THREE.Vector3());model.position.sub(new THREE.Vector3(centre.x,bounds.min.y,centre.z));model.updateMatrixWorld(true);
 const meshes:THREE.Mesh[]=[];model.traverse(o=>{if(o instanceof THREE.Mesh)meshes.push(o);});
 const compact=['A320','B738'].includes(cabin.code),body=compact?[splitFuselage(meshes[0])]:meshes.filter(m=>cabin.code==='A321'?/^(Fuselage|Nose|Door[LR]\d|Cargo\d)/i.test(m.name)&&!m.name.includes('Int'):/^(fuselage001|door[lr]\d$|cylinder00[34]$)/i.test(m.name));
 model.updateMatrixWorld(true);
 const bodyBounds=new THREE.Box3();for(const mesh of body)bodyBounds.union(new THREE.Box3().setFromObject(mesh));
 const firstDoor=meshes.find(m=>cabin.code==='A321'?/^DoorL1/i.test(m.name):/^doorl1$/i.test(m.name));
 // shortcut: compact models have painted doors only; use their measured fuselage mid-section until door geometry is supplied.
 const sourceFloor=firstDoor?new THREE.Box3().setFromObject(firstDoor).min.y:bodyBounds.getCenter(new THREE.Vector3()).y-.3;
 // All four source assets have retracted gear; their measured lowest solid point is the engine nacelle.
 const floorY=sourceFloor+.55;model.position.y+=.55;model.updateMatrixWorld(true);bodyBounds.makeEmpty();for(const mesh of body)bodyBounds.union(new THREE.Box3().setFromObject(mesh));
 const doors:AircraftDoor[]=[];
 for(const mesh of meshes){const match=mesh.name.match(cabin.code==='A321'?/^Door([LR])(\d)/:/^door([lr])(\d)$/);if(!match)continue;const box=new THREE.Box3().setFromObject(mesh),center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());doors.push({side:match[1].toLowerCase()==='l'?-1:1,z:center.z,bottom:box.min.y,top:box.max.y,width:size.z,emergency:cabin.code==='A321'&&['2','3'].includes(match[2])});}
 if(!doors.length)for(const side of [-1,1] as const)for(const z of [-cabin.length*.38,cabin.length*.34])doors.push({side,z,bottom:floorY,top:floorY+1.9,width:.9,emergency:false});
 if(cabin.code!=='A321')for(const side of [-1,1] as const)for(const row of cabin.exit_rows)doors.push({side,z:-cabin.length*.30+(row-1)*cabin.length*.62/(cabin.rows-1),bottom:floorY+.6,top:floorY+1.55,width:.64,emergency:true});
 const noseDoor=meshes.find(m=>cabin.code==='A321'?m.name==='GearNWell':m.name==='geardoorfl');
 const noseGearZ=noseDoor?new THREE.Box3().setFromObject(noseDoor).getCenter(new THREE.Vector3()).z:Math.min(...doors.filter(d=>!d.emergency).map(d=>d.z))-.8;
 const gearTrack=Math.max(Math.abs(bodyBounds.min.x),Math.abs(bodyBounds.max.x))+.3;
 const mainDoor=meshes.find(m=>m.name==='GearLDoor001');
 let mainGearZ=mainDoor?new THREE.Box3().setFromObject(mainDoor).getCenter(new THREE.Vector3()).z:NaN;
 if(!Number.isFinite(mainGearZ)){
  // shortcut: models without a gear well use the measured inner-wing trailing edge; replace with articulated gear when supplied.
  const wing=meshes.filter(m=>!body.includes(m));if(compact)model.traverse(o=>{if(o instanceof THREE.Mesh&&o.name.endsWith('-wings-engines'))wing.push(o);});
  const contacts:number[]=[];
  for(let z=-cabin.length*.2;z<cabin.length*.2;z+=.1){const ray=new THREE.Raycaster(new THREE.Vector3(gearTrack,-.01,z),new THREE.Vector3(0,1,0));if(ray.intersectObjects(wing,false).length)contacts.push(z);}
  if(contacts.length<3)throw new Error('Cannot locate aircraft wing for landing gear');
  mainGearZ=contacts.at(-3)!;
 }
 return {floorY,bodyMeshes:body,bodyBounds,doors,noseGearZ,mainGearZ,gearTrack};
}

export function addCalibratedLandingGear(parent:THREE.Object3D,model:THREE.Group,calibration:AircraftCalibration){
 const group=new THREE.Group();group.name='landing-gear';parent.add(group);
 const steel=new THREE.MeshStandardMaterial({color:0xb1bac0,metalness:.8,roughness:.3}),dark=new THREE.MeshStandardMaterial({color:0x23262a,roughness:.9}),hub=new THREE.MeshStandardMaterial({color:0x68737d,metalness:.6,roughness:.4});
 const add=(geometry:THREE.BufferGeometry,material:THREE.Material,position:THREE.Vector3)=>{const mesh=new THREE.Mesh(geometry,material);mesh.position.copy(position);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh;};
 const rod=(a:THREE.Vector3,b:THREE.Vector3,r:number)=>{const delta=b.clone().sub(a),mesh=add(new THREE.CylinderGeometry(r,r,delta.length(),12),steel,a.clone().add(b).multiplyScalar(.5));mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());};
 const meshes:THREE.Mesh[]=[];model.traverse(o=>{if(o instanceof THREE.Mesh)meshes.push(o);});model.updateMatrixWorld(true);
 for(const [x,z,nose] of [[0,calibration.noseGearZ,true],[-calibration.gearTrack,calibration.mainGearZ,false],[calibration.gearTrack,calibration.mainGearZ,false]] as const){
  const radius=nose?.31:.53,axleY=radius,axle=new THREE.Vector3(x,axleY,z),ray=new THREE.Raycaster(new THREE.Vector3(x,-.01,z),new THREE.Vector3(0,1,0));
  const hit=ray.intersectObjects(meshes,false).find(h=>h.point.y>radius*1.7);
  if(!hit)throw new Error('Landing gear attachment did not intersect aircraft');
  const anchor=hit.point.clone();anchor.y+=.12;rod(axle,anchor,nose?.075:.11);
  const braceRay=new THREE.Raycaster(new THREE.Vector3(x,-.01,z-.4),new THREE.Vector3(0,1,0)),braceHit=braceRay.intersectObjects(meshes,false).find(h=>h.point.y>radius*1.7);
  if(braceHit)rod(axle.clone().add(new THREE.Vector3(0,.45,0)),braceHit.point.clone().add(new THREE.Vector3(0,.1,0)),.045);
  const unit=new THREE.Object3D();unit.name=nose?'nose-gear-anchor':'main-gear-anchor';unit.position.copy(anchor);unit.userData={groundY:0,attachmentSurfaceY:hit.point.y};group.add(unit);
  for(const side of [-1,1]){const wheel=add(new THREE.TorusGeometry(radius*.72,radius*.28,10,24),dark,new THREE.Vector3(x+side*(nose?.17:.29),axleY,z));wheel.rotation.y=Math.PI/2;wheel.name='landing-tyre';const disk=add(new THREE.CylinderGeometry(radius*.46,radius*.46,nose?.16:.22,20),hub,wheel.position);disk.rotation.z=Math.PI/2;}
  rod(new THREE.Vector3(x-(nose?.25:.4),axleY,z),new THREE.Vector3(x+(nose?.25:.4),axleY,z),.065);
 }
 return group;
}
