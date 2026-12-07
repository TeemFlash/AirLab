"""Boeing 737-800 study asset. Run with Blender 4.5 LTS, not system Python."""
from pathlib import Path
import sys, json, math, argparse, time
import bpy, bmesh, numpy as np
from mathutils import Vector, Matrix

BASE=Path(__file__).resolve().parent
parser=argparse.ArgumentParser()
parser.add_argument('--specs',default=str(BASE/'specs.yaml'))
parser.add_argument('--no-renders',action='store_true')
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
S=json.loads(Path(args.specs).read_text())  # JSON is a YAML 1.2 subset; no external YAML dependency.
for directory in ['export','renders','export/textures']: (BASE/directory).mkdir(exist_ok=True,parents=True)
D=S['dimensions']; F=S['fuselage']; W=S['wing']; T=S['tail']; E=S['engines']; G=S['gear']; Q=S['quality']; R=S['render']
CG=S['origin']['cg_from_nose']; CZ=S['origin']['cg_above_ground']; TAU=math.tau
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
scene=bpy.context.scene;scene.unit_settings.system='METRIC';scene.unit_settings.scale_length=1
bpy.context.preferences.filepaths.save_version=0
asset=bpy.data.collections.new('Aircraft');scene.collection.children.link(asset)
studio=bpy.data.collections.new('Studio');scene.collection.children.link(studio)
root=bpy.data.objects.new('Aircraft_CG',None);asset.objects.link(root)
root['axes']=S['identity']['axes'];root['origin_status']=S['origin']['status'];root['specs']=json.dumps(S)
root['source']='Original procedural reconstruction; source dimensions and assumptions in specs.yaml'

def P(s,y,z):return Vector((CG-s,y,z-CZ))
def link(obj):
 for c in list(obj.users_collection):c.objects.unlink(obj)
 asset.objects.link(obj);obj.parent=root;obj['aircraft_part']=True
 return obj

def uv_planar(mesh):
 layer=mesh.uv_layers.new(name='UVMap');v=mesh.vertices
 if not v:return
 lo=Vector(tuple(min(a.co[k] for a in v) for k in range(3)));hi=Vector(tuple(max(a.co[k] for a in v) for k in range(3)))
 for face in mesh.polygons:
  axes=sorted(range(3),key=lambda k:abs(face.normal[k]))[:2]
  for li in face.loop_indices:
   co=v[mesh.loops[li].vertex_index].co
   layer.data[li].uv=tuple((co[k]-lo[k])/max(hi[k]-lo[k],1e-6) for k in axes)

def finish(obj,material,smooth=True,uv=True):
 link(obj)
 if material:obj.data.materials.append(material)
 bm=bmesh.new();bm.from_mesh(obj.data)
 bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=Q['merge_epsilon'])
 bmesh.ops.dissolve_degenerate(bm,edges=list(bm.edges),dist=Q['merge_epsilon'])
 bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
 if bm.calc_volume(signed=True)<0:bmesh.ops.reverse_faces(bm,faces=list(bm.faces))
 bm.to_mesh(obj.data);bm.free();obj.data.update()
 for f in obj.data.polygons:f.use_smooth=smooth
 if uv and not obj.data.uv_layers:uv_planar(obj.data)
 return obj

def mesh(name,verts,faces,material,smooth=True):
 data=bpy.data.meshes.new(name);data.from_pydata(verts,[],faces);data.update()
 return finish(bpy.data.objects.new(name,data),material,smooth)

def box(name,loc,size,mat,bevel=0):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=name;o.scale=size
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 finish(o,mat,False)
 if bevel:
  mod=o.modifiers.new('Edge_Radius','BEVEL');mod.width=bevel;mod.segments=Q['bevel_segments']
 return o

def rod(name,a,b,r,mat,vertices=16):
 a,b=Vector(a),Vector(b);delta=b-a
 bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=r,depth=delta.length,location=(a+b)/2)
 o=bpy.context.object;o.name=name;o.rotation_mode='QUATERNION';o.rotation_quaternion=delta.to_track_quat('Z','Y')
 return finish(o,mat)

def sphere(name,loc,scale,mat,segments=20,rings=10):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=segments,ring_count=rings,radius=1,location=loc)
 o=bpy.context.object;o.name=name;o.scale=scale;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 return finish(o,mat)

def curve(name,points,r,mat,cyclic=False):
 data=bpy.data.curves.new(name,'CURVE');data.dimensions='3D';data.resolution_u=1;data.bevel_depth=r;data.bevel_resolution=1;data.use_fill_caps=True
 sp=data.splines.new('POLY');sp.points.add(len(points)-1)
 for a,p in zip(sp.points,points):a.co=(*p,1)
 sp.use_cyclic_u=cyclic
 o=bpy.data.objects.new(name,data);asset.objects.link(o);bpy.context.view_layer.objects.active=o;o.select_set(True)
 for other in bpy.context.selected_objects:
  if other!=o:other.select_set(False)
 bpy.ops.object.convert(target='MESH');return finish(bpy.context.object,mat)

def pivot(obj,name,point,axis):
 e=bpy.data.objects.new(name,None);asset.objects.link(e);e.parent=root;e.location=point;e.rotation_mode='QUATERNION';e.rotation_quaternion=Vector(axis).normalized().to_track_quat('Z','Y');e.empty_display_size=.25
 bpy.context.view_layer.update();world=obj.matrix_world.copy();obj.parent=e;obj.matrix_world=world
 e['hinge_axis_world']=list(Vector(axis).normalized());e['neutral_rotation']=list(e.rotation_quaternion)
 return e

def material(name,col,rough=.3,metal=0,transmission=0,emission=0):
 m=bpy.data.materials.new(name);m.diffuse_color=col;m.use_nodes=True
 bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=col;bs.inputs['Metallic'].default_value=metal;bs.inputs['Roughness'].default_value=rough;bs.inputs['Transmission Weight'].default_value=transmission
 if emission:bs.inputs['Emission Color'].default_value=col;bs.inputs['Emission Strength'].default_value=emission
 return m
M=S['materials']
paint=material('Paint_Pearl',M['paint'],M['paint_roughness']);navy=material('Zhumak_Navy',M['navy'],M['paint_roughness'])
alloy=material('Brushed_Aluminium',M['alloy'],M['metal_roughness'],.85);chrome=material('Hydraulic_Chrome',M['alloy'],.13,.95)
darkmetal=material('Titanium_Dark',M['dark_alloy'],.3,.75);rubber=material('Tyre_Rubber',M['rubber'],M['rubber_roughness'])
glass=material('Cockpit_Glass',M['glass'],M['glass_roughness'],0,.12)
seam=material('Gaskets',(.055,.069,.08,1),.65)
lights={k:material(k,c,.2,.1,0,3) for k,c in {'Nav_Red':(1,.02,.02,1),'Nav_Green':(.02,.9,.15,1),'Lamp_White':(.88,.95,1,1)}.items()}

