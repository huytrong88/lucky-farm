"""Original, low-poly mobility and sports meshes (GLB, Y-up)."""
import importlib.util, pathlib, math
from math import sin,cos,pi
p=pathlib.Path(__file__).with_name('build-city-assets.py')
spec=importlib.util.spec_from_file_location('city_assets',p);c=importlib.util.module_from_spec(spec);spec.loader.exec_module(c)
Model,P=c.Model,c.P
P.update({'pitch':'4A9B50','stripe':'58AD5D','turf':'70B962','track':'BA5E45','seat':'5385BE','skin':'EAB589','skin2':'BE855C','hair':'584030','silverhair':'D6D7CD','shirt':'3C87BA','dress':'BC72B0','pants':'374B65','left-leg':'374B65','right-leg':'374B65','left-shoe':'3B3632','right-shoe':'3B3632','left-arm':'EAB589','right-arm':'EAB589','navy':'35566B'})
def football(stadium=False):
 m=Model();w,d=(12,10) if stadium else (9,6)
 m.base(w,d,'pave');fw,fd=(7.4,5.2) if stadium else (8.4,5.4)
 m.box(0,.22,0,fw,.06,fd,'pitch',0)
 for i in range(8):
  if i%2==0:m.box(-fw/2+fw*(i+.5)/8,.255,0,fw/8,.012,fd,'stripe',0)
 for x in [-fw/2+.18,fw/2-.18]:m.box(x,.268,0,.035,.01,fd-.36,'line',0)
 for z in [-fd/2+.18,fd/2-.18,0]:m.box(0,.268,z,fw-.36,.01,.035,'line',0)
 for i in range(24):
  a,b=i*2*pi/24,(i+1)*2*pi/24
  m.beam((cos(a)*.75,.272,sin(a)*.75),(cos(b)*.75,.272,sin(b)*.75),.017,'white',5)
 for s in [-1,1]:
  z=s*(fd/2-.22)
  for x in [-.85,.85]:
   m.beam((x,.27,z),(x,.87,z),.035,'white',6);m.beam((x,.87,z),(x,.27,z+s*.28),.023,'white',6)
  m.beam((-.85,.87,z),(.85,.87,z),.035,'white',8)
  for x in [-1.4,1.4]:m.box(x,.268,z-s*.58,.035,.01,1.1,'line',0)
  m.box(0,.268,z-s*1.12,2.8,.01,.035,'line',0)
 if stadium:
  for side in [-1,1]:
   for j in range(4):
    x=side*(4.05+j*.40)
    m.box(x,.44+j*.31,0,.48,.44+j*.31,8.1,'stone',.03)
    for z in [-3.55,-2.8,-2.05,-1.3,-.55,.55,1.3,2.05,2.8,3.55]:
     m.box(x,.72+j*.46,z,.33,.18,.52,'seat' if j%2 else 'blue',.015)
   m.box(side*5.45,2.5,0,.14,1.7,8.6,'steel');m.box(side*4.9,3.4,0,1.4,.18,8.8,'roof',.04)
   for x in [-3.5,3.5]:
    m.beam((x,.25,side*4.4),(x,3.35,side*4.4),.06,'steel')
    m.box(x,3.35,side*4.4,.75,.26,.22,'light',.015)
  for side in [-1,1]:
   m.box(0,.42,side*4.55,3.9,.40,.65,'stone')
   m.box(0,.86,side*4.65,2.6,.50,.12,'glassdark')
 m.export('city-stadium-v1' if stadium else 'city-football-v1')
def grass():
 m=Model();m.box(0,.035,0,3,.07,3,'turf',0)
 # Color variation inside tile, no curb so neighboring tiles join seamlessly.
 for i in range(4):
  for j in range(4):
   if (i+j)%3==0:m.box(-1.125+i*.75,.071,-1.125+j*.75,.75,.003,.75,'grass',0)
 m.export('city-grass-v1')
def runway():
 m=Model();m.box(0,.045,0,3,.09,3,'asphalt',0)
 for x in [-1.33,1.33]:m.box(x,.094,0,.065,.008,3,'white',0)
 m.box(0,.095,0,.075,.009,1.35,'white',0)
 for x in [-1.45,1.45]:
  for z in [-1,1]:m.box(x,.12,z,.095,.055,.095,'light',.008)
 m.export('city-runway-v1')
def rail(turn):
 m=Model();m.box(0,.035,0,3,.07,3,'grass',0)
 # Quarter-circle centerline inside the square, or straight along Z.
 points=[(0,-1.5+i*.25) for i in range(5)]+[(.35-.35*cos(i*pi/2/6),-.35+.35*sin(i*pi/2/6)) for i in range(7)]+[(.5+i*.25,0) for i in range(5)] if turn else [(0,-1.5+i*.25) for i in range(13)]
 for i,(x,z) in enumerate(points):
  a=points[max(i-1,0)];b=points[min(i+1,len(points)-1)]
  theta=math.atan2(b[0]-a[0],b[1]-a[1])
  m.box(x,.08,z,1.34,.07,.31,'stone',0,theta)
  if i%2==0:m.box(x,.135,z,1.18,.07,.18,'wood',0,theta)
 for side in [-1,1]:
  offsets=[]
  for i,(x,z) in enumerate(points):
   a=points[max(i-1,0)];b=points[min(i+1,len(points)-1)];theta=math.atan2(b[0]-a[0],b[1]-a[1])
   offsets.append((x+side*.40*cos(theta),.195,z-side*.40*sin(theta)))
  for a,b in zip(offsets,offsets[1:]):m.beam(a,b,.049,'metal',6)
 # Clamp track ends to the modular square without enlarging the snap footprint.
 for verts,normal,idx in m.groups.values():
  for i,(x,y,z) in enumerate(verts):verts[i]=(max(-1.5,min(1.5,x)),y,max(-1.5,min(1.5,z)))
 m.export('city-rail-turn-v1' if turn else 'city-rail-straight-v1')
