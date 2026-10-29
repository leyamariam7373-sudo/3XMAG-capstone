"""3XMAG Field Intelligence / v6. All geometry in metres; authored Z-up, exported Y-up.
Procedural geometry and RGBA data textures. See README for dependencies.
"""
from geometry_core import *
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import io

def save_png(image,path):
 buffer=io.BytesIO();image.save(buffer,format='PNG')
 temporary=path.with_suffix('.png.tmp')
 with open(temporary,'wb') as output:
  output.write(buffer.getvalue());output.flush();os.fsync(output.fileno())
 os.replace(temporary,path)

FONT='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
BOLD='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
MONO='/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf'
for g in ['Topography','Structural_Framework','Survey_Profile','Annotations','Reference_Station','Surface_Assets']:
 groups.append(g);scene.graph.update(frame_to=g,frame_from='3XMAG_Survey',matrix=np.eye(4))

def material(name,color,alpha=1,emission=.0,metal=0):
 m=mat(name,color,metal,.72)
 m.baseColorFactor=np.r_[m.baseColorFactor[:3],round(alpha*255)].astype(np.uint8)
 if alpha<1:m.alphaMode='BLEND';m.doubleSided=False
 if emission:m.emissiveFactor=np.array(m.baseColorFactor[:3])/255*emission
 return m
C={
 'floor':material('01 / graphite datum','1C2931',metal=.22),
 'edge':material('02 / cyan structural line','56818B',emission=.35),
 'fine':material('03 / minor contour','415760',emission=.2),
 'major':material('04 / major contour','9EB8B2',emission=.2),
 'cyan':material('05 / acquisition lime','D0E78F',emission=.45),
 'white':material('06 / ivory notation','E0E8DD',emission=.2),
 'amber':material('07 / interpreted source amber','EAA65E',emission=.25),
 'gold':material('08 / data positive','F3C479',emission=.4),
 'body':material('09 / magnetic source body','8C4A2F',.86),
 'branch':material('10 / subsidiary magnetic body','925D40',.55),
 'steel':material('11 / steel utility','739DA7',.9,metal=.5),
 'fault':material('12 / structural interpretation','5B9EAC',.13),
 'contact':material('13 / subsurface contact surface','35616D',.07),
 'dark':material('14 / aircraft carbon','20323B',metal=.2),
 'shell':material('15 / aircraft porcelain','B6C8C8',metal=.2),
 'water':material('16 / hydrology ribbon','3B6570',.5),
}

def surface(xs,ys,fun,clip=True):
 x,y=np.meshgrid(xs,ys);v=np.c_[x.ravel(),y.ravel(),fun(x,y).ravel()];f=[]
 for j in range(len(ys)-1):
  for i in range(len(xs)-1):
   if clip and xs[i]+(xs[i+1]-xs[i])/2>-8 and ys[j]+(ys[j+1]-ys[j])/2<-8:continue
   a=j*len(xs)+i;f.extend([[a,a+1,a+len(xs)+1],[a,a+len(xs)+1,a+len(xs)]])
 m=tm.Trimesh(v,f,process=False)
 return m,np.c_[((x+50)/100).ravel(),((y+42)/84).ravel()]

def texture_mat(name,img,alpha=1):
 return tm.visual.material.PBRMaterial(name=name,baseColorTexture=img,baseColorFactor=[1.,1.,1.,alpha],metallicFactor=0,roughnessFactor=1,alphaMode='BLEND',doubleSided=False)

outline=[(-50,-42),(-8,-42),(-8,-8),(50,-8),(50,42),(-50,42)]
def outline_path(zfun,offset=0):
 paths=[]
 for a,b in zip(outline,outline[1:]+outline[:1]):
  p=np.linspace(a,b,max(3,int(np.linalg.norm(np.array(a)-b)/2)))
  z=zfun(p[:,0],p[:,1])+offset
  paths.append(np.c_[p,z])
 return paths

def lines(paths,name,group,matr,r=.05,sections=4):
 valid=[tube(p,r,sections) for p in paths if len(p)>1]
 if valid:add(join(valid),name,group,matr)

from magnetic_model import field_nt, PARAMS, GRID, GX, GY, CENTERS, CHI, IDS, CELL, level, COMPONENTS, response, B0
def field(x,y): return field_nt(x,y)

# Existing CC0 aerial ground material by Rob Tuytel / Poly Haven.
# This is a scanned material, not a georeferenced map of the concept site.
assets=OUT/'assets'
terrain_mat=tm.visual.material.PBRMaterial(
 name='Poly Haven / aerial_grass_rock / Rob Tuytel / CC0',
 baseColorTexture=Image.open(assets/'terrain_graphite_1k.jpg'),
 normalTexture=Image.open(assets/'aerial_grass_rock_nor_gl_1k.jpg'),
 metallicRoughnessTexture=Image.open(assets/'aerial_grass_rock_arm_1k.jpg'),
 occlusionTexture=Image.open(assets/'aerial_grass_rock_arm_1k.jpg'),
 baseColorFactor=[.38,.47,.48,1.],metallicFactor=0,roughnessFactor=1,
 alphaMode='OPAQUE',doubleSided=False)
