import * as THREE from 'three';
import {DecalGeometry} from 'three/addons/geometries/DecalGeometry.js';
import {surfacePoint,type AircraftCalibration} from './aircraftCalibration';

export function addLivery(parent:THREE.Object3D,calibration:AircraftCalibration,anisotropy:number){
 const livery=new THREE.Group();livery.name='zhumak-livery';parent.add(livery);
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1024;
 const ctx=canvas.getContext('2d')!;ctx.scale(16,16);ctx.fillStyle='#183047';
 ctx.fill(new Path2D('M10 12h46L23 45h31l-7 8H4l33-33H3Z'));
 ctx.fillStyle='#b47a50';ctx.fill(new Path2D('m44 30 15-4-4 16-4-9Z'));
 const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=anisotropy;
 const paint=new THREE.MeshStandardMaterial({map,transparent:true,roughness:.35,metalness:.15,polygonOffset:true,polygonOffsetFactor:-4,depthWrite:false});
 const z=calibration.bodyBounds.min.z*.45,y=calibration.floorY+.25;
 for(const side of [-1,1] as const){
  const hit=surfacePoint(calibration,side,y,z);if(!hit)continue;
  const rotation=new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),hit.normal));
  const geometry=new DecalGeometry(hit.object,hit.point,rotation,new THREE.Vector3(.8,.8,.12));
  if(geometry.getAttribute('position').count)livery.add(new THREE.Mesh(geometry,paint));else geometry.dispose();
 }
 return livery;
}
