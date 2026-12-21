"""Lucky Farm original landscape and civic models. All meshes are batched GLB."""
from pathlib import Path
import sys, math, random
from math import sin,cos,pi,sqrt
sys.path.insert(0,str(Path(__file__).resolve().parent))
import importlib.util
spec=importlib.util.spec_from_file_location("build_city_assets",Path(__file__).with_name("build-city-assets.py"))
city=importlib.util.module_from_spec(spec);spec.loader.exec_module(city)
Model,P,tower=city.Model,city.P,city.tower
P.update({
 'lake-deep':'4D99B3','lake-mid':'58ADC1','lake-shallow':'77C3C8','lake-edge':'96D0CC',
 'bank':'A4BE75','shore':'C3CDA2','meadow':'88B961','meadowlight':'9CC86F','meadowshade':'78A95A',
 'forestground':'83AC5E','forestdeep':'547E49','pine':'497B57','pine2':'719D55','forestleaf':'609653',
 'rock':'7E8A87','rocklight':'A3ACA2','rockdark':'6B7D7D','ridge':'829898','scree':'A9B5AA',
 'snow':'EDF0E5','snowshade':'C9DDDD','poolblue':'60BED7','pooltile':'77A9B8','schoolblue':'6386A8',
 'court':'78AD9A','cream2':'E9D5A3','medicalblue':'68A7B8'
})
def circle(n,rx,rz,phase=0,rough=.10):
 return [(rx*(1+rough*sin(3*t+phase)+rough*.55*cos(5*t-1.2))*cos(t),rz*(1+rough*sin(3*t+phase)+rough*.55*cos(5*t-1.2))*sin(t)) for t in [i*2*pi/n for i in range(n)]]
def bridge(m,lo,hi,material):
 for i in range(len(lo)):
  j=(i+1)%len(lo);ma=material(i) if callable(material) else material
  m.face([lo[i],lo[j],hi[j]],ma,(0,1,0));m.face([lo[i],hi[j],hi[i]],ma,(0,1,0))
def fan(m,ring,center,material):
 for i in range(len(ring)):
  ma=material(i) if callable(material) else material
  m.face([ring[i],ring[(i+1)%len(ring)],center],ma,(0,1,0))
def pebble(m,x,y,z,r):
 m.cyl(x,y+r*.18,z,r*.80,r*.34,'rockdark',6,r)
 m.cyl(x,y+r*.46,z,r,r*.24,'rock',6,r*.58)
def conifer(m,x,z,s=1,y=0,ma='pine'):
 m.cyl(x,y+.43*s,z,.11*s,.85*s,'cedar',6)
 for r,h,cy in [(.60,.90,1.0),(.49,.86,1.52),(.36,.85,2.0)]:
  m.cyl(x,y+cy*s,z,r*s,h*s,ma,9,.045*s)
def pool():
 m=Model();m.base(7.6,5.8)
 # Pale limestone deck and inset pool water with a subtle cyan edge.
 m.box(-.75,.235,-.15,5.7,.16,4.60,'white',.12)
 m.box(-.75,.328,-.15,5.40,.055,4.30,'pooltile',.08)
 m.box(-.75,.36,-.15,5.19,.04,4.08,'poolblue',.08)
 for x in [-2.50,-.9,.70]:
  for z in [-1.3,.3,1.3]:m.box(x,.385,z,.63,.006,.023,'reflection',0,rot=.2)
 # stepped shallow end and metal ladder
 for j in range(3):m.box(-2.91+j*.24,.36+j*.011,-.15,.23,.045,1.05,'lake-edge',.02)
 for z in [.76,1.26]:
  m.beam((1.80,.37,z),(1.80,.78,z),.040,'metal',8);m.beam((1.80,.78,z),(2.07,.94,z),.04,'metal',8);m.beam((2.07,.94,z),(2.27,.34,z),.04,'metal',8)
 for z in [-1.75,.25,1.82]:
  m.box(2.71,.31,z,1.30,.20,.59,'wood');m.box(2.69,.46,z,1.19,.15,.52,'sand');m.box(3.18,.61,z,.27,.32,.53,'sand')
 m.cyl(2.78,1.06,-.48,.04,1.7,'cedar');m.cyl(2.78,1.95,-.48,.85,.29,'blue',12,.06)
 m.planter(-2.3,2.6,1.7);m.export('city-swimming-pool-v1')