def plane():
 m=Model()
 m.beam((0,.55,-1.55),(0,.55,1.28),.29,'white',12,.29)
 m.beam((0,.55,1.28),(0,.58,1.72),.29,'white',12,.025);m.beam((0,.55,-1.55),(0,.57,-1.82),.29,'white',12,.04)
 m.box(0,.67,1.15,.42,.16,.47,'glassdark',.065)
 for s in [-1,1]:
  m.box(s*.97,.53,-.08,1.65,.095,.59,'white',.025, s*.24)
  m.beam((s*.77,.36,-.3),(s*.77,.36,.43),.19,'steel',10);m.beam((s*.77,.36,.43),(s*.77,.36,.45),.135,'black',10)
  m.box(s*.49,.64,-1.42,.84,.08,.36,'blue',.02,s*.27)
  for j in range(7):m.box(s*.285,.64,-1.1+j*.3,.022,.11,.13,'glassdark',.008)
  m.beam((s*.26,.19,-.35),(s*.26,.19,-.18),.13,'rubber',8)
 m.box(0,1.02,-1.47,.10,.91,.48,'blue',.01,-.05)
 m.beam((-.075,.14,1.08),(.075,.14,1.08),.13,'rubber',8)
 m.export('city-plane-v1')
def train():
 m=Model()
 m.box(0,.66,0,1.05,.94,2.72,'white',.13);m.box(0,.39,0,1.08,.21,2.65,'blue')
 m.box(0,1.15,0,.95,.18,2.52,'steel',.05)
 for s in [-1,1]:
  for z in [-.88,-.32,.32,.88]:
   m.box(s*.532,.86,z,.045,.43,.42,'glassdark',.018)
  m.box(s*.53,.53,.03,.045,.50,.30,'navy',.012)
  for z in [-.82,.82]:m.beam((s*.46,.18,z),(s*.58,.18,z),.16,'rubber',9)
 for z in [-1.37,1.37]:
  m.box(0,.88,z,.82,.43,.065,'glassdark',.055)
  for x in [-.32,.32]:m.box(x,.49,z,.15,.1,.07,'light')
 m.box(0,1.31,-.44,.48,.18,.53,'steel')
 m.export('city-train-v1')
def person(kind):
 m=Model()
 settings={'man':('shirt','hair','skin',1),'woman':('purple','hair','skin2',.94),'child':('yellow','hair','skin',.70),'dress':('dress','hair','skin',.93),'elder':('greenroof','silverhair','skin',.89)}
 shirt,hair,skin,scale=settings[kind]
 # Limbs have named materials for independent walk articulation in Three.js.
 for side,part in [(-1,'left'),(1,'right')]:
  P[part+'-arm']=P[skin];P[part+'-leg']=P['pants'] if kind!='dress' else P[skin]
  x=side*.116
  m.beam((x,.12,.01),(x,.67,0),.091,part+'-leg',9,.095)
  m.box(x,.07,.065,.19,.14,.30,part+'-shoe',.035)
  m.beam((side*.255,.58,.015),(side*.205,1.02,0),.065,part+'-arm',8,.085)
  m.box(side*.217,.935,0,.14,.24,.17,shirt,.035)
 if kind=='dress':
  m.cyl(0,.72,0,.27,.49,shirt,12,.17)
 else:m.box(0,.83,0,.38,.40,.24,shirt,.055)
 m.cyl(0,1.065,0,.077,.13,skin,9)
 m.cyl(0,1.23,0,.158,.31,skin,12,.125)
 m.cyl(0,1.37,-.025,.163,.115,hair,12,.11)
 if kind in ('woman','dress'):m.box(0,1.20,-.114,.28,.30,.13,hair,.045)
 for x in [-.057,.057]:m.box(x,1.25,.142,.024,.027,.018,'charcoal',.003)
 if kind=='elder':
  m.box(0,1.25,.158,.23,.027,.018,'charcoal',.002)
  m.beam((.29,.025,.16),(.29,.63,.16),.024,'wood',8)
 for v,n,idx in m.groups.values():
  for i,(x,y,z) in enumerate(v):v[i]=(x*scale,y*scale,z*scale)
 m.export('city-person-'+kind+'-v1')
if __name__=='__main__':
 football();football(True);grass();runway();rail(False);rail(True);plane();train()
 for kind in ['man','woman','child','dress','elder']:person(kind)