m,uv=surface(np.linspace(-50,50,81),np.linspace(-42,42,69),h)
m.visual=tm.visual.TextureVisuals(uv=uv*np.array([100/15,84/15]),material=terrain_mat)
add(m,'Terrain_Scanned_Ground_Material','Terrain')
lines(outline_path(h,.05),'Terrain_Perimeter','Topography',C['major'],.09)

# Vector-style contour lines, derived from exactly the same terrain surface.
gx,gy=np.meshgrid(np.linspace(-50,50,201),np.linspace(-42,42,169));gh=h(gx,gy)
masked=np.ma.array(gh,mask=(gx>-8)&(gy<-8))
fig,ax=plt.subplots();levels=np.arange(2,14,1.);cs=ax.contour(gx,gy,masked,levels=levels)
maj=[];minor=[]
for level,segs in zip(levels,cs.allsegs):
 for p in segs:
  if len(p)<3:continue
  p=p[::3] if len(p)>12 else p
  pp=np.c_[p,np.full(len(p),level+.12)]
  (maj if abs(level%2)<.01 else minor).append(pp)
plt.close(fig)
lines(maj,'Topography_Major_2m_Contours','Topography',C['major'],.055)
lines(minor,'Topography_Minor_0p5m_Contours','Topography',C['fine'],.027)
grid=[]
for xv in np.arange(-40,50,10):
 yy=np.linspace(-42 if xv<-8 else -8,42,33);grid.append(np.c_[np.full(len(yy),xv),yy,h(xv,yy)+.12])
for yv in np.arange(-40,42,10):
 xx=np.linspace(-50,-8 if yv<-8 else 50,41);grid.append(np.c_[xx,np.full(len(xx),yv),h(xx,yv)+.12])
# Surface grid omitted from the hero scene; contour geometry retains orientation.

# Imported photogrammetry geometry by Dario Barresi / Poly Haven (CC0).
# All outcrops use a UV-reprojected reduced scan, reserving geometry for minerals.
# Both original and reduced source assets are included for offline rebuilds.
placements=[('Main_Outcrop','boulder_01_high.glb',-32,18,5.5,-.20),
            ('Secondary_Outcrop','rock_face_01_original.glb',-41,-21,1.7,.45),
            ('Ridge_Outcrop','rock_face_01_low.glb',-13,31,1.5,-.55),
            ('Ridge_Fragment','rock_face_01_low.glb',-37,29,1.0,.65),
            ('Stream_Outcrop','rock_face_01_low.glb',-18,-16,.85,-.85)]
rock_material=next(iter(tm.load(assets/'rock_face_01_original.glb',force='scene').geometry.values())).visual.material
boulder_material=next(iter(tm.load(assets/'boulder_01_high.glb',force='scene').geometry.values())).visual.material
for name,file,x,y,scale,angle in placements:
 imported=tm.load(assets/file,force='scene')
 for part,(gn,g) in enumerate(imported.geometry.items()):
  r=g.copy();r.apply_transform(UP.T)
  r.apply_translation([-r.centroid[0],-r.centroid[1],-r.bounds[0,2]])
  r.apply_scale(scale);r.apply_transform(tm.transformations.rotation_matrix(angle,[0,0,1]))
  r.apply_translation([x,y,float(h(x,y))-.08*scale])
  r.visual.material=boulder_material if file.startswith('boulder') else rock_material
  r.visual.material.name='Poly Haven / Boulder 01 / Rico Cilliers / CC0' if file.startswith('boulder') else 'Poly Haven / Rock Face 01 / Dario Barresi / CC0'
  add(r,f'Photogrammetry_{name}_{part}','Surface_Assets')