def lake():
 m=Model();N=72
 # Uneven kidney-like shoreline with two bays, no rectilinear plinth.
 pts=[]
 for i in range(N):
  t=i*2*pi/N;r=1+.125*sin(3*t+.75)+.075*cos(5*t-1.25)+.07*cos(2*t+.30)
  pts.append((6.95*r*cos(t)+.65*sin(2*t),4.75*r*sin(t)+.45*cos(3*t)))
 def ring(k,y):return [(k*x,y,k*z) for x,z in pts]
 rings=[ring(1.105,.035),ring(1.06,.085),ring(1.014,.105),ring(.976,.075),ring(.91,.062),ring(.75,.061),ring(.49,.060)]
 for i,ma in enumerate(['bank','shore','lake-edge','lake-shallow','lake-mid','lake-deep']):bridge(m,rings[i],rings[i+1],ma)
 fan(m,rings[-1],(.50,.060,-.25),'lake-deep')
 # Earth skirt grounds the curving edge; no background terrain block.
 outer=ring(1.105,0)
 for i in range(N):j=(i+1)%N;m.face([outer[i],outer[j],rings[0][j],rings[0][i]],'bank',(pts[i][0],0,pts[i][1]))
 # Short offset curved glints, with subtle color instead of a solid white grid.
 for x,z,ang,length in [(-2.9,-1.2,.1,1.1),(1.8,1.1,-.18,1.0),(-.9,2.0,.12,.75),(3.0,-2.0,.04,.75),(-3.1,1.5,-.18,.6),(.6,-2.15,.12,.7)]:
  for n in range(2):
   p=[(x-length/2+t*length/5,.075,z+.15*n+.045*sin(t*pi/5)+ang*t/5) for t in range(6)]
   for a,b in zip(p,p[1:]):m.face([a,b,(b[0],b[1],b[2]+.025),(a[0],a[1],a[2]+.025)],'lake-edge',(0,1,0))
 # Shoreline reeds and weathered rocks are concentrated in sheltered coves.
 for i in [3,8,12,17,25,30,36,42,48,56,61,68]:
  x,z=pts[i];x*=1.025;z*=1.025
  for j in range(4):
   t=j*1.8;xx=x+cos(t)*.16;zz=z+sin(t)*.16
   m.beam((xx,.10,zz),(xx+.045*cos(t),.49+.05*(j%3),zz+.065*sin(t)),.023,'green',4,.008)
   if j%2==0:m.beam((xx+.045*cos(t),.45,zz+.065*sin(t)),(xx+.045*cos(t),.53,zz+.065*sin(t)),.034,'cedar',5)
  if i%2==0:pebble(m,x*1.02,.085,z*1.02,.21)
 for i in [28,51,66]:
  x,z=pts[i];m.tree(x*1.04,z*1.04,.50,.07)
 # Floating lily pads at the quiet edge.
 for i in [14,15,44,45,46]:
  x,z=pts[i];m.cyl(x*.89,.078,z*.89,.16,.014,'leaf',8)
  if i%2==0:m.bush(x*.89,.10,z*.89,.065,'flower')
 m.export('city-lake-v1')
def hill():
 m=Model();N=36;pts=circle(N,5.95,4.8,.63,.12)
 radii=[1,.80,.60,.39,.18];heights=[.02,.54,1.50,2.39,2.85]
 rings=[]
 for j,(r,h) in enumerate(zip(radii,heights)):
  rings.append([(x*r+.82*(1-r),h+(.20*sin(i*2*pi/N*3+.5)*r*(1-r)*4),z*r-.45*(1-r)) for i,(x,z) in enumerate(pts)])
 for j in range(len(rings)-1):
  bridge(m,rings[j],rings[j+1],lambda i,j=j:['meadow','meadowlight','meadowshade','meadow','meadow'][(i*7+j*3)%5])
 fan(m,rings[-1],(.83,2.94,-.45),lambda i:['meadow','meadowlight','meadow'][(i+1)%3])
 for j,i,sc in [(1,5,.68),(1,21,.75),(2,12,.58),(2,30,.62),(0,34,.65)]:
  x,y,z=rings[j][i];m.tree(x,z,sc,y)
 for j,i in [(1,4),(1,18),(2,15),(2,17),(2,19),(3,27)]:
  x,y,z=rings[j][i];m.bush(x,y+.14,z,.20,'leaflight')
 m.export('city-hill-v1')
