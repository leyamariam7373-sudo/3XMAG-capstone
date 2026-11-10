"""Blender 4.5 studio scene. Run with Blender's bpy module or Blender -b -P.
Creates a packed editable .blend, web GLB and Cycles-rendered hero view.
"""
from pathlib import Path
import os,sys,json,math
import bpy,bmesh
from mathutils import Vector
OUT=Path(__file__).resolve().parent
DRAFT=os.environ.get('BLENDER_DRAFT','0')=='1'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(OUT/'3XMAG_Magnetic_Survey.glb'))
scene=bpy.context.scene
model_objects=list(bpy.data.objects)

def principled(mat):
 return next((n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None) if mat.use_nodes else None

# Native surface refinement and supported PBR factors; no generated photo assets.
for ob in model_objects:
 if ob.type!='MESH':continue
 if ob.name.startswith(('Photogrammetry','Target_0')) and 'Label' not in ob.name:
  for polygon in ob.data.polygons:polygon.use_smooth=True
 if ob.name in ['Datum_Base','UAV_Avionics_Enclosure','UAV_Lower_Frame_Plate','UAV_Battery_Module']:
  bm=bmesh.new();bm.from_mesh(ob.data);bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=1e-5);bm.to_mesh(ob.data);bm.free();ob.data.update()
  bevel=ob.modifiers.new('Machined edge highlights','BEVEL');bevel.width=.18 if ob.name=='Datum_Base' else .025;bevel.segments=3
  bevel.limit_method='ANGLE'
  normal=ob.modifiers.new('Weighted corner normals','WEIGHTED_NORMAL');normal.keep_sharp=True
 if ob.name.startswith(('Geology','Calculated','Magnetic_','Topography','Parallel_','Active_','Perpendicular_','Target_01_Parametric')):
  ob.visible_shadow=False
 for mat in ob.data.materials:
  bs=principled(mat)
  if bs is None:continue
  if ob.name.startswith('Photogrammetry'):
   bs.inputs['Roughness'].default_value=.82
  if ob.name.startswith('Target_0') and 'Envelope' in ob.name:
   bs.inputs['Metallic'].default_value=.22;bs.inputs['Roughness'].default_value=.48
  if ob.name=='Datum_Base':
   bs.inputs['Metallic'].default_value=.3;bs.inputs['Roughness'].default_value=.32
  if ob.name=='Magnetic_Anomaly_Calculated_Atlas':
   color=bs.inputs['Base Color']
   if color.is_linked:mat.node_tree.links.new(color.links[0].from_socket,bs.inputs['Emission Color'])
   bs.inputs['Emission Strength'].default_value=.28

# Export the refined asset before adding studio-only floor, lights and cameras.
bpy.ops.object.select_all(action='DESELECT')
for ob in model_objects:ob.select_set(True)
if not DRAFT:
 bpy.ops.export_scene.gltf(filepath=str(OUT/'3XMAG_Magnetic_Survey.glb'),export_format='GLB',use_selection=True,export_apply=True,export_lights=False,export_cameras=False,export_extras=True,export_tangents=True)

def material(name,color,rough=.5,metal=0):
 m=bpy.data.materials.new(name);m.use_nodes=True;p=principled(m)
 p.inputs['Base Color'].default_value=(*color,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
 return m

# Separate studio collection is not part of the website model.
studio=bpy.data.collections.new('STUDIO / cameras and lighting');scene.collection.children.link(studio)
def to_studio(ob):
 for c in list(ob.users_collection):c.objects.unlink(ob)
 studio.objects.link(ob)

bpy.ops.mesh.primitive_plane_add(size=2000,location=(0,0,-33.0));floor=bpy.context.object;floor.name='Studio shadow floor';to_studio(floor)
floor.data.materials.append(material('Studio / charcoal matte',(0.005,0.008,0.012),.4,.05))

def point(ob,target):ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()
def area(name,location,power,size,color,target=(0,0,-5)):
 data=bpy.data.lights.new(name,'AREA');data.energy=power;data.shape='DISK';data.size=size;data.color=color
 ob=bpy.data.objects.new(name,data);studio.objects.link(ob);ob.location=location;point(ob,target);return ob
area('Key / large softbox',(-50,-65,125),155000,85,(.83,.91,1.))
area('Rim / cool separation',(80,55,75),240000,60,(.48,.72,1.))
area('Fill / warm geology',(65,-85,22),85000,55,(1.,.79,.55),(7,-15,-12))
area('Geology accent',(27,-39,-4),10000,16,(1.,.78,.53),(8,-13,-11))
area('Top / neutral context',(-25,75,135),110000,90,(.95,1.,.93))
world=bpy.data.worlds.new('Studio environment');world.use_nodes=True;scene.world=world
world.node_tree.nodes['Background'].inputs[0].default_value=(.12,.16,.21,1)
world.node_tree.nodes['Background'].inputs[1].default_value=.12

def camera(name,position,target,scale):
 data=bpy.data.cameras.new(name);ob=bpy.data.objects.new(name,data);studio.objects.link(ob);ob.location=position;point(ob,target)
 data.type='ORTHO';data.ortho_scale=scale;data.clip_start=.1;data.clip_end=3000;return ob
hero=camera('CAMERA / Hero',(128,-175,113),(0,0,-6),152)
surface=camera('CAMERA / Scanned surface',(-68,-58,51),(-25,2,5),67)
payload=camera('CAMERA / Payload',(-16,-25,30),(-24,-14,21),15)
scene.camera=hero
scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=24 if DRAFT else 48
scene.cycles.use_denoising=True;scene.cycles.max_bounces=8;scene.cycles.transparent_max_bounces=16
scene.render.threads_mode='FIXED';scene.render.threads=8
scene.render.resolution_x=1200 if DRAFT else 2200;scene.render.resolution_y=1000 if DRAFT else 1833;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA';scene.render.film_transparent=False
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast';scene.view_settings.exposure=-.05
scene.unit_settings.system='METRIC';scene.unit_settings.length_unit='METERS'
scene['Project']='3XMAG / Field Intelligence / Revision 06'
scene['Scientific status']='Synthetic forward model. Smooth display envelopes; exact cells supplied separately.'

# Native file opens directly on the model in material preview.
bpy.ops.object.select_all(action='DESELECT')
for screen in bpy.data.screens:
 for area_ui in screen.areas:
  if area_ui.type=='VIEW_3D':
   space=area_ui.spaces.active;space.shading.type='MATERIAL';space.overlay.show_overlays=False
   space.region_3d.view_perspective='CAMERA';space.clip_end=3000

if not DRAFT:
 bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'3XMAG_Studio.blend'),compress=True)
scene.render.filepath=str(OUT/('3XMAG_Hero_Draft.png' if DRAFT else '3XMAG_Hero_Render.png'))
bpy.ops.render.render(write_still=True)
if not DRAFT:
 scene.camera=surface;scene.render.resolution_x=1600;scene.render.resolution_y=1300;scene.cycles.samples=48
 scene.render.filepath=str(OUT/'3XMAG_Surface_Detail.png');bpy.ops.render.render(write_still=True)
 scene.camera=payload;scene.render.filepath=str(OUT/'3XMAG_Payload_Detail.png');bpy.ops.render.render(write_still=True)
 scene.camera=hero
 print('Completed: packed Blender studio, refined GLB and three Cycles renders',flush=True)