# Four layered, hatched geological section walls; no cartoon solid block.
bounds=[lambda x,y:np.zeros_like(x)-26,lambda x,y:-17+1.2*np.sin(x*.06+y*.045),lambda x,y:-8+.9*np.sin(x*.075+y*.035),lambda x,y:h(x,y)-2.4,h]
swatches=['395D6B','557B83','7F9991','BEC3AD']
for level in range(4):
 image=Image.new('RGBA',(256,256),tuple(int(swatches[level][i:i+2],16) for i in (0,2,4))+(16,));draw=ImageDraw.Draw(image)
 for k in range(-256,512,24):draw.line([(k,0),(k+256,256)],fill=(136,187,190,46),width=1)
 if level%2==0:
  for yy in range(8,256,24):
   for xx in range(8,256,24):draw.ellipse((xx,yy,xx+1,yy+1),fill=(185,208,198,95))
 vs=[];fs=[];uv=[];distance=0
 for a,b in zip(outline,outline[1:]+outline[:1]):
  length=np.linalg.norm(np.array(a)-b);p=np.linspace(a,b,max(3,int(length/2)))
  start=len(vs)
  for i,(x,y) in enumerate(p):
   for z in [bounds[level](x,y),bounds[level+1](x,y)]:
    vs.append([x,y,z]);uv.append([(distance+i*length/(len(p)-1))/12,z/12])
  for i in range(len(p)-1):
   a0=start+2*i;fs.extend([[a0,a0+2,a0+3],[a0,a0+3,a0+1]])
  distance+=length
 m=tm.Trimesh(vs,fs,process=False);m.visual=tm.visual.TextureVisuals(uv=uv,material=texture_mat(f'Section {level+1} / translucent crosshatch',image))
 add(m,f'Geology_{level+1}_Hatched_Shell','Geology')
 lines(outline_path(bounds[level]),f'Geology_Contact_{level+1}','Structural_Framework',C['edge'],.065)
 if level in [1,2]:
  m,_=surface(np.linspace(-50,50,26),np.linspace(-42,42,22),bounds[level]);add(m,f'Geology_Contact_Surface_{level}','Geology',C['contact'])
verticals=[]
for x,y in outline:verticals.append([[x,y,-26],[x,y,float(h(x,y))]])
lines(verticals,'Section_Vertical_Edges','Structural_Framework',C['edge'],.065)

# Datum base and drafting grid, kept dark so the geology remains legible.
add(box([0,0,-27.2],[101,85,1.5]),'Datum_Base','Presentation',C['floor'])
floorgrid=[]
for x in np.arange(-50,51,10):floorgrid.append([[x,-42,-26.42],[x,42,-26.42]])
for y in np.arange(-42,43,10):floorgrid.append([[-50,y,-26.42],[50,y,-26.42]])
lines(floorgrid,'Datum_Coordinate_Grid','Presentation',C['fine'],.025)
lines([[[x,y,-26.4] for x,y in [(-50,-42),(50,-42),(50,42),(-50,42),(-50,-42)]]],'Datum_Perimeter','Presentation',C['edge'],.08)

# Source geometry comes from the same 2 m prisms used by the field solver.
# Only exterior faces are emitted; no invented crystalline detail at site scale.
def voxel_surface(points):
 keys={tuple(np.round(p/CELL).astype(int)) for p in points}
 # Half-cell centres are odd metres; use a local integer index instead.
 origin=np.array([-5.,-33.,-23.]);keys={tuple(np.rint((p-origin)/CELL).astype(int)) for p in points}
 verts=[];faces=[]
 for p in points:
  k=np.rint((p-origin)/CELL).astype(int)
  for axis in range(3):
   for sign in [-1,1]:
    neighbour=k.copy();neighbour[axis]+=sign
    if tuple(neighbour) in keys:continue
    others=[i for i in range(3) if i!=axis];a0=len(verts)
    for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)]:
     q=p.copy();q[axis]+=sign*CELL/2;q[others[0]]+=u*CELL/2;q[others[1]]+=v*CELL/2;verts.append(q)
    faces.extend([[a0,a0+1,a0+2],[a0,a0+2,a0+3]])
 m=tm.Trimesh(verts,faces,process=False);m.merge_vertices();m.fix_normals();m.unmerge_vertices();return m

# Smooth presentation envelopes of the same assumed parametric bodies.
# Exact cell geometry remains in 3XMAG_Analysis_Model.glb and the source CSV.
host_mat=tm.visual.material.PBRMaterial(
 name='Source envelope / graphite scanned-rock material',
 baseColorTexture=Image.open(assets/'source_graphite_1k.jpg'),
 normalTexture=Image.open(assets/'rock_boulder_cracked_nor_gl_1k.jpg'),
 metallicRoughnessTexture=Image.open(assets/'rock_boulder_cracked_arm_1k.jpg'),
 baseColorFactor=[.6,.65,.66,1.],metallicFactor=.18,roughnessFactor=.65,alphaMode='OPAQUE')