def mountain():
 m=Model();N=48;pts=circle(N,7.3,5.6,.45,.12)
 peaks=[(-2.5,-.75,7.8,4.9,4.45),(2.25,.22,6.95,4.45,4.5),(.2,-2.25,8.7,4.4,3.85)]
 def height(x,z):
  val=0
  for px,pz,h,wx,wz in peaks:
   r=sqrt(((x-px)/wx)**2+((z-pz)/wz)**2)
   val=max(val,h*max(0,1-r)**.88)
  return val
 rings=[];radii=[1,.88,.76,.64,.51,.38,.25,.12]
 for j,r in enumerate(radii):
  ring=[]
  for i,(x,z) in enumerate(pts):
   xx=x*r;zz=z*r;y=0.02 if j==0 else max(.04,height(xx,zz)+.14*sin(i*1.77+j*.91))
   ring.append((xx,y,zz))
  rings.append(ring)
 def material(ps,i):
  y=sum(p[1] for p in ps)/3
  if y>6.35:return 'snow' if i%4 else 'snowshade'
  if y>4.9:return ['ridge','rocklight','scree','rock'][i%4]
  if y>2.2:return ['rockdark','rock','rocklight','ridge'][i%4]
  if y>.85:return ['meadowshade','rock','meadow','rocklight'][i%4]
  return ['meadow','meadowshade','meadowlight'][i%3]
 for j in range(len(rings)-1):
  a,b=rings[j],rings[j+1]
  for i in range(N):
   k=(i+1)%N
   for q,tri in enumerate([[a[i],a[k],b[k]],[a[i],b[k],b[i]]]):m.face(tri,material(tri,i*3+j+q),(0,1,0))
 c=(0,height(0,0),0)
 for i in range(N):
  tri=[rings[-1][i],rings[-1][(i+1)%N],c];m.face(tri,material(tri,i),(0,1,0))
 for j,i,s in [(1,1,.62),(1,7,.51),(1,12,.50),(1,21,.58),(1,28,.60),(1,38,.57),(2,16,.50),(1,44,.63)]:
  x,y,z=rings[j][i]
  if y<2.3:conifer(m,x,z,s,y,'pine' if i%2 else 'pine2')
 m.export('city-mountain-v1')
def forest():
 m=Model();N=32;pts=circle(N,6.4,4.9,.55,.13)
 outer=[(x,.035,z) for x,z in pts];inner=[(x*.86,.08,z*.86) for x,z in pts]
 bridge(m,outer,inner,'bank');fan(m,inner,(0,.085,0),lambda i:['forestground','meadowshade','forestground','meadow'][i%4])
 trees=[(-4.2,-1.2,.88,0),(-3.5,1.35,.93,1),(-3.0,-3.0,.84,1),(-1.55,-2.5,1.16,0),(-1.3,.02,1.07,1),(-1.8,2.5,.86,0),(.25,-3.4,.84,0),(.32,-1.35,1.24,0),(.55,1.6,1.08,1),(1.2,3.2,.74,0),(2.1,-2.2,1.05,1),(2.8,.1,1.1,0),(4,-1.65,.83,0),(3.7,2.1,.93,1),(-4.5,1.8,.65,0),(0,-.05,.83,1)]
 for i,(x,z,s,broad) in enumerate(trees):
  if broad:m.tree(x,z,s,.08)
  else:conifer(m,x,z,s,.08,'pine' if i%3 else 'pine2')
 for x,z in [(-4.4,-.5),(-3.1,2.7),(-2.2,-.65),(-.1,3.4),(1.45,.18),(2.2,3),(4.55,.5),(3.65,-2.5)]:
  m.bush(x,.20,z,.28,'leaflight');pebble(m,x+.24,.08,z+.08,.17)
 m.export('city-forest-v1')
