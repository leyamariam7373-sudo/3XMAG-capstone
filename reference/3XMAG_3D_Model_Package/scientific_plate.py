"""Publication-style report plate built from the final GLB render and computed data."""
import io,os
import numpy as np
from PIL import Image,ImageDraw,ImageFont
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap,Normalize
from scipy.interpolate import RegularGridInterpolator
from magnetic_model import GRID,GX,GY,COMPONENTS,PARAMS,CENTERS,IDS,field_nt

FONT='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
BOLD='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
MONO='/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf'
BG='#070e15';FG='#dce5dc';MUTED='#81999e';GRIDCOL='#263a44';LIME='#cfe58d'
plt.rcParams.update({'font.family':'DejaVu Sans','font.size':10,'text.color':FG,'axes.labelcolor':MUTED,'xtick.color':MUTED,'ytick.color':MUTED,'axes.edgecolor':GRIDCOL,'axes.facecolor':BG,'figure.facecolor':BG,'grid.color':GRIDCOL,'axes.titleweight':'bold'})

def fig_image(fig):
 b=io.BytesIO();fig.savefig(b,format='png',dpi=150,facecolor=BG);plt.close(fig);b.seek(0);return Image.open(b).convert('RGB')

def map_image():
 fig,ax=plt.subplots(figsize=(4.4,4.6),dpi=150);fig.subplots_adjust(left=.15,right=.94,bottom=.20,top=.97)
 cmap=LinearSegmentedColormap.from_list('survey',[(0,'#3a91b9'),(3/35,'#62adb7'),(5/35,'#27363c'),(15/35,'#c19747'),(1,'#f7c960')])
 # Linear nT colour scale, identical stops to the terrain-draped atlas.
 im=ax.pcolormesh(GX,GY,GRID.T,cmap=cmap,norm=Normalize(vmin=-5,vmax=30),shading='auto',rasterized=True)
 ax.contour(GX,GY,GRID.T,levels=[-4,-2,0,5,10,15,20,25],colors='#cedbd0',linewidths=.4,alpha=.65)
 for y in [-34,-24,-4,6,16,26,36]:ax.plot([-44,44],[y,y],color='#aebbb7',lw=.35,alpha=.4)
 ax.plot([-44,44],[-14,-14],color=LIME,lw=1.3);ax.text(-47,-11,'P01',fontsize=8,color=LIME)
 for ident,xy in [('T01',(8,-1)),('T02',(30,14))]:
  x,y=xy;ax.plot([x-2,x+2],[y,y],color='white',lw=.7);ax.plot([x,x],[y-2,y+2],color='white',lw=.7)
  ax.annotate(ident,xy,(x+4,y+6),fontsize=8,color='white')
 ax.set(xlim=(-50,50),ylim=(-42,42),xlabel='Easting / m',ylabel='Northing / m',aspect='equal');ax.set_xticks([-40,0,40]);ax.set_yticks([-40,0,40])
 cb=fig.colorbar(im,ax=ax,orientation='horizontal',fraction=.065,pad=.20,aspect=28,ticks=[-5,0,10,20,30]);cb.set_label('Calculated ΔT / nT',fontsize=9);cb.ax.tick_params(labelsize=8)
 return fig_image(fig)

def profile_image():
 fig,ax=plt.subplots(figsize=(4.4,2.7),dpi=150);fig.subplots_adjust(left=.16,right=.96,bottom=.27,top=.97)
 x=np.linspace(-44,44,177);y=np.full_like(x,-14);p=np.c_[x,y]
 b=RegularGridInterpolator((GX,GY),COMPONENTS)(p)
 for k,label,col in [(0,'Bx / E','#78adc8'),(1,'By / N','#cfe58d'),(2,'Bz / up','#d59c59')]:ax.plot(x,b[:,k],lw=1.05,color=col,label=label)
 ax.plot(x,field_nt(x,y),color='#e4ece4',lw=1.5,label='ΔT')
 ax.axhline(0,color=GRIDCOL,lw=.6);ax.grid(alpha=.6,lw=.45)
 ax.set(xlim=(-44,44),xlabel='Easting / m',ylabel='Anomaly / nT');ax.set_xticks([-40,0,40])
 ax.legend(loc='lower left',bbox_to_anchor=(-.05,-.40),ncol=4,fontsize=7.5,frameon=False,labelcolor=FG,handlelength=1.2,columnspacing=.8)
 return fig_image(fig)

