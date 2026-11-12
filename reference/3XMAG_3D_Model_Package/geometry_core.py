"""Rebuild the illustrative 3XMAG survey model. Python 3.11+.
Dependencies: numpy, scipy, trimesh, Pillow; preview: pyrender, PyOpenGL.
All authored coordinates are metres, Z-up; GLB export is Y-up.
"""
from pathlib import Path
import os, json, math, struct
os.environ.setdefault('PYOPENGL_PLATFORM', 'egl')
import numpy as np
import trimesh as tm
from PIL import Image, ImageDraw, ImageFont
from scipy.spatial.transform import Rotation

OUT=Path(__file__).resolve().parent
RNG=np.random.default_rng(31)
scene=tm.Scene(base_frame='world')
UP=np.array([[1,0,0,0],[0,0,1,0],[0,-1,0,0],[0,0,0,1]],float)
scene.graph.update(frame_to='3XMAG_Survey',frame_from='world',matrix=UP)
groups=['Terrain','Geology','Interpreted_Targets','Magnetic_Data','Survey_Lines','UAV','Context','Presentation']
for g in groups: scene.graph.update(frame_to=g,frame_from='3XMAG_Survey',matrix=np.eye(4))

def mat(name,hexcolor,metal=0,rough=.85,emission=None):
 c=[round((int(hexcolor[i:i+2],16)/255)**2.2*255) for i in (0,2,4)]+[255]
 return tm.visual.material.PBRMaterial(name=name,baseColorFactor=c,metallicFactor=metal,roughnessFactor=rough,doubleSided=True,emissiveFactor=emission)
M={
 'base':mat('Charcoal / presentation base','1D2D34',.12,.65),
 'soil':mat('Soil / warm umber','8C7354'),
 'weathered':mat('Weathered rock / sandstone','B69E79'),
 'upper':mat('Upper bedrock / limestone','8D9488'),
 'deep':mat('Basement / slate','555F64'),
 'dyke':mat('Interpreted magnetic body / iron oxide','B66A3E',.12,.7),
 'dyke_dark':mat('Magnetic body / mineral facets','784839',.2,.8),
 'pipe':mat('Buried steel / exposed illustrative target','80999F',.7,.37),
 'gold':mat('Accent / muted amber','E7BC64',.28,.42),
 'flight':mat('Flight paths / pale cyan','A3D7DB',.05,.6, [.1,.18,.19]),
 'tie':mat('Tie lines / desaturated teal','547C81',0,.75),
 'water':mat('Stream / blue green','3B7E87',.12,.35),
 'bank':mat('River bank / sand','B4AA83'),
 'trunk':mat('Tree trunks','62513E'),
 'leaf1':mat('Conifers / sage','496C5A'),
 'leaf2':mat('Conifers / deep green','355448'),
 'stone':mat('Surface outcrops','989E91'),
 'uav':mat('Aircraft / graphite','263339',.32,.4),
 'uav_shell':mat('Aircraft / light shell','E2E4D9',.15,.35),
 'rotor':mat('Propellers / carbon','16262E',.25,.5),
 'sensor':mat('Magnetometer / pale shell','E2C87E',.12,.45),
 'white':mat('Annotation / warm white','E3E9DD',0,.8),
}

def add(mesh,name,group,material=None):
 mesh.update_faces(mesh.nondegenerate_faces())
 mesh.remove_unreferenced_vertices()
 if material is not None: mesh.visual=tm.visual.TextureVisuals(material=material)
 elif mesh.visual.kind=='vertex':
  c=mesh.visual.vertex_colors.copy();c[:,:3]=np.rint((c[:,:3]/255.)**2.2*255).astype(np.uint8);mesh.visual.vertex_colors=c
 mesh.metadata={'role':group,'illustrative':True}
 scene.add_geometry(mesh,geom_name=name,node_name=name,parent_node_name=group)
 return mesh

def box(center,size):
 m=tm.creation.box(extents=size);m.unmerge_vertices();m.apply_translation(center);return m

def tube(points,radius=.06,sections=6,cap=True):
 p=np.asarray(points,float); tangent=np.gradient(p,axis=0); tangent/=np.linalg.norm(tangent,axis=1)[:,None]
 ref=np.tile([0.,0.,1.],(len(p),1)); ref[np.abs(tangent[:,2])>.94]=[0,1,0]
 u=np.cross(tangent,ref);u/=np.linalg.norm(u,axis=1)[:,None]; v=np.cross(tangent,u)
 a=np.arange(sections)*2*np.pi/sections
 verts=(p[:,None,:]+radius*(u[:,None,:]*np.cos(a)[None,:,None]+v[:,None,:]*np.sin(a)[None,:,None])).reshape(-1,3)
 faces=[]
 for i in range(len(p)-1):
  for j in range(sections):
   a0=i*sections+j;b=i*sections+(j+1)%sections;c=b+sections;d=a0+sections
   faces.extend([[a0,b,c],[a0,c,d]])
 if cap:
  for j in range(1,sections-1):faces.extend([[0,j+1,j],[(len(p)-1)*sections,(len(p)-1)*sections+j,(len(p)-1)*sections+j+1]])
 m=tm.Trimesh(verts,faces,process=False);m.fix_normals(); return m

def cylinder(a,b,r,sections=12):return tube([a,b],r,sections)
def join(items): return tm.util.concatenate(items)
def h(x,y):
 x=np.asarray(x); y=np.asarray(y)
 ridge=8*np.exp(-((x+27)/20)**2-((y-21)/27)**2)
 hill=4*np.exp(-((x-32)/29)**2-((y-30)/19)**2)
 und=.52*np.sin(x*.14+y*.045)+.35*np.cos(y*.19-x*.04)
 river=-.9*np.exp(-((x-(-23+3*np.sin(y*.09)))/3)**2)
 return 2.8+ridge+hill+und+river
def present(x,y):return (x<=-8.00001)|(y>=-8.00001)

