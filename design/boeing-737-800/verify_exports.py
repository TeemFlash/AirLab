"""Independent GLB coordinate audit and FBX re-import scale check."""
import bpy, json, struct, sys
from pathlib import Path
import numpy as np
from mathutils import Vector, Quaternion, Matrix
BASE=Path(__file__).resolve().parent
S=json.loads((BASE/'specs.yaml').read_text());expected=[S['dimensions'][k] for k in ['length','span','height']]
blob=(BASE/'export/B737-800.glb').read_bytes();magic,version,total=struct.unpack_from('<4sII',blob);assert magic==b'glTF' and version==2 and total==len(blob)
offset=12;doc=None;binary=None
while offset<len(blob):
 size,kind=struct.unpack_from('<I4s',blob,offset);data=blob[offset+8:offset+8+size]
 if kind==b'JSON':doc=json.loads(data)
 if kind==b'BIN\x00':binary=data
 offset+=8+size
assert doc and binary

def positions(index):
 a=doc['accessors'][index];v=doc['bufferViews'][a['bufferView']];assert a['componentType']==5126 and a['type']=='VEC3'
 start=v.get('byteOffset',0)+a.get('byteOffset',0);stride=v.get('byteStride',12)
 return np.ndarray((a['count'],3),dtype='<f4',buffer=binary,offset=start,strides=(stride,4)).copy()

def transform(n):
 if 'matrix' in n:return np.array(n['matrix']).reshape((4,4),order='F')
 t=Matrix.Translation(Vector(n.get('translation',[0,0,0])));q=n.get('rotation',[0,0,0,1]);r=Quaternion((q[3],q[0],q[1],q[2])).to_matrix().to_4x4();scale=Matrix.Diagonal(Vector([*n.get('scale',[1,1,1]),1]));return np.array(t@r@scale)
points=[]
def visit(index,parent):
 n=doc['nodes'][index];world=parent@transform(n)
 if 'mesh' in n:
  for prim in doc['meshes'][n['mesh']]['primitives']:
   p=positions(prim['attributes']['POSITION']);points.append((np.column_stack((p,np.ones(len(p))))@world.T)[:,:3])
 for child in n.get('children',[]):visit(child,world)
for index in doc['scenes'][doc.get('scene',0)]['nodes']:visit(index,np.eye(4))
p=np.vstack(points);glb_dimensions=p.max(axis=0)-p.min(axis=0)
assert np.allclose(glb_dimensions,expected,rtol=.01),('GLB units/axes mismatch',glb_dimensions,expected)
assert (BASE/'export/B737-800.blend').read_bytes()[:7]==b'BLENDER'
assert (BASE/'export/B737-800.fbx').read_bytes().startswith(b'Kaydara FBX Binary')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=str(BASE/'export/B737-800.fbx'))
points=[o.matrix_world@v.co for o in bpy.context.scene.objects if o.type=='MESH' for v in o.data.vertices]
fbx_dimensions=[max(p[k] for p in points)-min(p[k] for p in points) for k in range(3)]
assert np.allclose(fbx_dimensions,expected,rtol=.01),('FBX units/axes mismatch',fbx_dimensions,expected)
report={'passed':True,'axis_order':['X length','Y span','Z height'],'expected_m':expected,'glb_raw_dimensions_m':glb_dimensions.tolist(),'fbx_reimport_dimensions_m':fbx_dimensions,'glb_note':'export_yup=False intentionally retains requested Z-up coordinates; set export_yup=True for conventional glTF Y-up consumers.'}
(BASE/'export/roundtrip.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
