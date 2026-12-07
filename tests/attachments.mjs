import assert from 'node:assert/strict';
import * as THREE from '../frontend/node_modules/three/build/three.module.js';
import {loadGeometry,aircraftFixtures} from './calibration.mjs';
import {calibrateAircraft} from '../frontend/src/aircraftCalibration.ts';
import {addAircraftAttachments} from '../frontend/src/aircraftAttachments.ts';

for(const cabin of aircraftFixtures){
 const model=await loadGeometry(cabin.code),scene=new THREE.Scene();scene.add(model);
 const calibration=calibrateAircraft(model,cabin),originalSides=new Map();
 for(const mesh of calibration.bodyMeshes)for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material])originalSides.set(material,material.side);
 const {exits,bridge}=addAircraftAttachments(scene,model,cabin,calibration);
 assert.equal(exits.children.length,calibration.doors.length,`${cabin.code}: every door needs a hull outline`);
 const front=calibration.doors.filter(d=>d.side<0&&!d.emergency).sort((a,b)=>a.z-b.z)[0];
 assert.equal(bridge.userData.threshold,front.bottom,'Boarding floor must meet the actual door sill');
 assert.equal(bridge.userData.contactPoints.length,4);
 for(const [material,side] of originalSides){assert.equal(material.side,side,'Projection must restore source materials');material.side=THREE.DoubleSide;}
 const shellDistance=(point,side)=>{const [x,y,z]=point,ray=new THREE.Raycaster(new THREE.Vector3(side*10,y,z),new THREE.Vector3(-side,0,0));const hit=ray.intersectObjects(calibration.bodyMeshes,false).find(h=>h.point.x*side>0);assert(hit,'Every attachment point needs real shell geometry');return Math.abs(hit.point.x-x);};
 for(const door of exits.children)for(const point of door.userData.surfacePoints)assert(shellDistance(point,door.userData.side)<=.015,`${cabin.code}: exit is detached from fuselage`);
 for(const point of bridge.userData.contactPoints)assert(shellDistance(point,-1)<=.005,`${cabin.code}: boarding bridge is detached from front door`);
 for(const [material,side] of originalSides)material.side=side;
 assert(bridge.children.length>12,'Bridge needs a continuous tunnel and flexible door seal');
 console.log(`${cabin.code}: ${exits.children.length} hull-conforming exits, sill-aligned boarding bridge, all contact points verified`);
}