for target in [1,2]:
 mesh=tm.creation.uv_sphere(radius=1,count=[22,40] if target==1 else [16,28])
 original=mesh.vertices.copy()
 theta=np.arctan2(original[:,0],original[:,2]);rough=1+.035*np.sin(theta*7+original[:,1]*12)+.018*np.sin(theta*13-original[:,1]*19)
 mesh.vertices*=rough[:,None]
 if target==1:
  mesh.apply_scale([6,30,9]);v=mesh.vertices.copy();v[:,1]-=1;v[:,2]-=13;v[:,0]+=8+.2*v[:,1]+.28*(v[:,2]+13);mesh.vertices=v
 else:
  mesh.apply_scale([4.5,8,4]);v=mesh.vertices.copy();v[:,1]+=14;v[:,2]-=7;v[:,0]+=30+.15*(v[:,2]+7);mesh.vertices=v
 uv=np.c_[np.arctan2(original[:,0],original[:,2])/(2*np.pi)*3,original[:,1]*3]
 mesh.visual=tm.visual.TextureVisuals(uv=uv,material=host_mat)
 add(mesh,f'Target_0{target}_Presentation_Envelope','Interpreted_Targets')

# Sparse smooth boundary guide states the original parametric target shape.
# The actual calculation uses the discrete cells, not this guide.
wire=[]
for y in np.arange(-25,29,10):
 tap=np.sqrt(max(0,1-((y+1)/30)**2));pts=[]
 for t in np.linspace(0,2*np.pi,49):
  z=-13+9*tap*np.sin(t);x=8+.2*y+.28*(z+13)+6*tap*np.cos(t);pts.append([x,y,z])
 wire.append(pts)
lines(wire,'Target_01_Parametric_Section_Guides','Interpreted_Targets',C['gold'],.055)

# Geological discontinuity visible through the translucent left block.
v=[[-35,-35,-24],[-27,-35,2],[-18,32,3],[-27,32,-24]]
add(tm.Trimesh(v,[[0,1,2],[0,2,3]],process=False),'Interpreted_Geological_Contact_Plane','Geology',C['fault'])
lines([[v[0],v[1],v[2],v[3],v[0]]],'Interpreted_Contact_Outline','Structural_Framework',C['edge'],.05)

# Calculated total-field anomaly, in nT, shown as a terrain-draped display.
# Observations are at +15 m AGL, not at the displayed atlas elevation.
px,py=np.meshgrid(np.linspace(-3,48,1024),np.linspace(40,-6,1024));fval=field(px,py)
stops=np.array([[-5,58,145,185],[-2,98,173,183],[0,39,54,60],[10,193,151,71],[30,247,201,96]],float)
rgba=np.zeros((1024,1024,4),np.uint8)
for k in range(3):rgba[:,:,k]=np.interp(fval,stops[:,0],stops[:,k+1])
rgba[:,:,3]=np.clip(45+np.abs(fval)*7,40,220)
img=Image.fromarray(rgba)
xs=np.linspace(-3,48,52);ys=np.linspace(-6,40,47);m,_=surface(xs,ys,lambda x,y:h(x,y)+1.5,False)
uv=np.c_[np.tile(np.linspace(0,1,len(xs)),len(ys)),np.repeat(np.linspace(0,1,len(ys)),len(xs))]
m.visual=tm.visual.TextureVisuals(uv=uv,material=texture_mat('Calculated delta T / nT / display drape',img))
add(m,'Magnetic_Anomaly_Calculated_Atlas','Magnetic_Data')
mx,my=np.meshgrid(np.linspace(-3,48,103),np.linspace(-6,40,93))
fig,ax=plt.subplots();lev=[-4,-2,0,5,10,15,20,25];cs=ax.contour(mx,my,field(mx,my),levels=lev)
neg=[];pos=[]
for value,segs in zip(lev,cs.allsegs):
 for p0 in segs:
  if len(p0)<4:continue
  p0=p0[::2];(pos if value>0 else neg).append(np.c_[p0,h(p0[:,0],p0[:,1])+1.6])
plt.close(fig)
lines(neg,'Calculated_Negative_And_Zero_Contours','Magnetic_Data',C['edge'],.04)
lines(pos,'Calculated_Positive_Contours','Magnetic_Data',C['gold'],.045)
edge=[];corners=[(-3,-6),(48,-6),(48,40),(-3,40)]
for a0,b0 in zip(corners,corners[1:]+corners[:1]):
 p0=np.linspace(a0,b0,20);edge.append(np.c_[p0,h(p0[:,0],p0[:,1])+1.6])
lines(edge,'Calculated_Map_Boundary','Magnetic_Data',C['edge'],.035)

# Hydrological context is a clean vector ribbon rather than decorative scenery.
ys=np.linspace(-41.8,41.8,90);vs=[];fs=[]
for y in ys:
 x=-23+3*np.sin(y*.09)
 for s in [-1,1]:vs.append([x+s*.55,y,h(x,y)+.16])
for j in range(len(ys)-1):a=2*j;fs.extend([[a,a+1,a+3],[a,a+3,a+2]])
add(tm.Trimesh(vs,fs,process=False),'Hydrology_Stream','Context',C['water'])