def school():
 m=Model();m.base(11.5,9.6,'pave')
 m.box(0,2.16,-1.87,9.2,3.95,4.25,'cream');m.roof(0,4.28,-1.87,9.65,4.70,'schoolblue')
 # Main clock tower, central arched entry and bright yellow wing.
 m.box(0,2.83,.05,2.65,5.29,1.16,'cream2');m.roof(0,5.58,.05,2.98,1.58,'schoolblue')
 m.front(0,1.28,.66,1.85,1.72,'glassdark',2)
 m.box(0,2.35,1.12,2.55,.18,1.40,'schoolblue');m.stairs(0,1.55,2.2)
 m.beam((0,4.37,.66),(0,4.37,.735),.47,'white',20);m.beam((0,4.37,.74),(0,4.64,.74),.036,'charcoal',6);m.beam((0,4.37,.745),(.20,4.27,.745),.032,'charcoal',6)
 for xx in [-3.45,-1.96,1.96,3.45]:
  for y in [1.32,3.12]:m.front(xx,y,.30,1.15,1.06,'glass',2)
 for zz in [-3.05,-1.25]:
  for y in [1.32,3.12]:m.side(4.63,y,zz,1.1,1.03,'glass',2)
 m.box(0,2.17,.32,9.33,.14,.15,'cream2')
 # Small school playground / basketball court with painted boundary.
 m.box(1.45,.225,2.93,6.3,.10,3.15,'court',.05)
 for x in [-1.60,4.50]:m.box(x,.281,2.93,.06,.01,3.00,'line',0)
 for z in [1.45,4.41]:m.box(1.45,.281,z,6.05,.01,.055,'line',0)
 m.box(1.45,.283,2.93,.055,.01,2.94,'line',0)
 for x in [-1.28,4.17]:
  m.cyl(x,.90,2.93,.045,1.25,'metal',8);m.box(x,1.52,2.93,.09,.52,.72,'white');m.beam((x-.12 if x>0 else x+.12,1.35,2.93),(x-.22 if x>0 else x+.22,1.35,2.93),.14,'orange',12)
 m.tree(-4.65,2.55,.87,.2);m.tree(-4.65,-.9,.66,.2);m.planter(-3.46,1.45,1.5)
 # Flagpole, basketball-era campus benches.
 m.cyl(-3.1,1.88,3.92,.045,3.32,'metal',8)
 m.face([(-3.1,3.36,3.92),(-1.92,3.36,3.92),(-1.92,2.74,3.92),(-3.1,2.74,3.92)],'red',(0,0,1))
 m.face([(-3.1,3.36,3.92),(-1.92,3.36,3.92),(-1.92,2.74,3.92),(-3.1,2.74,3.92)],'red',(0,0,-1))
 m.export('city-school-v1')
def hospital():
 m=Model();m.base(12.5,9.1)
 # Main 4-storey care wing with glazed central lobby.
 m.box(-1.5,2.85,-1.50,8.65,5.31,4.85,'white');m.roof(-1.5,5.66,-1.50,9.03,5.23,'white')
 for y in [1.18,2.44,3.70,4.96]:
  for x in [-4.45,-2.72,-.96,.79]:m.front(x,y,.969,1.40,.80,'glassdark' if y>2 else 'glass',2)
  m.box(-1.5,y-.61,.99,8.76,.095,.15,'medicalblue')
 # Secondary emergency wing and main entrance.
 m.box(3.73,1.97,-.96,3.92,3.6,5.1,'white');m.roof(3.73,3.9,-.96,4.14,5.28,'medicalblue')
 for y in [1.2,2.6]:m.front(3.75,y,1.62,2.95,1.03,'glass',3)
 for y in [1.10,2.37,3.45]:
  for z in [-2.71,-.97,.68]:m.side(5.70,y,z,1.17,.73,'glass',2)
 m.box(-1.5,1.16,1.06,2.87,2.1,.15,'glassdark');m.box(-1.50,2.23,1.96,3.46,.19,2.02,'medicalblue')
 for x in [-3.02,.02]:m.box(x,1.19,2.77,.13,2.0,.13,'steel')
 # White medical symbol on blue signage and a roof marking.
 m.box(3.73,3.28,1.69,1.36,.99,.105,'medicalblue');m.box(3.73,3.28,1.77,.30,.75,.045,'white');m.box(3.73,3.28,1.77,.82,.29,.05,'white')
 m.box(-1.5,5.9,-1.65,2.22,.12,2.22,'medicalblue');m.box(-1.5,5.98,-1.65,.35,.04,1.35,'white');m.box(-1.5,5.98,-1.65,1.35,.04,.35,'white')
 # ambulance parked on the entrance apron; compact low-poly.
 cx,cz=3.70,3.32
 for x in [cx-.66,cx+.66]:
  for z in [cz-.72,cz+.72]:m.beam((x-.10,.40,z),(x+.10,.40,z),.22,'rubber',10);m.beam((x-.11,.40,z),(x+.11,.40,z),.11,'metal',8)
 m.box(cx,.92,cz,1.30,1.1,2.28,'white',.15);m.box(cx,.72,cz,1.32,.18,2.31,'red')
 m.front(cx,1.10,cz+1.16,1.06,.42,'glassdark',2);m.side(cx+.66,1.18,cz+.43,.61,.38,'glassdark',1)
 m.box(cx+.67,1.10,cz-.42,.025,.57,.17,'medicalblue');m.box(cx+.67,1.10,cz-.42,.026,.18,.57,'medicalblue')
 m.box(cx,1.55,cz+.60,.65,.13,.22,'blue');m.planter(-4.65,2.66,1.55)
 m.export('city-hospital-v1')
if __name__=='__main__':
 tower()
 for fn in [pool,lake,hill,mountain,forest,school,hospital]:fn()