def save_image(name,pixels):
 h,w,_=pixels.shape;im=bpy.data.images.new(name,w,h,alpha=True);im.pixels.foreach_set(pixels.astype(np.float32).ravel());im.filepath_raw=str(BASE/'export/textures'/f'{name}.png');im.file_format='PNG';im.save();im.pack();return im
# A small normal map represents seams/rivets without thousands of geometry objects.
tw,th=M['texture_width'],M['texture_height'];u,v=np.meshgrid(np.arange(tw),np.arange(th));period=tw*F['panel_spacing']/D['fuselage_length']
height=np.ones((th,tw),dtype=np.float32)*.5
height[np.minimum(u%period,period-u%period)<.7]=.35
height[(v%(th/12))<.7]=.35
rivets=((u%period-2.5)**2+(v%10-5)**2)<1.0;height[rivets]=.62
gy,gx=np.gradient(height);norm=np.dstack((-gx*2,-gy*2,np.ones_like(height)));norm/=np.linalg.norm(norm,axis=2)[...,None]
normal=save_image('Panel_Rivet_Normal',np.dstack((norm*.5+.5,np.ones_like(height))))
normal.colorspace_settings.name='Non-Color'
nodes=paint.node_tree.nodes;tex=nodes.new('ShaderNodeTexImage');tex.image=normal;normalnode=nodes.new('ShaderNodeNormalMap');normalnode.inputs['Strength'].default_value=M['panel_bump_strength'];paint.node_tree.links.new(tex.outputs['Color'],normalnode.inputs['Color']);paint.node_tree.links.new(normalnode.outputs['Normal'],nodes.get('Principled BSDF').inputs['Normal'])

def section(s):
 # Monotone cubic Hermite loft avoids flat-tangent bulges at every frame.
 rows=F['stations'];xs=[a[0] for a in rows];out=[]
 for k in [1,2,3]:
  ys=[a[k] for a in rows];h=[b-a for a,b in zip(xs,xs[1:])];d=[(b-a)/v for a,b,v in zip(ys,ys[1:],h)]
  slopes=[d[0]]
  for i in range(1,len(xs)-1):
   if d[i-1]*d[i]<=0:slopes.append(0)
   else:
    w1=2*h[i]+h[i-1];w2=h[i]+2*h[i-1];slopes.append((w1+w2)/(w1/d[i-1]+w2/d[i]))
  slopes.append(d[-1])
  i=next((i for i in range(len(xs)-1) if s<=xs[i+1]),len(xs)-2);t=max(0,min(1,(s-xs[i])/h[i]))
  out.append((2*t**3-3*t*t+1)*ys[i]+(t**3-2*t*t+t)*h[i]*slopes[i]+(-2*t**3+3*t*t)*ys[i+1]+(t**3-t*t)*h[i]*slopes[i+1])
 return tuple(out)

def skin(s,z,side,offset=0):
 ry,rz,dz=section(s);ry*=D['fuselage_width']/2;rz*=F['radius_vertical'];q=(z-F['centre_height']-dz)/max(rz,.001)
 if abs(q)>=1:raise ValueError(f'Surface request outside hull at station {s}, height {z}')
 return P(s,side*(ry*math.sqrt(1-q*q)**(F['lower_lobe_exponent'] if q<0 else 1)+offset),z)

# Loft rings, including one true vertex at each pole.
def fuselage():
 verts=[P(0,0,F['centre_height']+F['stations'][0][3])];n=F['radial_segments'];steps=F['longitudinal_steps']
 stations=np.concatenate((np.linspace(0,F['nose_length'],F['nose_sections']+1),np.linspace(F['nose_length'],D['fuselage_length'],steps-F['nose_sections']+1)[1:]));root['nose_section_count']=F['nose_sections']
 for s in stations[1:]:
  ry,rz,dz=section(float(s))
  for i in range(n):
   a=TAU*i/n;verts.append(P(s,ry*D['fuselage_width']/2*math.copysign(abs(math.cos(a))**(F['lower_lobe_exponent'] if math.sin(a)<0 else 1),math.cos(a)),F['centre_height']+dz+rz*F['radius_vertical']*math.sin(a)))
 verts.append(P(D['fuselage_length'],0,F['centre_height']+F['stations'][-1][3]));faces=[]
 for i in range(n):faces.append((0,1+i,1+(i+1)%n))
 for j in range(steps-1):
  a=1+j*n;b=a+n
  for i in range(n):k=(i+1)%n;faces.append((a+i,b+i,b+k,a+k))
 end=len(verts)-1;last=1+(steps-1)*n
 for i in range(n):faces.append((last+i,end,last+(i+1)%n))
 o=mesh('Fuselage',verts,faces,paint)
 layer=o.data.uv_layers.active
 for f in o.data.polygons:
  vals=[]
  for li in f.loop_indices:
   p=o.data.vertices[o.data.loops[li].vertex_index].co;s=CG-p.x;ry,rz,dz=section(s);a=(math.atan2((p.z+CZ-F['centre_height']-dz)/max(rz*F['radius_vertical'],1e-6),p.y/max(ry*D['fuselage_width']/2,1e-6))/TAU)%1
   vals.append((li,s/D['fuselage_length'],a))
  wrap=max(a[2] for a in vals)-min(a[2] for a in vals)>.5
  for li,u,v in vals:layer.data[li].uv=(u,v+1 if wrap and v<.5 else v)
 return o
hull=fuselage()

def hole(name,size,station,height):
 cutter=box(name,P(station,0,height),size,None)
 mod=hull.modifiers.new(name,'BOOLEAN');mod.operation='DIFFERENCE';mod.solver='EXACT';mod.object=cutter
 bpy.context.view_layer.objects.active=hull;bpy.ops.object.modifier_apply(modifier=mod.name);bpy.data.objects.remove(cutter,do_unlink=True)
 # A painted closed pocket is cut into the solid loft, rather than a black patch on its surface.
hole('Nose_Well_Cutter',G['bay_nose_size'],G['nose_station'],G['bay_nose_height'])
for side in [-1,1]:
 centre=P(G['nose_station']+G['wheelbase'],side*G['main_well_offset'],G['bay_main_height']);cutter=rod('Main_Well_Cutter',centre-Vector((0,0,.5)),centre+Vector((0,0,.5)),G['main_well_radius'],None,64)
 mod=hull.modifiers.new('Main_Wheel_Well','BOOLEAN');mod.operation='DIFFERENCE';mod.solver='EXACT';mod.object=cutter;bpy.context.view_layer.objects.active=hull;bpy.ops.object.modifier_apply(modifier=mod.name);bpy.data.objects.remove(cutter,do_unlink=True)