# Acquisition network: survey lines, tie lines and measured-position markers.
paths=[];ties=[];active=[];dots=[]
for y in [-34,-24,-14,-4,6,16,26,36]:
 xx=np.linspace(-45,45,46);pp=np.c_[xx,np.full(len(xx),y),h(xx,y)+15]
 (active if y==-14 else paths).append(pp)
for x in [-40,40]:
 yy=np.linspace(-37,39,39);ties.append(np.c_[np.full(len(yy),x),yy,h(x,yy)+15.05])
lines(paths,'Parallel_Survey_Lines','Survey_Lines',C['edge'],.045)
lines(active,'Active_Sensor_Trajectory','Survey_Lines',C['cyan'],.085)
lines(ties,'Perpendicular_Tie_Lines','Survey_Lines',C['fine'],.035)
for x in np.arange(-40,45,10):
 m=tm.creation.icosphere(subdivisions=1,radius=.18);m.apply_translation([x,-14,h(x,-14)+15]);dots.append(m)
add(join(dots),'Survey_Sample_Markers','Survey_Lines',C['cyan'])

# P01 is the selected E-W sensor line, at N=-14 m. End markers label the profile.
for x in [-44,44]:
 z=float(h(x,-14)+15)
 lines([[[x,-15,z],[x,-13,z]],[[x-1,-14,z],[x+1,-14,z]]],f'P01_End_Marker_{x}','Survey_Profile',C['cyan'],.07)

# Detailed schematic hexacopter, scaled approximately 4.5 m rotor-tip to tip.
cx,cy=-24.,-14.;cz=float(h(cx,cy)+19.2)
add(box([cx,cy,cz],[1.05,.72,.23]),'UAV_Avionics_Enclosure','UAV',C['shell'])
add(box([cx,cy,cz-.2],[1.2,.84,.08]),'UAV_Lower_Frame_Plate','UAV',C['dark'])
add(box([cx,cy,cz+.22],[.7,.43,.18]),'UAV_Battery_Module','UAV',C['dark'])
arms=[];props=[];caps=[];details=[]
for a in np.linspace(0,2*np.pi,6,endpoint=False):
 px=cx+1.6*np.cos(a);py=cy+1.6*np.sin(a)
 arms.append(cylinder([cx,cy,cz-.12],[px,py,cz-.12],.065,8))
 arms.append(cylinder([px,py,cz-.17],[px,py,cz+.13],.14,12))
 caps.append(cylinder([px,py,cz+.15],[px,py,cz+.2],.065,8))
 for angle in [a+.2,a+.2+np.pi]:
  p=tm.creation.icosphere(subdivisions=1,radius=1);p.apply_scale([.43,.06,.014]);p.apply_transform(tm.transformations.rotation_matrix(angle,[0,0,1]));p.apply_translation([px+.24*np.cos(angle),py+.24*np.sin(angle),cz+.15]);props.append(p)
 # Arm collar at each folding joint.
 p0=np.array([cx+.65*np.cos(a),cy+.65*np.sin(a),cz-.12]);p1=p0+[.18*np.cos(a),.18*np.sin(a),0]
 details.append(cylinder(p0,p1,.1,8))
for dx in [-.45,.45]:
 arms.append(tube([[cx+dx,cy-.25,cz-.2],[cx+dx,cy-.48,cz-.7],[cx+dx,cy+.48,cz-.7],[cx+dx,cy+.25,cz-.2]],.03,6))
arms.append(cylinder([cx,cy,cz+.3],[cx,cy,cz+.66],.025,6))
add(join(arms),'UAV_Carbon_Frame','UAV',C['dark']);add(join(props),'UAV_Propellers','UAV',C['dark'])
add(join(caps+details),'UAV_Joints_And_Caps','UAV',C['cyan'])
gps=tm.creation.icosphere(subdivisions=1,radius=1);gps.apply_scale([.14,.14,.04]);gps.apply_translation([cx,cy,cz+.68]);add(gps,'UAV_GNSS_Receiver','UAV',C['shell'])
add(cylinder([cx,cy,cz-.25],[cx,cy,cz-4.2],.025,8),'Magnetometer_Suspension','UAV',C['white'])
sensor=tm.creation.icosphere(subdivisions=2,radius=1);sensor.apply_scale([.18,.42,.17]);sensor.apply_translation([cx,cy,cz-4.2]);add(sensor,'Magnetometer_Payload','UAV',C['gold'])

# Ground reference station with tripod and antenna.
bx,by=-43.,-31.;bz=float(h(bx,by));tripod=[]
for a in [0,2*np.pi/3,4*np.pi/3]:tripod.append(cylinder([bx+.6*np.cos(a),by+.6*np.sin(a),bz],[bx,by,bz+1.1],.025,5))
tripod.append(cylinder([bx,by,bz+1],[bx,by,bz+2.1],.025,6))
add(join(tripod),'Ground_Reference_Tripod','Reference_Station',C['white'])
ant=tm.creation.icosphere(subdivisions=1,radius=1);ant.apply_scale([.19,.19,.05]);ant.apply_translation([bx,by,bz+2.1]);add(ant,'Ground_Reference_Receiver','Reference_Station',C['cyan'])

