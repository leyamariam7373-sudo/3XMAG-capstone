"""Synthetic induced-magnetization prism model. ENU metres, Tesla internally.
The illustrative targets are defined here; image colours do not define the physics.
"""
import json, hashlib
import numpy as np
from scipy.constants import mu_0
from scipy.interpolate import RegularGridInterpolator
from geoana.em.static import MagneticPrism
from geometry_core import OUT, h

PARAMS={'background_nT':50000.,'inclination_deg':65.,'declination_deg':0.,
 'sensor_height_above_base_terrain_m':15.,'cell_size_m':2.,'map_spacing_m':2.,
 'T01_susceptibility_SI':.025,'T02_susceptibility_SI':.05,
 'assumptions':['Synthetic local ENU site; no geographic coordinates',
 'Uniform induced magnetization M = chi B0 / mu0 in each cell',
 'Zero remanence, no self-demagnetization or interactions',
 'Background geology and visual surface scans have zero susceptibility contrast',
 'No inversion, noise, instrument drift or survey-error model']}
inc=np.radians(PARAMS['inclination_deg']);dec=np.radians(PARAMS['declination_deg'])
DIRECTION=np.array([np.cos(inc)*np.sin(dec),np.cos(inc)*np.cos(dec),-np.sin(inc)])
B0=PARAMS['background_nT']*1e-9*DIRECTION
CELL=PARAMS['cell_size_m']

def level(x,y,z,target=1):
 if target==1:
  return ((x-8-.20*y-.28*(z+13))/6.)**2+((y+1)/30.)**2+((z+13)/9.)**2
 return ((x-30-.15*(z+7))/4.5)**2+((y-14)/8.)**2+((z+7)/4.)**2

def source_cells(step=2.):
 x,y,z=np.meshgrid(np.arange(-6+step/2,40,step),np.arange(-34+step/2,34,step),np.arange(-24+step/2,0,step),indexing='ij')
 p=np.c_[x.ravel(),y.ravel(),z.ravel()]
 mask1=level(*p.T,1)<=1;mask2=(level(*p.T,2)<=1)&~mask1
 return p[mask1|mask2],np.where(mask1[mask1|mask2],.025,.05),np.where(mask1[mask1|mask2],1,2)

CENTERS,CHI,IDS=source_cells(CELL)

def response(points,centers=CENTERS,chi=CHI,step=CELL):
 points=np.asarray(points,float);out=np.zeros_like(points)
 for c,k in zip(centers,chi):
  out+=MagneticPrism(c-step/2,c+step/2,magnetization=k*B0/mu_0).magnetic_flux_density(points)
 return out

GX=np.arange(-50,50.1,2.);GY=np.arange(-42,42.1,2.)
cache=OUT/'synthetic_field.npz'
key=hashlib.sha256(json.dumps(PARAMS,sort_keys=True).encode()+CENTERS.tobytes()).hexdigest()
cached=np.load(cache) if cache.exists() else None
if cached is None or str(cached['key'])!=key:
 xx,yy=np.meshgrid(GX,GY,indexing='ij');zz=h(xx,yy)+PARAMS['sensor_height_above_base_terrain_m']
 pts=np.c_[xx.ravel(),yy.ravel(),zz.ravel()]
 bs=response(pts);tmi=(np.linalg.norm(bs+B0,axis=1)-np.linalg.norm(B0))*1e9
 np.savez_compressed(cache,key=key,x=GX,y=GY,sensor_z=zz,b_xyz_nT=bs.reshape(len(GX),len(GY),3)*1e9,tmi_nT=tmi.reshape(len(GX),len(GY)))
cached=np.load(cache);GRID=cached['tmi_nT'];COMPONENTS=cached['b_xyz_nT']
_interp=RegularGridInterpolator((GX,GY),GRID,bounds_error=True)

def field_nt(x,y):
 x,y=np.broadcast_arrays(x,y)
 return _interp(np.c_[x.ravel(),y.ravel()]).reshape(x.shape)

PARAMS.update(source_cell_count=len(CENTERS),T01_volume_m3=float(sum(IDS==1)*CELL**3),T02_volume_m3=float(sum(IDS==2)*CELL**3),tmi_min_nT=float(GRID.min()),tmi_max_nT=float(GRID.max()),method='Geoana analytic uniformly magnetized rectangular prisms; summed vector field; exact scalar magnitude difference',map_display='Response at sensor height draped near the terrain for display; not a ground measurement')
(OUT/'scientific_model.json').write_text(json.dumps(PARAMS,indent=2))
xx,yy=np.meshgrid(GX,GY,indexing='ij')
np.savetxt(OUT/'synthetic_survey.csv',np.c_[xx.ravel(),yy.ravel(),cached['sensor_z'].ravel(),COMPONENTS.reshape(-1,3),GRID.ravel()],delimiter=',',header='east_m,north_m,elevation_m,Bx_nT,By_nT,Bz_up_nT,delta_T_nT',comments='',fmt='%.7f')
np.savetxt(OUT/'susceptibility_cells.csv',np.c_[CENTERS,CHI,IDS],delimiter=',',header='east_m,north_m,elevation_m,chi_SI,target_id',comments='',fmt='%.7f')

def verify():
 # Independent analytic dipole far-field check for one prism.
 c=np.array([0.,0.,0.]);mag=np.array([.2,.3,-1.]);p=np.array([[140.,-120.,180.]])
 exact=MagneticPrism(c-1,c+1,magnetization=mag).magnetic_flux_density(p)
 r=p[0];rn=np.linalg.norm(r);moment=8*mag
 dip=mu_0/(4*np.pi)*(3*r*np.dot(moment,r)/rn**5-moment/rn**3)
 far=float(np.linalg.norm(exact[0]-dip)/np.linalg.norm(dip))
 probes=np.array([[10.,-14.,float(h(10,-14))+15],[30.,14.,float(h(30,14))+15],[-30.,20.,float(h(-30,20))+15]])
 coarse=response(probes);cc,kk,_=source_cells(1.);fine=response(probes,cc,kk,1.)
 coarse_t=(np.linalg.norm(B0+coarse,axis=1)-np.linalg.norm(B0))*1e9
 fine_t=(np.linalg.norm(B0+fine,axis=1)-np.linalg.norm(B0))*1e9
 linear=float(np.max(np.abs(response(probes,chi=CHI*2)-coarse*2)))
 report={'far_field_prism_vs_dipole_relative_error':far,'magnetization_linearity_max_error_T':linear,'source_grid_refinement_2m_vs_1m':{'probe_points_ENU_m':probes.tolist(),'coarse_tmi_nT':coarse_t.tolist(),'fine_tmi_nT':fine_t.tolist(),'max_absolute_difference_nT':float(np.max(np.abs(coarse_t-fine_t)))},'finite_grid_values':bool(np.isfinite(GRID).all()),'not_field_validation':True}
 assert far<1e-3 and linear<1e-14 and np.isfinite(GRID).all()
 (OUT/'scientific_validation.json').write_text(json.dumps(report,indent=2));return report

if __name__=='__main__': print(json.dumps(verify(),indent=2))
