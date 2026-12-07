"""Orthographic silhouettes in the manufacturer's drawing coordinate system."""
from pathlib import Path
import bpy,json,math
from mathutils import Vector
BASE=Path(__file__).resolve().parent
s=json.loads((BASE/'specs.yaml').read_text());refs=json.loads((BASE/'sources/reference-masks.json').read_text());bpy.ops.wm.open_mainfile(filepath=str(BASE/'export/B737-800.blend'));scene=bpy.context.scene;cam=scene.camera
for o in bpy.data.collections['Studio'].objects:
 if o.type!='CAMERA':o.hide_render=True
scene.render.engine='BLENDER_WORKBENCH';scene.display.shading.light='FLAT';scene.display.shading.color_type='SINGLE';scene.display.shading.single_color=(1,1,1);scene.display.shading.show_shadows=False;scene.display.shading.show_cavity=False;scene.render.film_transparent=True;scene.render.image_settings.color_mode='RGBA'
meta={};cg=s['origin']['cg_from_nose'];cz=s['origin']['cg_above_ground'];cam.data.type='ORTHO'
for view,r in refs.items():
 box=r['bbox'];c=r['crop_page_points'];w=(c[2]-c[0])*8;h=(c[3]-c[1])*8;scale=(box[2]-box[0])/s['dimensions']['span' if view=='front' else 'length'];scene.render.resolution_x=w;scene.render.resolution_y=h;scene.render.resolution_percentage=100;cam.data.ortho_scale=w/scale
 if view=='top':
  target=Vector((cg-(w/2-box[0])/scale,(h/2-(300.51-c[1])*8)/scale,0));cam.location=target+Vector((0,0,100));cam.rotation_euler=(0,0,math.pi)
 elif view=='side':
  target=Vector((cg-(w/2-box[0])/scale,0,(box[3]-h/2)/scale-cz));cam.location=target+Vector((0,100,0));cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
 else:
  target=Vector((0,(w/2-(311.38-c[0])*8)/scale,(box[3]-h/2)/scale-cz));cam.location=target+Vector((100,0,0));cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
 scene.render.filepath=str(BASE/'renders'/f'audit_{view}.png');bpy.ops.render.render(write_still=True);meta[view]={'camera':'ORTHO','pixels_per_metre':scale,'reference_length_m':s['dimensions']['span' if view=='front' else 'length'],'registration':'uniform scale from dimension; nose/centreline and wheel ground datum; no shape warping','camera_target':list(target),'ortho_scale':cam.data.ortho_scale}
(BASE/'renders/audit-cameras.json').write_text(json.dumps(meta,indent=2))