# Label panels are vector-drawn RGBA artwork embedded as small PNG textures.
def label(name,title,sub,center,width=25,height=3.8,group='Annotations'):
 im=Image.new('RGBA',(1024,160),(12,26,34,215));d=ImageDraw.Draw(im)
 d.line([(0,0),(1023,0)],fill=(100,174,177,220),width=3)
 d.text((24,14),title,font=ImageFont.truetype(BOLD,43),fill=(226,235,222,255))
 d.text((26,86),sub,font=ImageFont.truetype(MONO,22),fill=(141,183,184,255))
 x,y,z=center
 m=tm.Trimesh([[x-width/2,y,z],[x+width/2,y,z],[x+width/2,y,z+height],[x-width/2,y,z+height]],[[0,1,2],[0,2,3]],process=False)
 im=im.resize((1024,256),Image.Resampling.LANCZOS)
 pm=texture_mat(name,im);pm.doubleSided=True
 m.visual=tm.visual.TextureVisuals(uv=[[0,0],[1,0],[1,1],[0,1]],material=pm);add(m,name,group)
label('3XMAG_Typographic_Plate','3XMAG / FIELD INTELLIGENCE','SYNTHETIC SURVEY / LOCAL ENU / METRES',[-27,-43,-25],39,6.1)
label('Target_01_Label','T01 / EXTENDED SOURCE','CHI 0.025 SI / DISPLAY ENVELOPE',[12,-39,-24],25,3.9)
label('Target_02_Label','T02 / COMPACT SOURCE','CHI 0.050 SI / ASSUMED',[36,3,-18],22,3.44)
# Quantitative line details are supplied in the scientific overview.


# Reference graphics: 20 m scale, north cue, and elevation ticks.
scale=[[[25,-44,-26.3],[45,-44,-26.3]]]
for x in [25,35,45]:scale.append([[x,-45,-26.3],[x,-43,-26.3]])
lines(scale,'Twenty_Metre_Scale','Annotations',C['white'],.07)
label('Scale_Label','0       10       20 m','LOCAL CONCEPT COORDINATES',[35,-45,-31],20,3.12)
north=[[-45,32,h(-45,32)+.3],[-45,38,h(-45,38)+.3]]
lines([north,[[-47,35.5,h(-47,35.5)+.3],north[1],[-43,35.5,h(-43,35.5)+.3]]],'North_Arrow','Annotations',C['white'],.09)
ticks=[]
for z in [-25,-20,-15,-10,-5,0]:ticks.append([[-51,-42,z],[-49.5,-42,z]])
lines(ticks,'Elevation_5m_Ticks','Annotations',C['major'],.05)

