"""Generate original low-poly Y-up GLB models, no external textures/assets.
Each material is batched in one primitive for low mobile draw-call counts."""
import math, json, struct, pathlib, collections
from math import sin,cos,pi,sqrt
ROOT=pathlib.Path(__file__).resolve().parents[1]/'assets'
ROOT.mkdir(exist_ok=True)
P={
 'cream':'F4E6CD','white':'F8F6E8','roof':'46555C','charcoal':'36454E','wood':'C68C52','cedar':'9D623D',
 'glass':'75B7CB','glassdark':'40798D','reflection':'BDE4E6','stone':'C2C4B2','pave':'DDD2B9','earth':'AE8660',
 'green':'658D52','leaf':'83BB61','leaflight':'AED26B','flower':'ED8D84','yellow':'F4C45D','red':'DC6251',
 'orange':'E9914B','aqua':'4BB9CE','water':'43B5DB','darkwater':'3294B6','blue':'5988C5','asphalt':'626E76',
 'line':'F9F2D8','black':'303C42','rubber':'28363A','metal':'A5B2B6','light':'FFF3B8','brick':'CC7C62',
 'greenroof':'527C55','grass':'91C87A','purple':'AC83BD','steel':'708B98','sand':'EDD7A4'
}
def sub(a,b):return tuple(x-y for x,y in zip(a,b))
def add(a,b):return tuple(x+y for x,y in zip(a,b))
def mul(a,v):return tuple(x*v for x in a)
def cross(a,b):return (a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])
def dot(a,b):return sum(x*y for x,y in zip(a,b))
def norm(a):
 l=sqrt(dot(a,a));return mul(a,1/l) if l>1e-8 else (0,1,0)