def rounded_outline(s,z,w,h,r,steps=6):
 points=[]
 for cx,cz,angle in [(s+w/2-r,z+h/2-r,0),(s-w/2+r,z+h/2-r,90),(s-w/2+r,z-h/2+r,180),(s+w/2-r,z-h/2+r,270)]:
  for i in range(steps+1):
   a=math.radians(angle+90*i/steps);points.append((cx+r*math.cos(a),cz+r*math.sin(a)))
 return points

def dense_outline(outline):
 result=[]
 for a,b in zip(outline,outline[1:]+outline[:1]):
  count=max(1,math.ceil(math.dist(a,b)/F['panel_edge_step']))
  result.extend((a[0]+(b[0]-a[0])*i/count,a[1]+(b[1]-a[1])*i/count) for i in range(count))
 return result

def hull_panel(name,outline,side,mat,depth=None,offset=None):
 if depth is None:depth=F['panel_depth']
 if offset is None:offset=F['skin_offset']
 outline=dense_outline(outline);n=len(outline);rings=F['panel_radial_steps']
 cs=sum(s for s,z in outline)/n;cz=sum(z for s,z in outline)/n
 verts=[];faces=[];layer_size=1+rings*n
 # Curved concentric patches follow the hull; one large triangle fan crossed the shell.
 for layer,d in enumerate([offset+depth,offset]):
  base=len(verts);verts.append(skin(cs,cz,side,d))
  for ring in range(1,rings+1):
   f=ring/rings;verts.extend(skin(cs+(s-cs)*f,cz+(z-cz)*f,side,d) for s,z in outline)
  for i in range(n):faces.append((base,base+1+i,base+1+(i+1)%n))
  for ring in range(rings-1):
   a=base+1+ring*n;b=a+n
   for i in range(n):j=(i+1)%n;faces.append((a+i,b+i,b+j,a+j))
 a=1+(rings-1)*n;b=a+layer_size
 for i in range(n):j=(i+1)%n;faces.append((a+i,a+j,b+j,b+i))
 return mesh(name,verts,faces,mat,True)

def recess(name,outline,side,mat,target=hull,depth=None):
 if depth is None:depth=F['window_recess']
 cutter=hull_panel(name+'_Pocket_Cutter',outline,side,None,F['window_pocket']+.04,-F['window_pocket'])
 mod=target.modifiers.new(name+'_Recess','BOOLEAN');mod.operation='DIFFERENCE';mod.solver='EXACT';mod.object=cutter
 bpy.context.view_layer.objects.active=target;bpy.ops.object.modifier_apply(modifier=mod.name);bpy.data.objects.remove(cutter,do_unlink=True)
 o=hull_panel(name,outline,side,mat,.009,-depth-.009);o['recess_m']=depth
 return o

for side,tag in [(1,'L'),(-1,'R')]:
 for i,coords in enumerate(S['glazing']['cockpit_panels']):
  o=recess(f'Cockpit_Glass_{tag}_{i+1}',coords,side,glass)
  curve(f'Cockpit_Frame_{tag}_{i+1}',[skin(s,z,side,F['frame_offset']) for s,z in dense_outline(coords)],F['frame_radius'],paint,True)

# Studio objects are deliberately excluded from exports and measurements.
def studio_link(o):
 for c in list(o.users_collection):c.objects.unlink(o)
 studio.objects.link(o)
scene.render.engine=R['engine'];scene.cycles.device='CPU';scene.cycles.samples=R['samples'];scene.cycles.use_denoising=True;scene.render.threads_mode='FIXED';scene.render.threads=R['threads']
scene.render.resolution_percentage=100;scene.render.image_settings.file_format='PNG';scene.world.use_nodes=True;scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.7,.79,.9,1);scene.world.node_tree.nodes['Background'].inputs[1].default_value=R['world_strength']
scene.view_settings.view_transform='AgX'
bpy.ops.mesh.primitive_plane_add(size=R['ground_size'],location=(0,0,-CZ-R['ground_offset']));floor=bpy.context.object;floor.name='Studio_Ground';studio_link(floor);floor.data.materials.append(material('Studio_Matte',R['ground_colour'],.8))
for i,(pos,power,size) in enumerate(R['lights']):
 data=bpy.data.lights.new(f'Softbox_{i}','AREA');data.energy=power;data.shape='DISK';data.size=size;o=bpy.data.objects.new(data.name,data);studio.objects.link(o);o.location=pos;o.rotation_euler=(Vector((0,0,0))-o.location).to_track_quat('-Z','Y').to_euler()
data=bpy.data.cameras.new('Camera');cam=bpy.data.objects.new('Camera',data);studio.objects.link(cam);scene.camera=cam;data.lens=R['camera_focal_length'];data.clip_end=R['camera_clip_end']

def camera_view(view):
 data.type='PERSP';target=Vector((0,0,0))
 if view in ['side','top','front']:target=Vector((CG-D['length']/2,0,D['height']/2-CZ))
 if view=='side':pos=target+Vector((0,-D['length']*2,0));data.type='ORTHO';data.ortho_scale=D['length']*R['ortho_margin']
 elif view=='top':pos=target+Vector((0,0,D['length']*2));data.type='ORTHO';data.ortho_scale=max(D['span'],D['length']*R['width']/R['height'])*R['ortho_margin']
 elif view=='front':pos=target+Vector((D['length']*2,0,0));data.type='ORTHO';data.ortho_scale=D['span']*R['ortho_margin']
 else:
  pos=Vector(R['views'][view]);
  if view=='gear_detail':target=P(G['nose_station']+G['wheelbase'],-G['track']/2,1);pos=target+Vector(R['views'][view])
 cam.location=pos;cam.rotation_euler=(target-pos).to_track_quat('-Z','Y').to_euler()
 if view=='top':cam.rotation_euler=(0,0,-math.pi/2)  # X forward points to the top of the image.

def bounds():
 deps=bpy.context.evaluated_depsgraph_get();pts=[]
 for o in asset.objects:
  if o.type=='MESH':
   e=o.evaluated_get(deps);pts.extend(e.matrix_world@Vector(c) for c in e.bound_box)
 return [min(p[k] for p in pts) for k in range(3)],[max(p[k] for p in pts) for k in range(3)]

stages=[]
def stage(name,checks):
 bpy.context.view_layer.update();lo,hi=bounds();checks={k:dict(actual=a,target=b,error=abs(a-b)/b) for k,(a,b) in checks.items()}
 if any(v['error']>Q['dimension_tolerance'] for v in checks.values()):raise AssertionError((name,checks))
 stages.append({'stage':name,'bounds':[lo,hi],'checks':checks});(BASE/'renders/stages.json').write_text(json.dumps(stages,indent=2))
 if not args.no_renders:
  camera_view('front_three_quarter');scene.render.resolution_x=R['stage_width'];scene.render.resolution_y=R['stage_height'];scene.render.filepath=str(BASE/'renders'/f'stage_{name}.png');bpy.ops.render.render(write_still=True)
 print('STAGE COMPLETE',name,flush=True)
