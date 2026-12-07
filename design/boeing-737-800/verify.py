"""Audit actual evaluated Blender meshes, not object display dimensions."""
from pathlib import Path
import argparse, json, math, sys
import bpy, bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree
BASE=Path(__file__).resolve().parent

def verify_scene(spec):
 deps=bpy.context.evaluated_depsgraph_get();parts=[o for o in bpy.data.collections['Aircraft'].objects if o.type=='MESH'];points=[];triangles=0;failures=[];topology=[];tyres=[]
 eps=spec['quality']['merge_epsilon'];cz=spec['origin']['cg_above_ground'];wing_vertices=[];wing_faces=[];gear_vertices=[]
 for obj in parts:
  evaluated=obj.evaluated_get(deps);data=evaluated.to_mesh();data.calc_loop_triangles();triangles+=len(data.loop_triangles);world=[evaluated.matrix_world@v.co for v in data.vertices];points.extend(world)
  if obj.name.startswith(('Wing_','Flap_','Slat_','Krueger_','Aileron_','Spoiler_')) and 'Fairing' not in obj.name:
   offset=len(wing_vertices);wing_vertices.extend(world);wing_faces.extend(tuple(offset+i for i in f.vertices) for f in data.polygons)
  if obj.name.startswith(('Gear_L_','Gear_R_')):gear_vertices.extend(world)
  bm=bmesh.new();bm.from_mesh(data)
  bad_edges=sum(not e.is_manifold for e in bm.edges);bad_faces=sum(f.calc_area()<eps*eps for f in bm.faces)
  keys=set();duplicates=0
  for v in bm.verts:
   key=tuple(round(float(c)/eps) for c in v.co)
   if key in keys:duplicates+=1
   keys.add(key)
  volume=bm.calc_volume(signed=True);bm.free()
  if bad_edges or bad_faces or duplicates or volume<=0:failures.append(f'{obj.name}: edges={bad_edges}, zero faces={bad_faces}, duplicates={duplicates}, signed volume={volume:.9g}')
  topology.append({'name':obj.name,'vertices':len(data.vertices),'triangles':len(data.loop_triangles),'non_manifold_edges':bad_edges,'degenerate_faces':bad_faces,'duplicate_vertices':duplicates,'volume':volume,'uv':bool(data.uv_layers)})
  if not data.uv_layers:failures.append(obj.name+': missing UV map')
  if obj.get('ground_contact'):
   lo=[min(p[k] for p in world) for k in range(3)];hi=[max(p[k] for p in world) for k in range(3)];contact=lo[2]+cz
   tyres.append({'name':obj.name,'ground_error':contact,'centre':[(a+b)/2 for a,b in zip(lo,hi)]})
   if abs(contact)>.001:failures.append(obj.name+f': tyre not on ground ({contact:.5f}m)')
  evaluated.to_mesh_clear()
 lo=[min(p[k] for p in points) for k in range(3)];hi=[max(p[k] for p in points) for k in range(3)];dimensions={}
 for i,name in enumerate(['length','span','height']):
  actual=hi[i]-lo[i];target=spec['dimensions'][name];error=abs(actual-target)/target;dimensions[name]={'actual_m':actual,'target_m':target,'relative_error':error}
  if error>spec['quality']['dimension_tolerance']:failures.append(f'{name} outside 1% tolerance: {actual:.6f} vs {target}')
 if triangles>spec['quality']['triangle_budget']:failures.append(f'Triangle budget exceeded: {triangles}')
 if len(tyres)!=6:failures.append(f'Expected 6 tyres, got {len(tyres)}')
 wheel_centres={}
 for name in ['Nose','L','R']:
  pair=[t['centre'] for t in tyres if t['name'].startswith(f'Tyre_{name}_')];wheel_centres[name]=[sum(p[k] for p in pair)/len(pair) for k in range(3)]
 track=abs(wheel_centres['L'][1]-wheel_centres['R'][1]);base=abs(wheel_centres['Nose'][0]-(wheel_centres['L'][0]+wheel_centres['R'][0])/2)
 for key,actual in [('track',track),('wheelbase',base)]:
  if abs(actual-spec['gear'][key])>.001:failures.append(f'Gear {key} mismatch')
 counts={}
 for side,blanks in [('L','blank_indices_left'),('R','blank_indices_right')]:
  blades=[o for o in parts if o.name.startswith(f'FanBlade_{side}_')];windows=[o for o in parts if o.name.startswith(f'Window_{side}_')];counts[side]={'fan_blades':len(blades),'windows':len(windows)}
  if len(blades)!=spec['engines']['fan_blades']:failures.append(f'{side} fan blade count mismatch')
  if len(windows)!=spec['glazing']['candidate_count']-len(spec['glazing'][blanks]):failures.append(f'{side} window count mismatch')
 pivots=[]
 for o in bpy.data.collections['Aircraft'].objects:
  if 'hinge_axis_world' in o:
   if not o.children:failures.append(o.name+': hinge has no parts')
   axis=Vector(o['hinge_axis_world']);actual=(o.matrix_world.to_3x3()@Vector((0,0,1))).normalized()
   if actual.dot(axis)<.999:failures.append(o.name+': pivot axis mismatch')
   pivots.append(o.name)
 root=bpy.data.objects.get('Aircraft_CG')
 if root.location.length>eps:failures.append('CG root must remain at origin')
 features={}
 def check_feature(name,condition):
  features[name]=bool(condition)
  if not condition:failures.append('Checklist: '+name)
 tree=BVHTree.FromPolygons(wing_vertices,wing_faces);clearances=[]
 for p in gear_vertices:
  hit=tree.ray_cast(Vector((p.x,p.y,30)),Vector((0,0,-1)))[0]
  if hit is not None:clearances.append(p.z-hit.z)
 check_feature('main_gear_below_wing_upper_surface',bool(clearances) and max(clearances)<=.005)
 check_feature('nose_at_least_20_sections',root.get('nose_section_count',0)>=20)
 check_feature('six_cockpit_windows',len([o for o in parts if o.name.startswith('Cockpit_Glass_')])==6)
 check_feature('eight_door_exit_windows',len([o for o in parts if (o.name.startswith('Door_') or o.name.startswith('Exit_')) and o.name.endswith('_Glass')])==8)
 check_feature('glazing_recessed',all(o.get('recess_m',0)>0 for o in parts if o.name.startswith(('Window_L_','Window_R_','Cockpit_Glass_'))))
 for name in ['APU_Exhaust','Tail_White_Light','Radome_Seam','Wing_Root_Fairing_L','Wing_Root_Fairing_R','Fin_Root_Fairing','Stabilizer_Root_Fairing_L','Stabilizer_Root_Fairing_R']:
  check_feature(name,name in bpy.data.objects)
 for leg in ['Nose','L','R']:
  for component in ['Oleo','Lower_Cylinder','Piston','Torque_Upper','Torque_Lower','Hydraulic_Hose']:
   check_feature(f'{leg}_{component}',f'Gear_{leg}_{component}' in bpy.data.objects)
 check_feature('six_wheels_from_specs',len(tyres)==spec['gear']['nose_wheel_count']+2*spec['gear']['main_wheel_count'])
 painted=[o for o in parts if o.name.startswith(('Wing_','Flap_','Slat_','Krueger_','Engine_Pylon','Stabilizer_','Vertical_','Rudder','Elevator_'))]
 check_feature('painted_airframe_no_mirror_metal',all(m.node_tree.nodes.get('Principled BSDF').inputs['Metallic'].default_value==0 and .35<=m.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value<=.5 for o in painted for m in o.data.materials))
 check_feature('port_red_starboard_green',bpy.data.objects['Navigation_Light_L'].data.materials[0].name=='Nav_Red' and bpy.data.objects['Navigation_Light_R'].data.materials[0].name=='Nav_Green')
 check_feature('white_tail_light',bpy.data.objects['Tail_White_Light'].data.materials[0].name=='Lamp_White')
 red_parts=[o.name for o in parts if any(m.name=='Nav_Red' for m in o.data.materials)]
 check_feature('red_only_port_and_beacons',all(n=='Navigation_Light_L' or n.startswith('Beacon_') for n in red_parts))
 return {'passed':not failures,'failures':failures,'dimensions':dimensions,'bounds':{'min':lo,'max':hi},'triangles':triangles,'triangle_budget':spec['quality']['triangle_budget'],'mesh_count':len(parts),'gear_wing_check':{'checked_vertices':len(clearances),'max_protrusion_m':max(clearances,default=0)},'checklist_features':features,'topology':topology,'tyres':tyres,'gear':{'track':track,'wheelbase':base},'counts':counts,'animation_pivots':pivots,'accuracy_scope':'Dimension checks validate overall size, not proprietary loft/CG/window configuration accuracy. Topology checks are per closed part, not a watertight union of the assembly.'}

if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--blend',default=str(BASE/'export/B737-800.blend'));p.add_argument('--specs',default=str(BASE/'specs.yaml'));p.add_argument('--report',default=str(BASE/'export/verification.json'))
 args=p.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
 bpy.ops.wm.open_mainfile(filepath=str(Path(args.blend).resolve()))
 spec_path=Path(args.specs)
 assert bpy.context.scene.get('build_specs_sha256')==__import__('hashlib').sha256(spec_path.read_bytes()).hexdigest(), 'Saved blend was built from different specs; rebuild before verification'
 report=verify_scene(json.loads(spec_path.read_text()));report['specs_sha256']=bpy.context.scene['build_specs_sha256'];Path(args.report).write_text(json.dumps(report,indent=2))
 print(json.dumps({k:v for k,v in report.items() if k!='topology'},indent=2));assert report['passed'],report['failures']