def compose_overview(model,path,uav=None):
 W,H=2600,1800;canvas=Image.new('RGB',(W,H),BG);d=ImageDraw.Draw(canvas)
 def text(x,y,t,size=22,color=FG,font=MONO):d.text((x,y),t,font=ImageFont.truetype(font,size),fill=color)
 d.rectangle((64,64,72,184),fill=LIME)
 text(96,51,'3XMAG',58,font=BOLD);text(100,129,'SUBSURFACE INTELLIGENCE',27,font=FONT)
 text(1690,64,'MODEL 05 / SCIENTIFIC DEMONSTRATION',21,color=LIME)
 text(1690,106,'SYNTHETIC DATA  •  LOCAL ENU  •  METRES',17,color=MUTED)
 text(100,186,'UAV MAGNETOMETRY  /  SOURCE MODEL + CALCULATED RESPONSE',21,color=MUTED)
 d.line((64,241,2536,241),fill=GRIDCOL,width=2)
 d.line((1830,280,1830,1555),fill=GRIDCOL,width=2)
 text(70,276,'01 / SURVEY VOLUME',22,color=LIME)
 text(70,314,'Scanned terrain context. Subsurface geometry is assumed.',19,color=MUTED,font=FONT)
 ratio=min(1740/model.width,1150/model.height);m=model.resize((round(model.width*ratio),round(model.height*ratio)),Image.Resampling.LANCZOS)
 ox=70+(1740-m.width)//2;oy=370+(1150-m.height)//2;canvas.paste(m,(ox,oy));d=ImageDraw.Draw(canvas)
 # Registration corners provide a restrained technical frame.
 for x,y,sx,sy in [(70,370,1,1),(1795,370,-1,1),(70,1520,1,-1),(1795,1520,-1,-1)]:
  d.line((x,y,x+32*sx,y),fill='#668179',width=2);d.line((x,y,x,y+32*sy),fill='#668179',width=2)
 if uav is not None:
  u=uav.copy();u.thumbnail((340,250),Image.Resampling.LANCZOS);canvas.paste(u,(80,392));d=ImageDraw.Draw(canvas)
  text(95,625,'UAV + SUSPENDED SENSOR',14,color=LIME);text(95,650,'Schematic platform',14,color=MUTED)
 text(1870,276,'02 / TOTAL-FIELD ANOMALY',22,color=LIME)
 text(1870,315,'Sensor +15 m above base terrain',18,color=MUTED,font=FONT)
 canvas.paste(map_image().resize((650,680),Image.Resampling.LANCZOS),(1860,355));d=ImageDraw.Draw(canvas)
 text(1870,1045,'03 / PROFILE P01',22,color=LIME)
 text(1870,1084,'Northing -14 m / vector components + ΔT',17,color=MUTED,font=FONT)
 canvas.paste(profile_image().resize((650,400),Image.Resampling.LANCZOS),(1860,1122));d=ImageDraw.Draw(canvas)
 text(1870,1534,'T01 / T02 marks = model centres',16,color=MUTED)
 d.line((64,1585,2536,1585),fill=GRIDCOL,width=2)
 for x,heading,detail in [(70,'ACQUISITION','15 m sensor height  /  10 m line spacing'),(900,'SOURCE MODEL','911 prisms  /  2 m cells  /  χ 0.025–0.050 SI'),(1830,'INDUCING FIELD','50,000 nT  /  I +65°  /  D 0°')]:
  text(x,1613,heading,19,color=LIME);text(x,1654,detail,17,color=FG,font=FONT)
 text(70,1727,'Forward calculation: Geoana. No inversion or field measurements. No mineral identification from magnetics alone.',17,color=MUTED,font=FONT)
 text(1830,1727,'SCAN ASSETS / POLY HAVEN / CC0',15,color=MUTED)
 b=io.BytesIO();canvas.save(b,format='PNG');tmp=path.with_suffix('.png.tmp')
 with open(tmp,'wb') as f:f.write(b.getvalue());f.flush();os.fsync(f.fileno())
 os.replace(tmp,path)