lo,hi=bounds();stage('01_fuselage',{'fuselage_length':(hi[0]-lo[0],D['fuselage_length']),'fuselage_width':(hi[1]-lo[1],D['fuselage_width'])})

# NACA surrogate is explicitly documented; not a reverse-engineered Boeing wing section.
def naca(u,t,m=0,p=.4):
 yt=5*t*(.2969*math.sqrt(max(u,0))-.1260*u-.3516*u*u+.2843*u**3-.1036*u**4)
 yc=m/p**2*(2*p*u-u*u) if u<p else m/(1-p)**2*((1-2*p)+2*p*u-u*u)
 return yc,yt

raw=W['stations'];area=sum((a[1]+b[1])*(b[0]-a[0]) for a,b in zip(raw,raw[1:]));factor=W['area']/area if W['normalize_chords_to_area'] else 1
wing_sections=[(y,c*factor) for y,c in raw]
root['wing_projected_area']=area*factor

def interp(points,x):
 for a,b in zip(points,points[1:]):
  if x<=b[0]:return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])
 return points[-1][1]

def wing_point(y,u,upper,side):
 f=y/(D['span']/2);c=interp(wing_sections,y);yc,yt=naca(u,W['thickness_root']*(1-f)+W['thickness_tip']*f,W['camber'],W['camber_position']);a=math.radians(W['incidence_root_deg']*(1-f)+W['incidence_tip_deg']*f)
 quarter=W['root_quarter_station']+math.tan(math.radians(W['quarter_chord_sweep_deg']))*y
 dx=(.25-u)*c;z=(yc+upper*yt)*c
 return P(quarter-(dx*math.cos(a)-z*math.sin(a)),side*y,W['root_height']+math.tan(math.radians(W['dihedral_deg']))*y+dx*math.sin(a)+z*math.cos(a))

def foil_piece(name,point,v0,v1,u0,u1,mat,steps=12):
 n=W['chord_samples'];us=[u0+(u1-u0)*(1-math.cos(math.pi*i/n))/2 for i in range(n+1)];loop=[(u,1) for u in us]+[(u,-1) for u in us[::-1]];ring=len(loop);verts=[]
 for j in range(steps+1):
  v=v0+(v1-v0)*j/steps
  verts.extend(point(v,u,up) for u,up in loop)
 faces=[]
 for j in range(steps):
  for i in range(ring):k=(i+1)%ring;faces.append((j*ring+i,(j+1)*ring+i,(j+1)*ring+k,j*ring+k))
 faces.extend([tuple(range(ring))[::-1],tuple(steps*ring+i for i in range(ring))]);o=mesh(name,verts,faces,mat)
 for face in o.data.polygons:
  if len(face.vertices)>4:face.use_smooth=False
 return o

for side,tag in [(1,'L'),(-1,'R')]:
 wp=lambda y,u,up:wing_point(y,u,up,side);half=D['span']/2;g=W['gap_fraction'];le=W['leading_edge_fraction'];hinge=W['trailing_hinge_fraction']
 foil_piece(f'Wing_{tag}',wp,0,half,le+g,hinge-g,paint,W['span_samples'])
 foil_piece(f'Wing_Root_LE_{tag}',wp,0,W['leading_breaks'][0],0,le,paint,6)
 for i,(a,b) in enumerate(zip(W['leading_breaks'],W['leading_breaks'][1:])):
  kind='Krueger' if i<3 else 'Slat';o=foil_piece(f'{kind}_{tag}_{i+1}',wp,a+W['edge_gap_m'],b-W['edge_gap_m'],0,le,paint,5)
  pivot(o,f'{kind}_{tag}_{i+1}_Pivot',wp(a,le,0),wp(b,le,0)-wp(a,le,0))
 # Fixed trailing sections fill the portions not occupied by controls.
 fixed=[(0,W['flap_ranges'][0][0]),(W['flap_ranges'][0][1],W['flap_ranges'][1][0]),(W['flap_ranges'][1][1],W['aileron_range'][0]),(W['aileron_range'][1],half)]
 for i,(a,b) in enumerate(fixed):foil_piece(f'Wing_TE_{tag}_{i}',wp,a,b,hinge,1,paint,3)
 for i,(a,b) in enumerate(W['flap_ranges']):
  for j,(u0,u1) in enumerate([(hinge,W['flap_secondary_fraction']),(W['flap_secondary_fraction']+W['flap_secondary_gap'],1)]):
   o=foil_piece(f'Flap_{tag}_{i+1}_{j+1}',wp,a+W['edge_gap_m'],b-W['edge_gap_m'],u0,u1,paint,8);pivot(o,o.name+'_Pivot',wp(a,u0,0),wp(b,u0,0)-wp(a,u0,0))
 a,b=W['aileron_range'];o=foil_piece(f'Aileron_{tag}',wp,a,b,hinge,1,paint,10);pivot(o,f'Aileron_{tag}_Pivot',wp(a,hinge,0),wp(b,hinge,0)-wp(a,hinge,0))
 for i,(a,b) in enumerate(W['spoiler_ranges']):
  u0,u1=W['spoiler_chord'];corners=[wp(a,u0,1),wp(b,u0,1),wp(b,u1,1),wp(a,u1,1)];verts=[p+Vector((0,0,W['spoiler_raise'])) for p in corners]+[p+Vector((0,0,W['spoiler_raise']+W['spoiler_thickness'])) for p in corners]
  o=mesh(f'Spoiler_{tag}_{i+1}',verts,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],paint,False);pivot(o,o.name+'_Pivot',corners[0],corners[1]-corners[0])
 for i,y in enumerate(W['fairing_spans']):
  c=wp(y,.87,-1);o=sphere(f'Flap_Track_Fairing_{tag}_{i+1}',c-Vector(W['fairing_offset']),(W['fairing_length']/2,W['fairing_radius'],W['fairing_radius']),paint,24,12)

