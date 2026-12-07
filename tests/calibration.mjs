import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import * as THREE from '../frontend/node_modules/three/build/three.module.js';
import {GLTFLoader} from '../frontend/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import {calibrateAircraft,addCalibratedLandingGear,surfacePoint} from '../frontend/src/aircraftCalibration.ts';

export async function loadGeometry(code){
 globalThis.ProgressEvent??=class ProgressEvent{};
 const data=fs.readFileSync(new URL(`../frontend/public/models/${code}.glb`,import.meta.url)),length=data.readUInt32LE(12),json=JSON.parse(data.subarray(20,20+length).toString()),binary=data.subarray(28+length);
 json.buffers[0].uri='data:application/octet-stream;base64,'+binary.toString('base64');
 // Geometry verification needs the original transforms and triangles, not a browser image decoder.
 delete json.images;delete json.textures;delete json.materials;
 for(const mesh of json.meshes)for(const primitive of mesh.primitives)delete primitive.material;
 return (await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene;
}
export const aircraftFixtures=[{code:'A320',length:37.57,rows:30,exit_rows:[12,13]},{code:'A321',length:44.51,rows:37,exit_rows:[10,24]},{code:'B738',length:39.47,rows:32,exit_rows:[16,17]},{code:'E190',length:36.24,rows:25,exit_rows:[12]}];
if(process.argv[1]===fileURLToPath(import.meta.url))for(const cabin of aircraftFixtures){
 const model=await loadGeometry(cabin.code),scene=new THREE.Scene();scene.add(model);
 const calibration=calibrateAircraft(model,cabin),gear=addCalibratedLandingGear(scene,model,calibration);scene.updateMatrixWorld(true);
 const tyres=[],anchors=[];gear.traverse(o=>{if(o.name==='landing-tyre')tyres.push(o);if(o.name.endsWith('gear-anchor'))anchors.push(o);});
 assert.equal(tyres.length,6);assert.equal(anchors.length,3);
 for(const tyre of tyres)assert(Math.abs(new THREE.Box3().setFromObject(tyre).min.y)<.001,`${cabin.code}: tyre must contact ground`);
 for(const anchor of anchors){assert(Math.abs(anchor.position.y-anchor.userData.attachmentSurfaceY-.12)<.001);const ray=new THREE.Raycaster(new THREE.Vector3(anchor.position.x,-.01,anchor.position.z),new THREE.Vector3(0,1,0)),hits=ray.intersectObject(model,true);assert(hits.some(hit=>Math.abs(hit.point.y-anchor.userData.attachmentSurfaceY)<.001),`${cabin.code}: strut must attach to imported aircraft`);}
 for(const side of [-1,1]){const hit=surfacePoint(calibration,side,4.5,-cabin.length*.13);assert(hit,`${cabin.code}: no fuselage surface`);assert(hit.normal.x*side>0);}
 assert(calibration.floorY>2&&calibration.floorY<4);assert(Math.abs(new THREE.Box3().setFromObject(model).min.y-.55)<.001,'Engine nacelle must clear the apron');assert(calibration.bodyBounds.getSize(new THREE.Vector3()).x<4.5,'Fuselage selection must exclude wings');assert(calibration.bodyBounds.getSize(new THREE.Vector3()).z>cabin.length*.85,'Fuselage must span the cabin');
 console.log(`${cabin.code}: 6 grounded tyres, 3 attached struts, isolated fuselage verified`);
}