class Model:
 def __init__(self):self.groups=collections.defaultdict(lambda:[[],[],[]])
 def face(self,ps,m,hint=None):
  n=norm(cross(sub(ps[1],ps[0]),sub(ps[2],ps[0])))
  if hint and dot(n,hint)<0:ps=list(reversed(ps));n=mul(n,-1)
  v,no,idx=self.groups[m];i=len(v);v.extend(ps);no.extend([n]*len(ps));idx.extend(q for j in range(1,len(ps)-1) for q in (i,i+j,i+j+1))
 def box(self,x,y,z,w,h,d,m,b=.035,rot=0):
  # Vertical and horizontal chamfered edges, kept intentionally stylized.
  b=0 if min(w,h,d)<.18 else max(0,min(b,w*.23,h*.23,d*.23));bw=w/2;bd=d/2
  if b<.0001:
   rings=[[(x+u,y+v,z+t) for u,t in [(-bw,-bd),(bw,-bd),(bw,bd),(-bw,bd)]] for v in [-h/2,h/2]]
  else:
   def ring(yy,xx,zz,c):
    return [(x+u,y+yy,z+t) for u,t in [(-xx+c,-zz),(xx-c,-zz),(xx,-zz+c),(xx,zz-c),(xx-c,zz),(-xx+c,zz),(-xx,zz-c),(-xx,-zz+c)]]
   rings=[ring(-h/2,bw-b*.48,bd-b*.48,b*.35),ring(-h/2+b*.55,bw,bd,b),ring(h/2-b*.55,bw,bd,b),ring(h/2,bw-b*.48,bd-b*.48,b*.35)]
  if rot:
   rings=[[(x+(u-x)*cos(rot)+(v-z)*sin(rot),q,z-(u-x)*sin(rot)+(v-z)*cos(rot)) for u,q,v in r] for r in rings]
  self.face(rings[0],m,(0,-1,0));self.face(rings[-1],m,(0,1,0))
  for lo,hi in zip(rings,rings[1:]):
   for i in range(len(lo)):
    j=(i+1)%len(lo);ps=[lo[i],lo[j],hi[j],hi[i]];center=tuple(sum(p[k] for p in ps)/4 for k in range(3));self.face(ps,m,sub(center,(x,y,z)))
 def beam(self,a,b,r,m,n=8,r2=None):
  v=norm(sub(b,a));u=norm(cross(v,(0,1,0) if abs(v[1])<.9 else (1,0,0)));w=cross(v,u);r2=r if r2 is None else r2
  ring=lambda p,rad:[add(p,add(mul(u,rad*cos(i*2*pi/n)),mul(w,rad*sin(i*2*pi/n)))) for i in range(n)]
  lo,hi=ring(a,r),ring(b,r2)
  self.face(lo,m,mul(v,-1));self.face(hi,m,v)
  for i in range(n):
   j=(i+1)%n;self.face([lo[i],lo[j],hi[j],hi[i]],m,sub(lo[i],a))
 def cyl(self,x,y,z,r,h,m,n=10,r2=None):self.beam((x,y-h/2,z),(x,y+h/2,z),r,m,n,r2)
 def bush(self,x,y,z,r,m='leaf'):
  self.cyl(x,y,z,r*.72,r*.9,m,7,r)
  self.cyl(x,y+r*.64,z,r,r*.55,m,7,r*.25)
 def tree(self,x,z,s=1,y=0):
  self.cyl(x,y+.47*s,z,.10*s,.9*s,'cedar',7)
  self.bush(x,y+1.08*s,z,.54*s,'green');self.bush(x+.24*s,y+1.35*s,z+.08*s,.40*s,'leaf')
 def base(self,w,d,ma='pave'): self.box(0,.10,0,w,.20,d,ma,.06)
 def planter(self,x,z,w=1.5,y=.2):
  self.box(x,y+.19,z,w,.38,.48,'stone');self.box(x,y+.39,z,w+.08,.08,.53,'white');self.box(x,y+.45,z,w-.08,.08,.39,'earth',.01)
  for j in range(max(2,int(w/.35))):
   xx=x-w*.36+j*w*.72/(max(2,int(w/.35))-1);self.bush(xx,y+.59,z,.19,'leaflight' if j%2 else 'leaf')
   if j%2==0:self.bush(xx+.05,y+.78,z,.085,'flower')
 def front(self,x,y,z,w,h,ma='glass',panes=2):
  self.box(x,y,z,w+.10,h+.10,.10,'charcoal',.018);self.box(x,y,z+.065,w,h,.045,ma,.012)
  for j in range(1,panes):self.box(x-w/2+j*w/panes,y,z+.096,.055,h,.035,'charcoal',.004)
  self.box(x,y+h*.27,z+.092,w*.94,.055,.012,'reflection',.001)
 def side(self,x,y,z,w,h,ma='glass',panes=2):
  self.box(x,y,z,.10,h+.10,w+.10,'charcoal',.018);self.box(x+.065,y,z,.045,h,w,ma,.012)
  for j in range(1,panes):self.box(x+.096,y,z-w/2+j*w/panes,.035,h,.055,'charcoal',.004)
  self.box(x+.092,y+h*.27,z,.012,.055,w*.94,'reflection',.001)
 def roof(self,x,y,z,w,d,ma='roof'):
  self.box(x,y,z,w,.27,d,ma,.055);self.box(x,y+.16,z,w-.13,.07,d-.13,'stone' if ma=='white' else ma,.02)
 def door(self,x,y,z,w=1.0,h=1.65):
  self.front(x,y,z,w,h,'wood',1);self.box(x-w*.23,y,z+.115,.05,.23,.04,'charcoal',.005)
 def stairs(self,x,z,w=1.3):
  for k in range(3):self.box(x,.04+k*.045,z-k*.12,w,.08+k*.09,.25,'pave',.012)
 def export(self,name):
  mats=[];views=[];acc=[];blob=bytearray();prims=[]
  def append(raw,target):
   while len(blob)%4:blob.append(0)
   off=len(blob);blob.extend(raw);views.append({'buffer':0,'byteOffset':off,'byteLength':len(raw),'target':target});return len(views)-1
  def accessor(view,count,typ,ct,**extra):
   acc.append({'bufferView':view,'byteOffset':0,'componentType':ct,'count':count,'type':typ,**extra});return len(acc)-1
  for m,(verts,norms,idx) in self.groups.items():
   # glTF colors are linear; convert the curated sRGB palette.
   h=P[m];rgb=[int(h[i:i+2],16)/255 for i in (0,2,4)];rgb=[v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in rgb]
   pbr={'baseColorFactor':rgb+[1],'metallicFactor':.08 if m in ('glass','glassdark','metal','steel') else 0,'roughnessFactor':.36 if m in ('glass','glassdark','water','darkwater') else .72}
   mats.append({'name':m,'pbrMetallicRoughness':pbr})
   v=append(struct.pack('<'+'f'*len(verts)*3,*(c for p in verts for c in p)),34962);a=accessor(v,len(verts),'VEC3',5126,min=[min(p[k] for p in verts) for k in range(3)],max=[max(p[k] for p in verts) for k in range(3)])
   v=append(struct.pack('<'+'f'*len(norms)*3,*(c for p in norms for c in p)),34962);n=accessor(v,len(norms),'VEC3',5126)
   it='H' if len(verts)<=65535 else 'I';v=append(struct.pack('<'+it*len(idx),*idx),34963);i=accessor(v,len(idx),'SCALAR',5123 if it=='H' else 5125)
   prims.append({'attributes':{'POSITION':a,'NORMAL':n},'indices':i,'material':len(mats)-1})
  while len(blob)%4:blob.append(0)
  js={'asset':{'version':'2.0','generator':'Lucky Farm original city assets'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'name':name,'mesh':0}],'meshes':[{'name':name,'primitives':prims}],'materials':mats,'buffers':[{'byteLength':len(blob)}],'bufferViews':views,'accessors':acc}
  j=json.dumps(js,separators=(',',':')).encode();j+=b' '*((-len(j))%4);total=12+8+len(j)+8+len(blob)
  (ROOT/(name+'.glb')).write_bytes(struct.pack('<4sII',b'glTF',2,total)+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(blob),b'BIN\x00')+blob)
  print(name, 'triangles',sum(len(x[2])//3 for x in self.groups.values()), 'bytes',total)
def house():
 m=Model();m.base(6.7,5.6);m.box(-.2,1.47,-.2,5.6,2.55,4.2,'cream');m.box(-2.62,1.48,-.2,.76,2.55,4.24,'brick')
 m.roof(-.2,2.86,-.2,6.15,4.76);m.front(-1.3,1.5,1.93,2.08,1.57,'glass',2);m.door(1.3,1.35,1.94)
 m.side(2.64,1.48,-.5,1.75,1.4);m.roof(1.50,2.40,2.15,2.36,1.5,'wood')
 for x in [.50,2.50]:m.box(x,1.24,2.79,.11,2.1,.11,'cedar')
 m.stairs(1.5,2.84);m.planter(-1.3,2.32,2.4);m.tree(-2.8,-2.1,.65);m.export('city-single-house-v1')
def poolvilla():
 m=Model();m.base(8.8,7.7);m.box(0,1.5,-1.35,7.6,2.6,4.2,'cream');m.roof(0,2.93,-1.35,8.1,4.8)
 m.front(-.80,1.55,.79,4.3,1.95,'glass',3);m.front(2.75,1.5,.79,1.45,1.73,'glassdark',1);m.side(3.84,1.5,-1.2,2.4,1.7)
 for x in [-3.55,-3.37,1.65,1.82,1.99]:m.box(x,1.53,.88,.09,2.35,.15,'wood')
 m.box(-1.25,.28,2.47,4.5,.22,2.45,'white');m.box(-1.25,.405,2.47,4.15,.055,2.10,'water',.01)
 for x in [-2.4,-1.1,.3]:m.box(x,.439,2.00,.67,.009,.025,'reflection',.001,rot=.25)
 for z in [1.65,3.03]:
  m.box(2.5,.40,z,1.35,.20,.62,'wood');m.box(2.55,.55,z,1.19,.14,.52,'sand');m.box(3.0,.74,z,.29,.40,.53,'sand')
 m.planter(-3.5,1.15,.7);m.tree(3.65,-2.8,.65);m.export('city-pool-villa-v1')
def cafe():
 m=Model();m.base(6.7,6.3);m.box(0,1.38,-.8,5.5,2.35,3.8,'cream');m.roof(0,2.70,-.8,5.95,4.2,'greenroof')
 m.front(0,1.4,1.13,4.82,1.80,'glass',4);m.side(2.79,1.48,-.6,2.4,1.42)
 for x in [-2.55,-1.70,-.85,0,.85,1.70,2.55]:m.box(x,2.37,2.0,.12,.15,1.95,'wood')
 for x in [-2.65,2.65]:m.box(x,1.24,2.78,.15,2.15,.15,'wood')
 for x in [-2.10,2.1]:
  m.cyl(x,.72,2.10,.07,.88,'charcoal');m.cyl(x,.98,2.10,.42,.14,'wood')
  m.cyl(x,1.65,2.10,.035,1.35,'wood');m.cyl(x,2.23,2.10,.76,.30,'sand',10,.08)
  for xx in [x-.65,x+.65]:m.box(xx,.53,2.10,.43,.16,.45,'wood');m.box(xx,.37,2.1,.08,.34,.08,'cedar');m.box(xx,.79,2.32,.42,.43,.08,'wood')
 m.planter(0,2.77,1.1);m.tree(-2.85,-2.7,.65);m.export('city-cafe-v1')
def market():
 m=Model();m.base(6.8,5.7);m.box(0,1.52,-.53,5.85,2.65,3.78,'cream');m.roof(0,2.99,-.53,6.2,4.15,'white')
 m.box(0,2.64,1.43,6.0,.51,.24,'greenroof');m.front(-1.20,1.43,1.40,2.85,1.90,'glass',3);m.front(1.77,1.47,1.40,1.85,1.62,'glassdark',2)
 for i in range(10):
  x=-2.7+i*.6;m.box(x,2.34,1.88,.57,.14,1.08,'green' if i%2==0 else 'white');m.box(x,2.20,2.38,.57,.20,.10,'green' if i%2==0 else 'white')
 for x,ma in [(-.10,'red'),(1.20,'yellow'),(2.46,'leaf')]:
  m.box(x,.45,2.04,1.04,.48,.80,'wood')
  for i in range(3):
   for j in range(2):m.bush(x-.31+i*.31,.78,1.84+j*.31,.15,ma)
 m.stairs(-1.75,2.7);m.planter(-2.9,1.9,.6);m.export('city-market-v1')
def warehouse():
 m=Model();m.base(7.5,6.5);m.box(0,1.73,-.3,6.35,3.05,5.09,'greenroof');m.box(0,1.44,2.26,6.25,2.47,.15,'cream')
 for x in [-1.64,1.60]:
  m.box(x,1.48,2.38,2.44,2.31,.13,'charcoal')
  for k in range(9):m.box(x,.44+k*.23,2.47,2.25,.13,.04,'steel',.006)
  for a in [-1.28,1.28]:m.box(x+a,.60,2.62,.13,.8,.14,'yellow')
 for x in [-3.00,-2.6,-2.2,-1.8,-1.4,-1,-.6,-.2,.2,.6,1,1.4,1.8,2.2,2.6,3.0]:m.box(x,3.12,2.27,.043,.45,.05,'green')
 # gabled roof with ridge
 for side in [-1,1]:
  a=(0,4.2,-3.0);b=(side*3.4,3.23,-3.0);c=(side*3.4,3.23,2.7);d=(0,4.2,2.7);m.face([a,b,c,d],'greenroof',(0,1,0))
  m.face([a,b,(0,3.23,-3)],'greenroof',(0,0,-1));m.face([d,(0,3.23,2.7),c],'greenroof',(0,0,1))
  for z in [-2.6,-1.9,-1.2,-.5,.2,.9,1.6,2.3]:m.beam((0,4.21,z),(side*3.42,3.24,z),.028,'green',4)
 m.beam((0,4.23,-3.05),(0,4.23,2.75),.08,'green',6)
 m.side(3.22,2.54,-.6,2.3,.60,'glass',3)
 for x,z in [(2.46,2.9),(-2.7,2.9)]:m.box(x,.42,z,.62,.43,.53,'wood')
 m.export('city-warehouse-v1')
def highrise():
 m=Model();m.base(7.0,6.6);m.box(0,1.05,0,5.8,1.7,5.5,'stone')
 m.front(0,1.03,2.8,4.75,1.23,'glassdark',4)
 for f in range(6):
  y=2.06+f*1.18;m.box(0,y,0,5.23,1.12,4.6,'cream');m.box(0,y-.49,0,5.62,.15,5.06,'white')
  for x in [-1.72,0,1.72]:m.front(x,y,2.33,1.34,.71,'glass' if f%2 else 'glassdark',2)
  for z in [-1.32,.04,1.4]:m.side(2.65,y,z,1.09,.70,'glassdark' if f%2 else 'glass',1)
  # balcony terraces
  for x in [-1.72,1.72]:m.box(x,y-.46,2.62,1.44,.13,.61,'stone');m.box(x,y-.25,2.94,1.39,.35,.055,'glass')
 m.roof(0,8.85,0,5.7,5.08,'white');m.box(0,9.13,-.75,2.7,.43,1.95,'roof');m.planter(-2.55,2.95,.8);m.planter(2.55,2.95,.8);m.export('city-highrise-v1')
def tower():
 m=Model();m.base(7.3,7.0);m.box(0,.9,0,6.3,1.40,5.9,'stone');m.front(0,.94,2.99,5.35,1.2,'glassdark',5)
 # 28 regularly proportioned floors and setback, exactly 2x the original height.
 # Original 13.92 units; new apex 27.84, footprint unchanged.
 for i in range(28):
  y=2.05+i*((25.43-2.05)/27);w=4.8 if i<16 else 4.0;d=4.35 if i<16 else 3.66
  m.box(0,y,0,w,.88,d,'glassdark',.10);m.box(0,y-.41,0,w+.12,.075,d+.12,'white',.012)
  for x in [-w*.32,0,w*.32]:m.box(x,y,d/2+.015,.06,.77,.03,'steel',.005)
  for z in [-d*.32,0,d*.32]:m.box(w/2+.015,y,z,.03,.77,.06,'steel',.005)
  m.box(-w*.27,y+.20,d/2+.030,w*.18,.05,.01,'reflection',.001)
 m.roof(0,25.95,0,4.25,3.93,'roof');m.box(0,26.34,0,2.35,.57,2.30,'white');m.cyl(0,27.16,0,.08,1.18,'metal',8,.035);m.cyl(0,27.76,0,.13,.16,'red')
 m.tree(-2.8,2.54,.65);m.tree(2.8,2.54,.65);m.export('city-tower-v1')
def waterpark():
 m=Model();m.base(11.9,10.4,'pave');m.box(-.5,.24,.45,7.6,.25,6.0,'white');m.box(-.5,.39,.45,7.26,.055,5.66,'water',.015)
 for x in [-3,-1.3,.4,2]:
  for z in [-1.4,1.35]:m.box(x,.425,z,.87,.008,.055,'reflection',.001,rot=.21)
 # tall colorful slide with open chute formed by connected bed and side tubes
 m.box(-3.4,1.55,-3.95,2.5,2.65,1.6,'cream')
 for x in [-4.42,-2.38]:m.box(x,1.4,-3.95,.12,2.35,.12,'steel')
 m.roof(-3.4,3.0,-3.95,2.75,1.87,'red')
 for k in range(9):m.box(-4.80,.35+k*.27,-3.5+k*.13,.65,.13,.35,'stone',.01)
 for slide,ma in [(0,'yellow'),(1,'red')]:
  pts=[(-3.92+slide*1.05,2.68,-3.2),(-3.80+slide*1.05,2.35,-2.35),(-3.30+slide*1.05,1.86,-1.7),(-2.72+slide*1.05,1.14,-.95),(-2.40+slide*1.05,.48,.1)]
  for a,b in zip(pts,pts[1:]):
   m.beam(a,b,.33,ma,8);m.beam(add(a,(-.28,.10,0)),add(b,(-.28,.10,0)),.08,'white',6);m.beam(add(a,(.28,.10,0)),add(b,(.28,.10,0)),.08,'white',6)
 for x,z in [(4.4,2.3),(4.4,-.1),(-4.7,3.95)]:
  m.cyl(x,1.05,z,.045,1.62,'wood');m.cyl(x,1.90,z,.90,.34,'blue' if x>0 else 'orange',12,.07)
  m.box(x,.42,z+.54,1.45,.24,.58,'sand')
 m.tree(-5,-4.4,.83);m.tree(5,-4.25,.83);m.planter(0,4.75,2);m.export('city-waterpark-v1')
def airport():
 m=Model();m.base(14.0,11.7,'pave');m.box(0,.255,1.9,13.65,.10,6.83,'asphalt',.012)
 # terminal glazing and canopy
 m.box(-1.9,1.5,-3.85,8.6,2.45,3.18,'cream');m.roof(-1.9,2.86,-3.85,9.1,3.66,'white')
 for x in [-5.1,-2.95,-.8,1.35]:m.front(x,1.46,-2.22,1.9,1.75,'glass',2)
 m.box(-1.9,2.43,-1.55,8.6,.19,1.42,'steel')
 for x in [-5.7,-3.1,-.5,2.1]:m.box(x,1.21,-1.0,.12,2.1,.12,'metal')
 # air traffic control tower
 m.cyl(4.8,2.05,-3.85,.54,3.65,'stone',10,.44);m.cyl(4.8,4.11,-3.85,1.03,.62,'glassdark',8)
 m.cyl(4.8,4.48,-3.85,1.13,.20,'white',8);m.cyl(4.8,4.91,-3.85,.08,.79,'metal',6)
 # apron markings
 for x in [-5,-2.5,0,2.5,5]:m.box(x,.315,4.73,1.1,.012,.075,'line',.001)
 m.box(0,.315,1.4,12.6,.012,.06,'yellow',.001)
 # small airliner (forward +Z)
 x=0;z=2.05;m.beam((x,.73,z-1.7),(x,.73,z+1.67),.35,'white',12,.26);m.beam((x,.73,z+1.67),(x,.73,z+2.10),.26,'white',10,.04)
 # wide swept wings / tail
 for side in [-1,1]:
  m.face([(0,.74,z+.5),(side*3.0,.74,z-.72),(side*2.65,.74,z-1.05),(0,.74,z-.52)],'white',(0,1,0))
  m.face([(0,.70,z+.5),(side*3.0,.70,z-.72),(side*2.65,.70,z-1.05),(0,.70,z-.52)],'metal',(0,-1,0))
  m.box(side*2.72,.78,z-.85,.40,.115,.3,'blue')
  m.beam((side*1.1,.53,z-.34),(side*1.1,.53,z+.32),.19,'steel',8)
  m.face([(0,.87,z-1.13),(side*1.15,.87,z-1.78),(side*.96,.87,z-1.95),(0,.87,z-1.71)],'white',(0,1,0))
 m.face([(0,.95,z-1.1),(0,2.1,z-1.9),(0,1.98,z-2.17),(0,.9,z-2.03)],'blue',(1,0,0));m.face([(0,.95,z-1.1),(0,2.1,z-1.9),(0,1.98,z-2.17),(0,.9,z-2.03)],'blue',(-1,0,0))
 for q in range(8):m.box(.35,.83,z-1.24+q*.32,.025,.11,.15,'glassdark',.006)
 m.box(0,.86,z+1.72,.44,.16,.26,'glassdark');m.export('city-airport-v1')
def station():
 m=Model();m.base(11.5,7.9);m.box(0,1.34,-1.95,10.25,2.23,3.1,'cream');m.roof(0,2.60,-1.95,10.7,3.56,'roof')
 for x in [-3.7,-1.85,0,1.85,3.7]:m.front(x,1.33,-.34,1.52,1.63,'glass',2)
 m.box(0,2.37,.37,10.45,.16,1.6,'steel')
 for x in [-4.8,-2.4,0,2.4,4.8]:m.box(x,1.18,1.03,.13,1.95,.13,'metal')
 m.box(0,.27,1.20,11.1,.25,1.5,'stone');m.box(0,.416,1.8,10.7,.013,.065,'yellow',.001)
 for z in [2.32,3.51]:m.box(0,.255,z,11.2,.12,.075,'metal')
 for x in [-5+i*.66 for i in range(16)]:m.box(x,.21,2.9,.19,.12,1.64,'cedar',.006)
 # stationary passenger train carriage
 m.box(.6,.68,2.92,8.8,.55,1.08,'charcoal');m.box(.6,1.18,2.92,8.9,1.15,1.27,'white',.18);m.box(.6,1.07,3.58,8.4,.14,.025,'blue',.005)
 for x in [-3.27,-2.23,-1.19,-.15,.89,1.93,2.97,4.01]:m.front(x,1.37,3.57,.75,.42,'glassdark',1)
 m.box(-3.94,1.38,2.91,.10,.55,.85,'glassdark',.06)
 m.export('city-station-v1')
def road(name,arr):
 m=Model();m.base(3,3,'stone');m.box(0,.132,0,2.98,.07,2.98,'pave',.008)
 # center asphalt square, straight connected arms from tile boundary, curb/pavement corners remain visible.
 if len(arr)==2 and arr==('N','S'):
  m.box(0,.18,0,2.05,.08,3,'asphalt',0)
  for z in [-1.05,0,1.05]:m.box(0,.224,z,.052,.009,.56,'line',0)
 else:
  m.box(0,.18,0,2.05,.08,2.05,'asphalt',0)
  for k in arr:
   if k=='N':m.box(0,.18,-1.26,2.05,.08,.48,'asphalt',0);m.box(0,.224,-1.23,.05,.009,.4,'line',0)
   if k=='S':m.box(0,.18,1.26,2.05,.08,.48,'asphalt',0);m.box(0,.224,1.23,.05,.009,.4,'line',0)
   if k=='E':m.box(1.26,.18,0,.48,.08,2.05,'asphalt',0);m.box(1.23,.224,0,.4,.009,.05,'line',0)
   if k=='W':m.box(-1.26,.18,0,.48,.08,2.05,'asphalt',0);m.box(-1.23,.224,0,.4,.009,.05,'line',0)
  if len(arr)>2:
   for k in arr:
    for i in range(5):
     t=-.78+i*.39
     if k in ('N','S'):m.box(t,.225,-.88 if k=='N' else .88,.21,.009,.22,'line',0)
     else:m.box(.88 if k=='E' else -.88,.225,t,.22,.009,.21,'line',0)
 for x,z in [(-1.28,-1.28),(-1.28,1.28),(1.28,-1.28),(1.28,1.28)]:m.box(x,.177,z,.37,.08,.37,'stone',.008)
 # Thin pavement sits at ground level so decorative vehicles can overlap it.
 for v,no,idx in m.groups.values():
  for i,p in enumerate(v):v[i]=(p[0],p[1]*.24,p[2])
  for i,n in enumerate(no):no[i]=norm((n[0],n[1]/.24,n[2]))
 m.export(name)
def lamp(signal=False):
 m=Model();m.box(0,.07,0,.46,.14,.46,'stone');m.cyl(0,.21,0,.105,.2,'charcoal',8)
 m.cyl(0,1.25,0,.07,2.2,'steel',8,.046)
 if signal:
  m.beam((0,2.25,0),(.43,2.25,0),.045,'steel',8);m.box(.43,2.26,0,.38,.91,.27,'charcoal',.055)
  for i,ma in enumerate(['red','yellow','leaf']):m.beam((.43,2.56-i*.29,.14),(.43,2.56-i*.29,.185),.095,ma,12);m.box(.43,2.67-i*.29,.17,.26,.05,.17,'charcoal',.014)
  m.export('city-traffic-light-v1')
 else:
  m.beam((0,2.35,0),(.15,2.60,0),.051,'steel',8);m.beam((.15,2.60,0),(.63,2.6,0),.048,'steel',8)
  m.box(.60,2.60,0,.46,.15,.28,'roof',.045);m.box(.60,2.507,0,.36,.043,.20,'light',.012)
  m.export('city-street-lamp-v1')
def vehicle(bus=False):
 m=Model();w=1.15 if bus else 1.0;d=3.65 if bus else 2.02
 # road-grounded tires; axles across X
 for x in [-w*.48,w*.48]:
  for z in [d*.31,-d*.31]:
   m.beam((x-.11,.24,z),(x+.11,.24,z),.235,'rubber',12);m.beam((x-.116,.24,z),(x+.116,.24,z),.115,'metal',9)
 if bus:
  m.box(0,.81,0,w,1.20,d,'white',.14);m.box(0,.58,0,w+.015,.36,d-.09,'blue',.035)
  for z in [-1.25,-.62,0,.62,1.25]:m.side(w*.50,.99,z,.50,.43,'glassdark',1);m.box(-w*.50-.021,.99,z,.04,.43,.50,'glassdark',.015)
  m.front(0,1.07,d/2,.86,.45,'glassdark',1);m.box(0,1.38,-.72,.65,.13,1.1,'stone');m.box(.52,.61,1.17,.07,.72,.50,'charcoal');m.box(.567,.77,1.17,.024,.42,.39,'glassdark')
  for x in [-.39,.39]:m.box(x,.51,d/2+.015,.18,.11,.055,'light');m.box(x,.51,-d/2-.015,.18,.11,.055,'red')
  m.export('city-bus-v1')
 else:
  m.box(0,.43,0,w,.37,d,'red',.11);m.box(0,.72,-.10,.86,.43,1.08,'red',.12)
  m.front(0,.76,.46,.74,.29,'glassdark',2);m.front(0,.72,-.69,.70,.25,'glassdark',1)
  for z in [-.34,.18]:m.side(.435,.76,z,.40,.25,'glassdark',1);m.box(-.45,.76,z,.04,.25,.4,'glassdark',.015)
  m.box(0,.39,d/2+.018,.46,.13,.06,'charcoal')
  for x in [-.35,.35]:m.box(x,.46,d/2+.024,.18,.11,.055,'light');m.box(x,.43,-d/2-.025,.18,.10,.055,'red')
  m.export('city-car-v1')
if __name__=='__main__':
 for fn in [house,poolvilla,cafe,market,warehouse,highrise,tower,waterpark,airport,station]:fn()
 for n,a in [('straight',('N','S')),('turn',('N','E')),('t',('N','E','W')),('cross',('N','E','S','W')),('end',('N',))]:road('city-road-'+n+'-v1',a)
 lamp();lamp(True);vehicle();vehicle(True)
