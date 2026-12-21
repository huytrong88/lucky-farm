"""Original stop furniture, terminal buildings and windowed electric coach.
All models use the established Lucky Farm 3D palette and tile scale."""
import importlib.util,pathlib
spec=importlib.util.spec_from_file_location('city',pathlib.Path(__file__).with_name('build-city-assets.py'));c=importlib.util.module_from_spec(spec);spec.loader.exec_module(c)
M,P=c.Model,c.P
P.update({'signalblue':'337EB8','seatblue':'407BA4','platform':'D4D1C1','railblue':'317597','gateblue':'4A91BE','windowtrim':'A5BAC4'})
def coach():
 m=M()
 # Floor, curved end caps, roof, pillars and rows of real seats; windows are
 # open apertures so boarding and seated figures remain visible in the game.
 m.box(0,.30,0,1.10,.25,2.70,'blue',.035)
 m.box(0,.47,0,1.10,.12,2.70,'white',.022)
 m.box(0,1.16,0,1.13,.18,2.74,'steel',.07)
 for side in [-1,1]:
  m.box(side*.54,.56,0,.075,.27,2.69,'white',.015)
  m.box(side*.54,1.035,0,.075,.10,2.70,'blue',.012)
  for z in [-1.28,-.70,0,.70,1.28]:
   m.box(side*.54,.81,z,.065,.48,.085,'windowtrim',.004)
  for z in [-.84,-.29,.29,.84]:
   m.box(side*.29,.62,z,.32,.16,.29,'seatblue',.03)
   m.box(side*.29,.79,z-.13,.32,.26,.065,'seatblue',.02)
  for z in [-.88,.88]:
   m.beam((side*.45,.15,z),(side*.58,.15,z),.15,'rubber',10)
   m.beam((side*.58,.15,z),(side*.60,.15,z),.076,'metal',8)
 for z in [-1.34,1.34]:
  m.box(0,.76,z,1.04,.70,.13,'white',.035)
  m.box(0,.93,z+(0.075 if z>0 else -.075),.79,.26,.035,'glassdark',.025)
  for x in [-.35,.35]:m.box(x,.53,z+(0.076 if z>0 else -.076),.15,.09,.036,'light',.008)
  m.box(0,.27,z+(0.10 if z>0 else -.10),.22,.12,.17,'charcoal',.02)
 m.box(0,1.29,-.55,.55,.13,.63,'metal',.023)
 m.export('city-train-coach-v2')
def stop(kind):
 m=M();w,d=(3,1.35) if kind=='bus' else (10,1.7) if kind=='rail' else (4.2,1.65)
 m.base(w,d,'platform');m.box(0,.215,-d*.37,w-.12,.026,.075,'yellow',0)
 if kind=='rail':
  for x in [-w*.42,-w*.14,w*.14,w*.42]:m.box(x,.91,.25,.095,1.55,.095,'steel')
  m.box(0,1.67,.22,w*.94,.16,d*.76,'roof',.035)
 else:
  for x in [-w*.39,w*.39]:m.box(x,.93,.28,.10,1.55,.10,'steel')
  m.box(0,1.72,.22,w*.93,.14,d*.79,'glass',.028)
  m.box(0,.94,d*.38,w*.79,.85,.055,'glass',.012)
 for x in [-w*.24,w*.24]:
  m.box(x,.47,.27,w*.30,.12,.36,'wood');m.box(x,.67,.42,w*.30,.26,.085,'wood')
  m.box(x,.30,.27,.085,.36,.09,'steel')
 # Highly recognizable boarding marker.
 m.box(-w*.43,.85,-d*.28,.075,1.35,.075,'steel');m.box(-w*.43,1.57,-d*.28,.35,.54,.11,'signalblue',.02)
 for y in [1.49,1.66]:m.box(-w*.43,y,-d*.34,.23,.055,.025,'white',.005)
 m.export({'bus':'city-bus-stop-v1','rail':'city-rail-platform-v1','air':'city-air-gate-v1'}[kind])
def terminal(air=False):
 m=M();w,d=(14,8.4) if air else (11.5,6.5)
 m.base(w,d,'pave')
 m.box(-.4,1.45,-.9,w-1.2,2.55,d*.58,'cream',.08)
 m.roof(-.4,2.9,-.9,w-.75,d*.64,'roof' if not air else 'white')
 for x in [-w*.34,-w*.17,0,w*.17,w*.34]:
  m.front(x,1.48,d*.29-.9,w*.135,1.80,'glass',2)
 m.box(0,1.50,d*.29-.84,1.88,1.95,.20,'glassdark',.035)
 m.box(0,2.58,d*.36,w*.88,.19,1.42,'steel',.02)
 for x in [-w*.38,-w*.14,w*.14,w*.38]:
  m.box(x,1.32,d*.47,.115,2.24,.115,'metal',.01)
 for x in [-w*.37,w*.37]:m.planter(x,d*.38,w*.18)
 if air:
  m.cyl(w*.37,2.3,-d*.31,.47,4.15,'stone',10,.35)
  m.cyl(w*.37,4.5,-d*.31,.87,.57,'glassdark',10)
  m.cyl(w*.37,4.84,-d*.31,.94,.16,'white',10)
 else:
  m.box(0,3.18,-.9,2.85,.53,.18,'railblue',.03)
  for x in [-.8,0,.8]:m.box(x,3.18,-.79,.31,.24,.055,'white',.01)
 m.export('city-airport-terminal-v2' if air else 'city-station-terminal-v2')
if __name__=='__main__':
 coach()
 for kind in ['bus','rail','air']:stop(kind)
 terminal();terminal(True)
