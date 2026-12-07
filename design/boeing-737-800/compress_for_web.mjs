// Web compression of the B737-800 GLB (meshopt + simplification). Needs frontend/node_modules/meshoptimizer.
// Usage: node compress_for_web.mjs export/B737-800.glb ../../frontend/public/models/hero-b737.glb 0.45
import fs from 'node:fs';
const M='/home/sam/Documents/UNi/Web/Lab /5/AirLab/frontend/node_modules/meshoptimizer/';
const {MeshoptEncoder:E}=await import(M+'meshopt_encoder.js');
const {MeshoptSimplifier:S}=await import(M+'meshopt_simplifier.js');
await E.ready;await S.ready;
const [,,inp,outp,ratioArg]=process.argv, ratio=parseFloat(ratioArg||'.45');
const d=fs.readFileSync(inp);
const jl=d.readUInt32LE(12),j=JSON.parse(d.subarray(20,20+jl).toString());
const bin=d.subarray(20+jl+8);
const acc=j.accessors,bv=j.bufferViews;
const sizes={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4},nc={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
function read(ai,Type){const a=acc[ai],v=bv[a.bufferView],n=nc[a.type],bytes=sizes[a.componentType],stride=v.byteStride||n*bytes;
  const base=bin.byteOffset+(v.byteOffset||0)+(a.byteOffset||0);const out=new Type(a.count*n);
  const dv=new DataView(bin.buffer,base,Math.max(0,a.count*stride));
  for(let i=0;i<a.count;i++)for(let k=0;k<n;k++){const o=i*stride+k*bytes;out[i*n+k]=a.componentType===5126?dv.getFloat32(o,true):a.componentType===5123?dv.getUint16(o,true):dv.getUint32(o,true);}return out;}
const chunks=[];let off=0,fb=0;const newViews=[],newAcc=[];
const pad=n=>(4-n%4)%4;
function push(buf){const o=off;chunks.push(Buffer.from(buf),Buffer.alloc(pad(buf.length)));off+=buf.length+pad(buf.length);return o;}
function addView(raw,comp,count,stride,mode,filter){const o=push(comp);newViews.push({buffer:1,byteOffset:fb,byteLength:raw,byteStride:mode==='TRIANGLES'?undefined:stride,extensions:{EXT_meshopt_compression:{buffer:0,byteOffset:o,byteLength:comp.length,byteStride:stride,count,mode,...(filter?{filter}:{})}}});fb+=raw+pad(raw);return newViews.length-1;}
const cache=new Map();let trisIn=0,trisOut=0;
function handle(p){
  const key=[p.attributes.POSITION,p.attributes.NORMAL,p.attributes.TEXCOORD_0,p.indices].join('|');
  if(cache.has(key))return cache.get(key);
  let idx=read(p.indices,Uint32Array),pos=read(p.attributes.POSITION,Float32Array),nor=p.attributes.NORMAL!==undefined?read(p.attributes.NORMAL,Float32Array):null,uv=p.attributes.TEXCOORD_0!==undefined?read(p.attributes.TEXCOORD_0,Float32Array):null;
  trisIn+=idx.length/3;
  if(idx.length>900){const target=Math.max(450,Math.floor(idx.length*ratio/3)*3);[idx]=S.simplify(idx,pos,3,target,.02,['LockBorder']);}
  const keep=new Uint32Array(idx);const [remap,unique]=S.compactMesh(keep);idx=keep;
  const sel=(arr,n)=>{const o=new Float32Array(unique*n);for(let i=0;i<remap.length;i++){const r=remap[i];if(r!==0xffffffff&&r<unique)for(let k=0;k<n;k++)o[r*n+k]=arr[i*n+k];}return o;};
  pos=sel(pos,3);if(nor)nor=sel(nor,3);if(uv)uv=sel(uv,2);
  const [rm2,u2]=E.reorderMesh(idx,true,false);
  const re=(arr,n)=>{const o=new Float32Array(u2*n);for(let i=0;i<rm2.length;i++){const r=rm2[i];if(r!==0xffffffff&&r<u2)for(let k=0;k<n;k++)o[r*n+k]=arr[i*n+k];}return o;};
  pos=re(pos,3);if(nor)nor=re(nor,3);if(uv)uv=re(uv,2);
  trisOut+=idx.length/3;const count=u2,res={attributes:{}};
  // indices
  const wide=count>65535,ib=wide?new Uint8Array(idx.buffer,idx.byteOffset,idx.byteLength):new Uint8Array(new Uint16Array(idx).buffer);
  const iv=addView(ib.length,E.encodeGltfBuffer(ib,idx.length,wide?4:2,'TRIANGLES'),idx.length,wide?4:2,'TRIANGLES');
  newAcc.push({bufferView:iv,componentType:wide?5125:5123,count:idx.length,type:'SCALAR'});res.indices=newAcc.length-1;
  // position
  const mn=[1e30,1e30,1e30],mx=[-1e30,-1e30,-1e30];for(let i=0;i<count;i++)for(let k=0;k<3;k++){mn[k]=Math.min(mn[k],pos[i*3+k]);mx[k]=Math.max(mx[k],pos[i*3+k]);}
  const pf=E.encodeFilterExp(pos,count,12,14);
  const pv=addView(count*12,E.encodeGltfBuffer(pf,count,12,'ATTRIBUTES'),count,12,'ATTRIBUTES','EXPONENTIAL');
  newAcc.push({bufferView:pv,componentType:5126,count,type:'VEC3',min:mn,max:mx});res.attributes.POSITION=newAcc.length-1;
  if(nor){const n4=new Float32Array(count*4);for(let i=0;i<count;i++){n4.set(nor.subarray(i*3,i*3+3),i*4);}
    const nf=E.encodeFilterOct(n4,count,4,8);const nv=addView(count*4,E.encodeGltfBuffer(nf,count,4,'ATTRIBUTES'),count,4,'ATTRIBUTES','OCTAHEDRAL');
    newAcc.push({bufferView:nv,componentType:5120,normalized:true,count,type:'VEC3'});res.attributes.NORMAL=newAcc.length-1;}
  if(uv){const uf=E.encodeFilterExp(uv,count,8,12);const uvw=addView(count*8,E.encodeGltfBuffer(uf,count,8,'ATTRIBUTES'),count,8,'ATTRIBUTES','EXPONENTIAL');
    newAcc.push({bufferView:uvw,componentType:5126,count,type:'VEC2'});res.attributes.TEXCOORD_0=newAcc.length-1;}
  cache.set(key,res);return res;
}
for(const m of j.meshes)for(const p of m.primitives){if((p.mode??4)!==4)throw new Error('mode');const r=handle(p);p.attributes=r.attributes;p.indices=r.indices;}
// images
for(const im of j.images||[]){const v=bv[im.bufferView];const raw=bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength);const o=push(raw);newViews.push({buffer:0,byteOffset:o,byteLength:raw.length});im.bufferView=newViews.length-1;}
j.accessors=newAcc;j.bufferViews=newViews.map(v=>JSON.parse(JSON.stringify(v)));
j.buffers=[{byteLength:off},{byteLength:fb,extensions:{EXT_meshopt_compression:{fallback:true}}}];
j.extensionsUsed=[...new Set([...(j.extensionsUsed||[]),'EXT_meshopt_compression','KHR_mesh_quantization'])];
j.extensionsRequired=['EXT_meshopt_compression','KHR_mesh_quantization'];
const body=Buffer.concat(chunks);let js=Buffer.from(JSON.stringify(j));js=Buffer.concat([js,Buffer.alloc(pad(js.length),0x20)]);
const head=Buffer.alloc(12);head.write('glTF');head.writeUInt32LE(2,4);head.writeUInt32LE(12+8+js.length+8+body.length,8);
const jh=Buffer.alloc(8);jh.writeUInt32LE(js.length);jh.write('JSON',4);const bh=Buffer.alloc(8);bh.writeUInt32LE(body.length);bh.write('BIN\0',4);
fs.writeFileSync(outp,Buffer.concat([head,jh,js,bh,body]));
console.log('tris',trisIn,'->',trisOut,'size',(fs.statSync(outp).size/1e6).toFixed(2)+' MB');