# Horizontal tail and elevators; no winglets for the selected standard-tip variant.
for side,tag in [(1,'L'),(-1,'R')]:
 half=D['horizontal_tail_span']/2
 def hp(y,u,up):
  f=y/half;c=T['horizontal_root_chord']*(1-f)+T['horizontal_tip_chord']*f;le=T['horizontal_root_le']*(1-f)+T['horizontal_tip_le']*f;_,yt=naca(u,T['horizontal_thickness']);return P(le+c*u,side*y,T['horizontal_root_height']*(1-f)+T['horizontal_tip_height']*f+up*yt*c)
 h=T['elevator_hinge'];foil_piece(f'Stabilizer_{tag}',hp,0,half,0,h-T['hinge_gap'],paint,20)
 z0=half*T['elevator_tab_spans'][0];z1=half*T['elevator_tab_spans'][1];trim_hinge=1-T['elevator_tab_fraction'];gap=T['hinge_gap']
 elevator=foil_piece(f'Elevator_{tag}',hp,z0,z1,h,trim_hinge-gap,paint,12);owner=pivot(elevator,f'Elevator_{tag}_Pivot',hp(0,h,0),hp(half,h,0)-hp(0,h,0))
 for label,a,b in [('Root',0,z0-gap),('Tip',z1+gap,half)]:
  piece=foil_piece(f'Elevator_{tag}_{label}',hp,a,b,h,1,paint,8);bpy.context.view_layer.update();world=piece.matrix_world.copy();piece.parent=owner;piece.matrix_world=world
 trim=foil_piece(f'Elevator_BalanceTab_{tag}',hp,z0+gap,z1-gap,trim_hinge,1,paint,8);tp=pivot(trim,trim.name+'_Pivot',hp(z0,trim_hinge,0),hp(z1,trim_hinge,0)-hp(z0,trim_hinge,0));bpy.context.view_layer.update();world=tp.matrix_world.copy();tp.parent=owner;tp.matrix_world=world


fs=T['fin_stations']
def fp(z,u,up):
 le=interp([(a,b) for a,b,c in fs],z);c=interp([(a,c) for a,b,c in fs],z);_,yt=naca(u,T['fin_thickness']);station=le+c*u;ry,rz,dz=section(station);skin_top=F['centre_height']+dz+rz*F['radius_vertical'];blend=max(0,(fs[1][0]-z)/(fs[1][0]-fs[0][0]));height=z+blend*min(0,skin_top-.03-fs[0][0]);return P(station,up*yt*c,height)
h=T['rudder_hinge'];foil_piece('Vertical_Stabilizer',fp,fs[0][0],fs[-1][0],0,h-T['hinge_gap'],navy,32)
rudder=foil_piece('Rudder',fp,fs[0][0],fs[-1][0],h,1,navy,32);pivot(rudder,'Rudder_Pivot',fp(fs[0][0],h,0),fp(fs[-1][0],h,0)-fp(fs[0][0],h,0))
for side,tag in [(1,'L'),(-1,'R')]:
 s0,y0,z0,rx,ry,rz=W['root_fairing'];sphere('Wing_Root_Fairing_'+tag,P(s0,side*y0,z0),(rx,ry,rz),paint,40,20)
 sphere('Stabilizer_Root_Fairing_'+tag,P(T['horizontal_fairing_station'],side*T['horizontal_fairing_y'],T['horizontal_fairing_height']),T['horizontal_fairing_scale'],paint,32,16)
s0,y0,z0,rx,ry,rz=T['tail_junction_fairing'];sphere('Tail_Stabilizer_Junction',P(s0,y0,z0),(rx,ry,rz),paint,32,16)
s0,y0,z0,rx,ry,rz=T['fin_root_fairing'];sphere('Fin_Root_Fairing',P(s0,y0,z0),(rx,ry,rz),paint,40,20)
lo,hi=bounds();stage('02_wing_tail',{'length':(hi[0]-lo[0],D['length']),'span':(hi[1]-lo[1],D['span']),'wing_area':(area*factor,W['area'])})

# Closed annular nacelle cross-section, not a capped engine cylinder.
for side,tag in [(1,'L'),(-1,'R')]:
 sections=E['nacelle_sections'];n=E['radial_segments'];verts=[]
 for ds,r in sections:
  for j in range(n):
   a=TAU*j/n;z=max(-E['nacelle_flatten'],r*math.sin(a));verts.append(P((E['front_station']+E['drawing_front_offset'])+ds,side*E['lateral']+r*math.cos(a)*E['nacelle_width_scale'],E['centre_height']+z))
 faces=[]
 for k in range(len(sections)):
  for j in range(n):faces.append((k*n+j,((k+1)%len(sections))*n+j,((k+1)%len(sections))*n+(j+1)%n,k*n+(j+1)%n))
 nac=mesh(f'Engine_Nacelle_{tag}',verts,faces,paint)
 nac.data.materials.append(alloy);nac.data.materials.append(darkmetal)
 for poly in nac.data.polygons:
  band=poly.index//n;poly.material_index=1 if band in [0,1,len(sections)-1] else 2 if 12<=band<18 else 0
 # Pylon is a solid prism meeting nacelle and wing.
 coords=E['pylon_stations'];verts=[P(s,side*E['lateral']+dy,z) for dy in [-E['pylon_width']/2,E['pylon_width']/2] for s,z in coords]
 n=len(coords);pylon=mesh(f'Engine_Pylon_{tag}',verts,[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],paint,False)
 bevel=pylon.modifiers.new('Pylon_Fillet','BEVEL');bevel.width=E['pylon_bevel'];bevel.segments=3
 fan_s=(E['front_station']+E['drawing_front_offset'])+E['fan_station_offset'];centre=P(fan_s,side*E['lateral'],E['centre_height'])
 fan=bpy.data.objects.new(f'Fan_{tag}_Pivot',None);asset.objects.link(fan);fan.parent=root;fan.location=centre;fan.rotation_euler[1]=math.pi/2;fan['hinge_axis_world']=[1,0,0]
 spinner=sphere(f'Spinner_{tag}',centre+Vector((E['spinner_offset'],0,0)),(E['spinner_length']/2,E['fan_hub_radius'],E['fan_hub_radius']),darkmetal)
 bpy.context.view_layer.update();world=spinner.matrix_world.copy();spinner.parent=fan;spinner.matrix_world=world
 for k in range(E['fan_blades']):
  verts=[];ns=E['fan_segments'];nc=4
  for thick in [-1,1]:
   for j in range(ns+1):
    f=j/ns;r=E['fan_hub_radius']+(E['fan_diameter']/2-E['fan_hub_radius'])*f;angle=TAU*k/E['fan_blades']+math.radians(E['fan_blade_sweep_deg'])*f*f
    for q in range(nc+1):
     t=q/nc-.5;a=angle+t*E['fan_blade_chord']/max(r,.1)
     verts.append(centre+Vector((t*E['blade_axial_chord']*(1-f)+thick*E['fan_blade_thickness']/2,r*math.cos(a),r*math.sin(a))))
  grid=(ns+1)*(nc+1);faces=[]
  for layer in range(2):
   for j in range(ns):
    for q in range(nc):
     a=layer*grid+j*(nc+1)+q;face=(a,a+1,a+nc+2,a+nc+1);faces.append(face if layer else face[::-1])
  perimeter=list(range(nc+1))+[j*(nc+1)+nc for j in range(1,ns+1)]+[ns*(nc+1)+q for q in range(nc-1,-1,-1)]+[j*(nc+1) for j in range(ns-1,0,-1)]
  for a,b in zip(perimeter,perimeter[1:]+perimeter[:1]):faces.append((a,b,b+grid,a+grid))
  blade=mesh(f'FanBlade_{tag}_{k+1:02}',verts,faces,alloy);bpy.context.view_layer.update();world=blade.matrix_world.copy();blade.parent=fan;blade.matrix_world=world
 sphere(f'Core_Exhaust_{tag}',P((E['front_station']+E['drawing_front_offset'])+E['exhaust_station_offset'],side*E['lateral'],E['centre_height']),(E['exhaust_half_length'],E['core_radius'],E['core_radius']),darkmetal)
 # Intake seam and cowl parting line.
 for ds,r in E['cowl_seams']:
  pts=[P((E['front_station']+E['drawing_front_offset'])+ds,side*E['lateral']+r*math.cos(TAU*i/80),E['centre_height']+max(-E['nacelle_flatten'],r*math.sin(TAU*i/80))) for i in range(80)];curve(f'Cowl_Seam_{tag}_{ds}',pts,E['cowl_seam_radius'],seam,True)