def world(p):return (UP@np.r_[p,1])[:3].tolist()
config={
 'title':'3XMAG / Field Intelligence','revision':6,'units':'metres','up_axis':'+Y',
 'origin':'Terrain footprint centre, elevation datum 0 m','terrain_footprint_m':[100,84],
 'camera':{'position':world([128,-175,113]),'target':world([0,2,-2]),'vertical_fov_degrees':35,'near':.1,'far':1200},
 'groups':groups,
 'hotspots':[
 {'id':'acquisition','label':'UAV magnetometer','position':world([cx,cy,cz]),'description':'Schematic aircraft with a suspended magnetic sensor; not proprietary product CAD.'},
 {'id':'map','label':'Magnetic anomaly map','position':world([20,18,h(20,18)+1.5]),'description':'Calculated total-field anomaly in nT at sensor height +15 m AGL, draped near terrain only for display.'},
 {'id':'body','label':'Assumed extended magnetic source','position':world([8,-25,-8]),'description':'Assumed extended susceptibility contrast: 0.025 SI. Smoothed parametric envelope for presentation; the exact computational cells are supplied in the analysis model and CSV.'},
 {'id':'compact','label':'Compact magnetic source','position':world([30,14,-7]),'description':'Assumed 0.050 SI susceptibility contrast. Mineral identity is not established.'},
 {'id':'profile','label':'Survey profile','position':world([0,-14,h(0,-14)+15]),'description':'Calculated profile along N=-14 m at sensor height +15 m AGL; quantitative chart supplied in the preview.'},
 {'id':'reference','label':'Ground reference station','position':world([bx,by,bz+2]),'description':'Schematic reference station included to communicate the acquisition workflow.'}],
 'layer_presets':{
 'overview':{'hide':[]},
 'geology':{'hide':['Magnetic_Data','Survey_Lines','Survey_Profile','UAV']},
 'acquisition':{'hide':['Magnetic_Data','Interpreted_Targets','Survey_Profile']},
 'data':{'hide':['UAV','Survey_Lines','Annotations','Reference_Station']}},
 'notes':['Semi-transparent RGBA textures use glTF alphaMode BLEND.','No animation, camera, lights or interactive controls embedded.','Synthetic forward model, not field measurements or an inversion result.']
}
scene.metadata={'title':config['title'],'revision':6,'units':'meters','illustrative':True,'description':'Scanned CC0 surface assets; smoothed presentation source envelopes based on the parametric model; Geoana forward-calculated magnetic response.','asset_credits':'Rock Face 01: Dario Barresi; Aerial Grass Rock: Rob Tuytel; Boulder 01: Rico Cilliers; Poly Haven; CC0.'}
# Supply tangent frames for the imported normal maps in the exported GLB.
for mesh in scene.geometry.values():
 if mesh.visual.kind!='texture' or mesh.visual.material.normalTexture is None:continue
 # A few collapsed boundary vertices in the reduced scan have cancelling
 # averaged normals. Use their largest incident face as a stable local frame.
 fixed=mesh.vertex_normals.copy();length=np.linalg.norm(fixed,axis=1)
 for idx in np.where(length<1e-8)[0]:
  adjacent=mesh.vertex_faces[idx];adjacent=adjacent[adjacent>=0]
  face=adjacent[np.argmax(mesh.area_faces[adjacent])]
  fixed[idx]=mesh.face_normals[face]
 fixed/=np.linalg.norm(fixed,axis=1)[:,None];mesh.vertex_normals=fixed
 uv=mesh.visual.uv;v=mesh.vertices;f=mesh.faces
 e1=v[f[:,1]]-v[f[:,0]];e2=v[f[:,2]]-v[f[:,0]]
 d1=uv[f[:,1]]-uv[f[:,0]];d2=uv[f[:,2]]-uv[f[:,0]]
 det=d1[:,0]*d2[:,1]-d1[:,1]*d2[:,0]
 inv=np.divide(1,det,out=np.zeros_like(det),where=np.abs(det)>1e-12)
 t=(e1*d2[:,1,None]-e2*d1[:,1,None])*inv[:,None]
 b=(e2*d1[:,0,None]-e1*d2[:,0,None])*inv[:,None]
 ta=np.zeros_like(v);ba=np.zeros_like(v)
 for k in range(3):np.add.at(ta,f[:,k],t);np.add.at(ba,f[:,k],b)
 n=mesh.vertex_normals;ta-=n*np.einsum('ij,ij->i',n,ta)[:,None]
 norm=np.linalg.norm(ta,axis=1);bad=norm<1e-10
 if np.any(bad):
  ref=np.tile([1.,0.,0.],(bad.sum(),1));ref[np.abs(n[bad,0])>.9]=[0,1,0]
  ta[bad]=np.cross(ref,n[bad]);norm=np.linalg.norm(ta,axis=1)
 ta/=norm[:,None];sign=np.where(np.einsum('ij,ij->i',np.cross(n,ta),ba)<0,-1.,1.)
 mesh.vertex_attributes['TANGENT']=np.c_[ta,sign].astype(np.float32)
def finalize_tree(tree):
 for mesh in tree['meshes']:
  for primitive in mesh['primitives']:
   attrs=primitive['attributes']
   if '_TANGENT' in attrs:attrs['TANGENT']=attrs.pop('_TANGENT')
   for accessor in primitive['attributes'].values():tree['bufferViews'][tree['accessors'][accessor]['bufferView']]['target']=34962
   tree['bufferViews'][tree['accessors'][primitive['indices']]['bufferView']]['target']=34963
glb=tm.exchange.gltf.export_glb(scene,include_normals=True,tree_postprocessor=finalize_tree)
(OUT/'3XMAG_Magnetic_Survey.glb').write_bytes(glb)
(OUT/'scene_config.json').write_text(json.dumps(config,indent=2))
stats={'file':'3XMAG_Magnetic_Survey.glb','revision':6,'size_bytes':len(glb),'size_MB':round(len(glb)/1e6,3),'triangles':sum(len(m.faces) for m in scene.geometry.values()),'mesh_objects':len(scene.geometry),'units':'metres','up_axis':'+Y','max_texture_px':1024}
(OUT/'model_validation.json').write_text(json.dumps(stats,indent=2));print(json.dumps(stats),flush=True)

