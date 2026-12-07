import assert from 'node:assert/strict';
import * as THREE from '../frontend/node_modules/three/build/three.module.js';
import {addCabinDetails} from '../frontend/src/aircraftDetails.ts';
for(const id of [101,102,103,104]){
 const cabin=await (await fetch(`http://127.0.0.1:8000/api/flights/${id}/seats`)).json();
 const root=new THREE.Group();
 const floor=3.75,start=-cabin.length*.3,pitch=cabin.length*.62/(cabin.rows-1),width=cabin.columns.length===4?2.65:3.5;
 const {details,sideDetails}=addCabinDetails(root,cabin,floor,start,pitch,width);const bounds=new THREE.Box3().setFromObject(details);
 assert(bounds.min.y>=floor-.001);assert(bounds.max.x<width/2+.2&&bounds.min.x>-width/2-.2,'Cabin fittings must stay within the cutaway shell');
 assert.equal(sideDetails.filter(g=>g.name==='overhead-bin').length,Math.ceil(cabin.rows/2)*2);
 console.log(`${cabin.code}: cabin fittings within the cutaway dimensions`);
}