lo,hi=bounds();stage('03_engines',{'length':(hi[0]-lo[0],D['length']),'span':(hi[1]-lo[1],D['span'])})

# Tyres are closed revolved sections with actual circumferential tread grooves.
def wheel(name,centre,r,width,rim,owner):
 profile=[(-width*.38,rim),(-width*.50,r*.75),(-width*.48,r*.90),(-width*.38,r*.98)]
 for j in range(33):
  w=-width*.32+width*.64*j/32;phase=(j/32*G['tread_grooves'])%1;radius=r-G['tread_depth'] if phase<.14 and 0<j<32 else r;profile.append((w,radius))
 profile += [(width*.38,r*.98),(width*.48,r*.9),(width*.50,r*.75),(width*.38,rim)]
 n=G['tyre_segments'];verts=[]
 for y,rad in profile:
  for i in range(n):a=TAU*i/n;verts.append(centre+Vector((rad*math.cos(a),y,rad*math.sin(a))))
 faces=[]
 for j in range(len(profile)):
  for i in range(n):faces.append((j*n+i,((j+1)%len(profile))*n+i,((j+1)%len(profile))*n+(i+1)%n,j*n+(i+1)%n))
 o=mesh(name,verts,faces,rubber);o['ground_contact']=True;o['radius']=r
 hub=rod(name+'_Rim',centre+Vector((0,-width*.44,0)),centre+Vector((0,width*.44,0)),rim,alloy,48)
 children=[o,hub]
 for side in [-1,1]:
  children.append(rod(name+f'_Hub_{side}',centre+Vector((0,side*width*.40,0)),centre+Vector((0,side*width*.52,0)),rim*.42,chrome,24))
  for i in range(G['bolt_count']):
   a=TAU*i/G['bolt_count'];c=centre+Vector((rim*.73*math.cos(a),side*width*.46,rim*.73*math.sin(a)));children.append(rod(name+f'_Bolt_{side}_{i}',c-Vector((0,G['bolt_half_depth'],0)),c+Vector((0,G['bolt_half_depth'],0)),G['bolt_radius'],darkmetal,6))
 for o in children:
  bpy.context.view_layer.update();world=o.matrix_world.copy();o.parent=owner;o.matrix_world=world

for key,y,nose in [('Nose',0,True),('L',G['track']/2,False),('R',-G['track']/2,False)]:
 s=G['nose_station'] if nose else G['nose_station']+G['wheelbase'];r=G['nose_tyre_diameter' if nose else 'main_tyre_diameter']/2;width=G['nose_tyre_width' if nose else 'main_tyre_width'];rim=G['nose_rim_diameter' if nose else 'main_rim_diameter']/2;spacing=G['nose_wheel_spacing' if nose else 'main_wheel_spacing'];top=G['nose_anchor_height' if nose else 'main_anchor_height'];sr=G['nose_strut_radius' if nose else 'main_strut_radius']
 anchor=P(s-G['anchor_forward'],y,top);axle=P(s,y,r);o=rod(f'Gear_{key}_Oleo',axle+(anchor-axle)*G['upper_start_fraction'],anchor,sr,paint);owner=pivot(o,f'Gear_{key}_Pivot',anchor,(0,1,0) if nose else (1,0,0))
 pieces=[rod(f'Gear_{key}_Lower_Cylinder',axle,axle+(anchor-axle)*G['lower_cylinder_fraction'],sr*.9,paint),rod(f'Gear_{key}_Piston',axle+(anchor-axle)*.14,axle+(anchor-axle)*.54,sr*.74,chrome),rod(f'Gear_{key}_Axle',axle+Vector((0,-spacing/2-width/2,0)),axle+Vector((0,spacing/2+width/2,0)),sr*.85,alloy)]
 pieces.append(rod(f'Gear_{key}_Drag_Brace',axle+(anchor-axle)*.45,P(s+G['brace_aft'],y,top-G['brace_drop']),sr*.48,alloy))
 knee=axle+(anchor-axle)*.6+Vector((G['torque_knee_forward'],0,0));pieces.extend([rod(f'Gear_{key}_Torque_Upper',anchor-Vector((0,0,G['torque_top_drop'])),knee,sr*.28,alloy),rod(f'Gear_{key}_Torque_Lower',knee,axle+Vector((0,0,G['torque_lower_height'])),sr*.28,alloy)])
 hose_points=[anchor+Vector((sr,G['hose_side'],0)),axle+(anchor-axle)*.66+Vector((sr,G['hose_side'],0)),axle+(anchor-axle)*.45+Vector((sr*2,G['hose_side']*1.6,0)),axle+(anchor-axle)*.24+Vector((sr,G['hose_side'],0)),axle+Vector((0,G['hose_side'],0))]
 pieces.append(curve(f'Gear_{key}_Hydraulic_Hose',hose_points,G['hose_radius'],rubber))
 for a in pieces:bpy.context.view_layer.update();world=a.matrix_world.copy();a.parent=owner;a.matrix_world=world
 count=G['nose_wheel_count' if nose else 'main_wheel_count'];assert count==2, 'This 737 axle layout supports two tyres per leg, not a 757 bogie'
 for side in [-1,1]:wheel(f'Tyre_{key}_{side}',axle+Vector((0,side*spacing/2,0)),r,width,rim,owner)
 for side in [-1,1]:
  size=G['nose_door_size'] if nose else G['main_door_size']
  door=box(f'Gear_{key}_Door_{side}',P(s,y+side*(G['nose_door_side'] if nose else G['main_door_side']),G['nose_door_height' if nose else 'main_door_height']),size,paint,Q['bevel_width']);pivot(door,door.name+'_Pivot',P(s-G['door_hinge_forward'],y+side*(G['nose_door_side'] if nose else G['main_door_side']),top+G['door_hinge_raise']),(1,0,0))