def render():
 import pyrender
 loaded=tm.load(OUT/'3XMAG_Magnetic_Survey.glb',force='scene')
 ps=pyrender.Scene(bg_color=[.025,.044,.061,0],ambient_light=[.42,.46,.49])
 for name in loaded.graph.nodes_geometry:
  transform,geom=loaded.graph[name];mesh=loaded.geometry[geom]
  ps.add(pyrender.Mesh.from_trimesh(mesh,smooth=True),pose=transform,name=name)
 def lookat(eye,target):
  eye=np.array(eye,float);target=np.array(target,float);z=eye-target;z/=np.linalg.norm(z);x=np.cross([0,1,0],z);x/=np.linalg.norm(x);y=np.cross(z,x)
  pose=np.eye(4);pose[:3,:3]=np.stack([x,y,z],axis=1);pose[:3,3]=eye;return pose
 for pos,power,col in [([30,150,100],2.3,[.86,.95,1]),([-100,80,-50],1.6,[.48,.82,1]),([110,20,-90],1.7,[1,.7,.4])]:ps.add(pyrender.DirectionalLight(color=col,intensity=power),pose=lookat(pos,[0,0,0]))
 cam=pyrender.PerspectiveCamera(yfov=np.radians(35),znear=.1,zfar=1200);pose=lookat(config['camera']['position'],config['camera']['target']);cn=ps.add(cam,pose=pose)
 renderer=pyrender.OffscreenRenderer(2200,1700);color,depth=renderer.render(ps,flags=pyrender.RenderFlags.RGBA)
 # Retain all transparency and geometry when cropping.
 ys,xs=np.where(color[:,:,3]>4);crop=(max(0,xs.min()-24),max(0,ys.min()-24),min(2200,xs.max()+25),min(1700,ys.max()+25))
 im=Image.fromarray(color).crop(crop);save_png(im,OUT/'3XMAG_Model_Render.png')
 # Render the composed fallback against its final background to avoid applying
 # alpha twice to pixels already blended by the OpenGL renderer.
 ps.bg_color=np.array([7,14,21,255],dtype=float)/255
 opaque,_=renderer.render(ps,flags=pyrender.RenderFlags.RGBA)
 im=Image.fromarray(opaque).crop(crop).convert('RGB')
 from scientific_plate import compose_overview
 ps.set_pose(cn,lookat(world([cx+7,cy-10,cz+5]),world([cx,cy,cz-1.8])))
 renderer.viewport_width=1400;renderer.viewport_height=1100;c,_=renderer.render(ps,flags=pyrender.RenderFlags.RGBA);save_png(Image.fromarray(c),OUT/'3XMAG_UAV_Detail.png')
 compose_overview(im,OUT/'3XMAG_Survey_Preview.png',Image.fromarray(c).convert('RGB'))
 # Alternate geology view removes data acquisition layers for interpretation.
 hidden=[]
 for node in list(ps.mesh_nodes):
  if any(node.name in scene.graph.transforms.children.get(g,[]) for g in ['Survey_Lines','Survey_Profile','UAV','Magnetic_Data']):hidden.append(node)
 for node in hidden:ps.remove_node(node)
 ps.set_pose(cn,pose);renderer.viewport_width=1800;renderer.viewport_height=1400;c,_=renderer.render(ps,flags=pyrender.RenderFlags.RGBA);save_png(Image.fromarray(c),OUT/'3XMAG_Geology_Detail.png')
 # Isolated target presentation uses the same exported geometry and materials.
 for node in list(ps.mesh_nodes):
  if not node.name.startswith(('Target_01_','Target_02_')) or 'Label' in node.name:ps.remove_node(node)
 ps.set_pose(cn,lookat(world([62,-81,29]),world([15,-3,-12])))
 renderer.viewport_width=1800;renderer.viewport_height=1450
 c,_=renderer.render(ps,flags=pyrender.RenderFlags.RGBA)
 mineral=Image.fromarray(c).convert('RGB');d=ImageDraw.Draw(mineral)
 d.text((70,52),'3XMAG / SUSCEPTIBILITY MODEL',font=ImageFont.truetype(BOLD,35),fill=(226,235,222))
 d.text((70,111),'T01 + T02 / SYNTHETIC SOURCES / 2 m CELLS',font=ImageFont.truetype(MONO,19),fill=(120,171,177))
 d.line([(70,156),(1730,156)],fill=(49,81,95),width=2)
 d.text((70,1300),'T01  CHI 0.025 SI              T02  CHI 0.050 SI              ENU / METRES',font=ImageFont.truetype(MONO,20),fill=(205,216,208))
 d.text((70,1350),'These source cells generate the magnetic map. Assumed geometry; no mineral identification.',font=ImageFont.truetype(FONT,20),fill=(126,163,171))
 save_png(mineral,OUT/'3XMAG_Mineral_Detail.png')
 save_png(mineral,OUT/'3XMAG_Source_Model.png')
 renderer.delete();print('Rendered delivered GLB: overview, UAV, geology and mineral detail',flush=True)

if __name__=='__main__':render()