lo,hi=bounds();stage('04_gear',{'length':(hi[0]-lo[0],D['length']),'span':(hi[1]-lo[1],D['span']),'height':(hi[2]-lo[2],D['height'])})

# Raised closed surface patches follow the analytic fuselage, so none float off the hull.
V=S['glazing'];Doors=S['doors'];small=S['details']
for side,tag,blank in [(1,'L',V['blank_indices_left']),(-1,'R',V['blank_indices_right'])]:
 for i in range(V['candidate_count']):
  if i in blank:continue
  s=V['first_window_station']+i*V['window_pitch'];z=V['window_height_ground'];outline=rounded_outline(s,z,V['window_width'],V['window_height'],V['corner_radius'])
  recess(f'Window_{tag}_{i+1:02}',outline,side,glass)
  curve(f'Window_Seal_{tag}_{i+1:02}',[skin(a,b,side,small['seal_offset']) for a,b in dense_outline(outline)],small['seal_radius'],seam,True)
 configs=[]
 for i,s in enumerate(Doors['boarding_stations']):configs.append((f'Door_{tag}_{i+1}',s,Doors['boarding_bottom'][i],Doors['boarding_width'],Doors['boarding_height']))
 for i,s in enumerate(Doors['overwing_stations']):configs.append((f'Exit_{tag}_{i+1}',s,Doors['overwing_bottom'],Doors['overwing_width'],Doors['overwing_height']))
 if side==-1:
  for i,s in enumerate(Doors['cargo_stations']):configs.append((f'Cargo_Door_{i+1}',s,Doors['cargo_bottom'][i],Doors['cargo_width'],Doors['cargo_height']))
 for name,s,bottom,w,h in configs:
  outline=rounded_outline(s,bottom+h/2,w,h,Doors['round_radius']);o=recess(name,outline,side,paint,depth=F['door_recess'])
  curve(name+'_Seal',[skin(a,b,side,small['seal_offset']) for a,b in dense_outline(outline)],small['seal_radius'],seam,True)
  at=skin(s,bottom+h*.48,side,small['handle_offset']);handle=rod(name+'_Handle',at+Vector((-Doors['handle_length']/2,0,0)),at+Vector((Doors['handle_length']/2,0,0)),small['handle_radius'],alloy)
  fittings=[handle]
  if not name.startswith('Cargo'):
   is_exit=name.startswith('Exit');ww,hh=Doors['exit_window_size' if is_exit else 'boarding_window_size'];zz=bottom+h*Doors['exit_window_fraction' if is_exit else 'boarding_window_fraction']
   window_outline=rounded_outline(s,zz,ww,hh,min(ww,hh)*.24)
   fittings.append(recess(name+'_Glass',window_outline,side,glass,target=o))
   fittings.append(curve(name+'_Window_Frame',[skin(a,b,side,.005) for a,b in window_outline],.012,paint,True))
  owner=pivot(o,name+'_Pivot',skin(s-w/2,bottom,side,F['skin_offset']),(0,0,1));
  for fitting in fittings:bpy.context.view_layer.update();world=fitting.matrix_world.copy();fitting.parent=owner;fitting.matrix_world=world
 # Radome parting line and upper structural joints are subtle, not wireframe overlays.
 for s in small['pitot_stations']:
  at=skin(s,small['pitot_height'],side,small['pitot_offset']);rod(f'Pitot_{tag}_{s}',at,at+Vector((small['pitot_length'],side*small['pitot_spread'],0)),small['pitot_radius'],alloy,12)
 for s in small['drain_stations']:
  ry,rz,dz=section(s);at=P(s,side*small['drain_side'],F['centre_height']+dz-rz*F['radius_vertical']+small['drain_inset']);rod(f'Drain_{tag}_{s}',at,at+Vector((-small['drain_aft'],0,-small['drain_length'])),small['drain_radius'],alloy,10)
# Radome seam and APU exhaust are geometry, not a painted mark on a pointed tail.
s=small['radome_station'];ry,rz,dz=section(s);curve('Radome_Seam',[P(s,(ry*D['fuselage_width']/2+.003)*math.cos(TAU*i/96),F['centre_height']+dz+(rz*F['radius_vertical']+.003)*math.sin(TAU*i/96)) for i in range(96)],small['radome_seam_radius'],seam,True)
a=P(small['apu_station']-.2,0,small['apu_height']);b=P(small['apu_end']+.05,0,small['apu_height']);cutter=rod('APU_Cutter',a,b,small['apu_inner_radius'],None,48)
mod=hull.modifiers.new('APU_Opening','BOOLEAN');mod.operation='DIFFERENCE';mod.solver='EXACT';mod.object=cutter;bpy.context.view_layer.objects.active=hull;bpy.ops.object.modifier_apply(modifier=mod.name);bpy.data.objects.remove(cutter,do_unlink=True)
sections=[(small['apu_station'],small['apu_outer_radius']),(small['apu_end'],small['apu_outer_radius']*.86),(small['apu_end'],small['apu_inner_radius']),(small['apu_station'],small['apu_inner_radius'])];verts=[P(s,r*math.cos(TAU*j/64),small['apu_height']+r*math.sin(TAU*j/64)) for s,r in sections for j in range(64)];faces=[(k*64+j,((k+1)%4)*64+j,((k+1)%4)*64+(j+1)%64,k*64+(j+1)%64) for k in range(4) for j in range(64)];mesh('APU_Exhaust',verts,faces,darkmetal)
sphere('Tail_White_Light',P(small['tail_light_station'],0,small['tail_light_height']),(small['light_radius'],)*3,lights['Lamp_White'])
for i,s in enumerate(small['antenna_stations']):
 ry,rz,dz=section(s);z=F['centre_height']+dz+rz*F['radius_vertical'];l=small['antenna_length'];h=small['antenna_height'];w=small['antenna_thickness'];verts=[P(s+dx,dy,z+dz) for dy in [-w/2,w/2] for dx,dz in [(-l/2,0),(l/2,0),(l/2,h)]];mesh(f'Antenna_{i+1}',verts,[(0,2,1),(3,4,5),(0,1,4,3),(1,2,5,4),(2,0,3,5)],paint,False)
for side,tag in [(1,'L'),(-1,'R')]:
 tip=wing_point(D['span']/2-small['navigation_tip_inset'],small['navigation_chord_fraction'],0,side);sphere(f'Navigation_Light_{tag}',tip,(small['light_radius'],)*3,lights['Nav_Red' if side==1 else 'Nav_Green'])
 at=wing_point(small['landing_light_span'],small['landing_light_chord_fraction'],0,side);sphere(f'Landing_Light_{tag}',at,small['landing_light_scale'],lights['Lamp_White'])
for s,upper in [(small['beacon_stations'][0],True),(small['beacon_stations'][1],False)]:
 ry,rz,dz=section(s);at=P(s,0,F['centre_height']+dz+(1 if upper else -1)*rz*F['radius_vertical']);sphere(f'Beacon_{s}',at,(small['beacon_radius'],)*3,lights['Nav_Red'])

# Original UV-mapped logo. All image data is generated locally from the vector mark.
size=M['logo_texture_size'];ys,xs=np.mgrid[0:size,0:size];xx=xs/size*64;yy=ys/size*64
rgba=np.zeros((size,size,4),dtype=np.float32)
def polygon_mask(points):
 inside=np.zeros((size,size),dtype=bool)
 for (x1,y1),(x2,y2) in zip(points,points[1:]+points[:1]):inside^=((y1>yy)!=(y2>yy)) & (xx<(x2-x1)*(yy-y1)/(y2-y1+1e-12)+x1)
 return inside
rgba[polygon_mask([(10,12),(56,12),(23,45),(54,45),(47,53),(4,53),(37,20),(3,20)])]=M['navy']
rgba[polygon_mask([(44,30),(59,26),(55,42),(51,33)])]=M['copper']
logo_image=save_image('Zhumak_Logo',rgba[::-1]);logo=material('Zhumak_Monogram',(1,1,1,1),M['paint_roughness']);nodes=logo.node_tree.nodes;t=nodes.new('ShaderNodeTexImage');t.image=logo_image;bs=nodes.get('Principled BSDF');logo.node_tree.links.new(t.outputs['Color'],bs.inputs['Base Color']);logo.node_tree.links.new(t.outputs['Alpha'],bs.inputs['Alpha']);logo.surface_render_method='DITHERED'
for side,tag in [(1,'L'),(-1,'R')]:
 s=small['logo_station'];z=small['logo_height'];r=small['logo_size']/2;outline=[(s-r,z-r),(s+r,z-r),(s+r,z+r),(s-r,z+r)];o=hull_panel(f'Logo_{tag}',outline,side,logo,small['logo_depth'])
 for face in o.data.polygons:
  for li in face.loop_indices:
   co=o.data.vertices[o.data.loops[li].vertex_index].co;u=(CG-co.x-(s-r))/(2*r);v=(co.z+CZ-(z-r))/(2*r);o.data.uv_layers.active.data[li].uv=(u if side==-1 else 1-u,v)
tail_rgba=rgba.copy();tail_rgba[(tail_rgba[:,:,3]>0)&(tail_rgba[:,:,0]<.1)]=M['paint']
tail_image=save_image('Zhumak_Tail_Logo',tail_rgba[::-1]);tail_logo=logo.copy();tail_logo.name='Zhumak_Tail_Monogram'
for node in tail_logo.node_tree.nodes:
 if node.type=='TEX_IMAGE':node.image=tail_image
# The tail uses the same monogram on the actual fin surface, not a floating billboard.
for side,tag in [(1,'L'),(-1,'R')]:
 z0,z1=small['tail_logo_heights'];u0,u1=small['tail_logo_chords']
 n=small['tail_logo_grid'];stride=n+1;layer=stride*stride;verts=[];uvs=[];faces=[]
 for depth in [1,2]:
  for j in range(stride):
   for i in range(stride):
    v=j/n;u=i/n;verts.append(fp(z0+(z1-z0)*v,u0+(u1-u0)*u,side)+Vector((0,side*F['skin_offset']*depth,0)));uvs.append((u if side<0 else 1-u,v))
 for j in range(n):
  for i in range(n):
   a=j*stride+i;b=a+1;c=b+stride;d=a+stride
   faces.extend([(a,d,c,b),(a+layer,b+layer,c+layer,d+layer)])
 perimeter=list(range(stride))+[j*stride+n for j in range(1,stride)]+[n*stride+i for i in range(n-1,-1,-1)]+[j*stride for j in range(n-1,0,-1)]
 for a,b in zip(perimeter,perimeter[1:]+perimeter[:1]):faces.append((a,b,b+layer,a+layer))
 o=mesh(f'Tail_Logo_{tag}',verts,faces,tail_logo)
 for face in o.data.polygons:
  for li in face.loop_indices:o.data.uv_layers.active.data[li].uv=uvs[o.data.loops[li].vertex_index]
lo,hi=bounds();stage('05_details_livery',{'length':(hi[0]-lo[0],D['length']),'span':(hi[1]-lo[1],D['span']),'height':(hi[2]-lo[2],D['height'])})

# Remove tiny coincident edges left by the glazing and APU pocket booleans.
finish(hull,None)
# Audit evaluated geometry before exporting; no global scaling is used to hide errors.
sys.path.insert(0,str(BASE));from verify import verify_scene
report=verify_scene(S);(BASE/'export/verification.json').write_text(json.dumps(report,indent=2));assert report['passed'],report['failures']
if not args.no_renders:
 scene.render.resolution_x=R['width'];scene.render.resolution_y=R['height']
 for view in ['side','top','front','front_three_quarter','rear_three_quarter','gear_detail']:
  camera_view(view);scene.render.filepath=str(BASE/'renders'/f'{view}.png');bpy.ops.render.render(write_still=True)
if not args.no_renders:
 assert R['closeup_distance']>D['length']+D['span']
 for name,v in R['closeups'].items():
  target=P(v['station'],v['y'],v['z']);cam.location=target+Vector(v['offset']).normalized()*R['closeup_distance'];cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler();data.type='ORTHO';data.ortho_scale=v['scale'];scene.render.filepath=str(BASE/'renders'/f'closeup_{name}.png');bpy.ops.render.render(write_still=True)
(BASE/'renders/closeups.json').write_text(json.dumps({'camera':'ORTHO','distance_m':R['closeup_distance'],'views':R['closeups']},indent=2))
camera_view('front_three_quarter');scene.render.resolution_x=R['width'];scene.render.resolution_y=R['height']
bpy.ops.object.select_all(action='DESELECT')
for o in asset.objects:o.select_set(True)
bpy.context.view_layer.objects.active=root
scene['build_specs_sha256']=__import__('hashlib').sha256(Path(args.specs).read_bytes()).hexdigest()
bpy.ops.wm.save_as_mainfile(filepath=str(BASE/'export/B737-800.blend'))
bpy.ops.export_scene.gltf(filepath=str(BASE/'export/B737-800.glb'),export_format='GLB',use_selection=True,export_yup=False,export_apply=True,export_extras=True,export_cameras=False,export_lights=False)
bpy.ops.export_scene.fbx(filepath=str(BASE/'export/B737-800.fbx'),use_selection=True,object_types={'EMPTY','MESH'},apply_unit_scale=True,axis_forward='X',axis_up='Z',use_mesh_modifiers=True,add_leaf_bones=False,bake_anim=False,path_mode='COPY',embed_textures=True)
print('BUILD COMPLETE',json.dumps({'triangles':report['triangles'],'dimensions':report['dimensions'],'export':str(BASE/'export')}),flush=True)
