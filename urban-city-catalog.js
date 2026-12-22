import {MOBILITY_CATALOG,URBAN_STOP_CATALOG,villaDemoState} from './modern-building-catalog.js';
export const URBAN_DEMO_ROUTE='/urban-demo',URBAN_DEMO_KEY='lucky-farm-urban-life-demo-v1';
export const isUrbanDemo=p=>p===URBAN_DEMO_ROUTE||p===URBAN_DEMO_ROUTE+'/';
export const URBAN_EXTRA_MODELS=Object.freeze(['city-train-coach-v2','city-station-terminal-v2','city-airport-terminal-v2']);
export const URBAN_CATALOG=Object.freeze({...MOBILITY_CATALOG,...URBAN_STOP_CATALOG});
export const URBAN_DISTRICTS=Object.freeze([
 {name:'Toàn cảnh đô thị',x:4,z:4,y:4,zoom:.23},
 {name:'Đại lộ trung tâm',x:8,z:1.5,y:3,zoom:.87},
 {name:'Khu dân cư',x:-23,z:-7,y:1,zoom:.90},
 {name:'Công viên thể thao',x:-15,z:28,y:.5,zoom:.80},
 {name:'Bể bơi và công viên',x:3,z:29,y:.5,zoom:1.08},
 {name:'Nhà ga và đoàn tàu',x:26,z:29,y:1,zoom:.82},
 {name:'Sân bay và cổng lên máy bay',x:48,z:-12,y:.7,zoom:.78},
 {name:'Trạm xe buýt và phố đi bộ',x:-22.5,z:1.5,y:.5,zoom:1.05},
 {name:'Trường học và bệnh viện',x:-4,z:-30,y:2,zoom:.75},
 {name:'Vùng nông trại',x:-41,z:31,y:.3,zoom:1.0},
 {name:'Hồ và núi',x:-29,z:-32,y:2,zoom:.55},
]);
const step=[[0,-3],[3,0],[0,3],[-3,0]];
const roadModels=[['end',[0]],['straight',[0,2]],['turn',[0,1]],['t',[0,1,3]],['cross',[0,1,2,3]]];
export function roadTileFor(ports){
 const wanted=[...ports].sort().join(',');
 for(const [kind,base] of roadModels)for(let q=0;q<4;q++)if(base.map(p=>(p-q+4)%4).sort().join(',')===wanted)return {type:'city-road-'+kind+'-v1',angle:q*Math.PI/2};
 return null;
}
export function urbanDemoState(now=Date.now()){
 const s=villaDemoState(now);
 s.coins=475000;s.xp=100000;s.land={left:-54,right:66,top:-48,bottom:57,paid:0};
 s.decor=[];s.positions={};s.buildingIds={};s.stats.decor=0;s.layout={};s.gridEnabled=false;
 let id=-(2**40);
 const put=(type,x,z,angle=0,stored=false)=>{const k=id--;s.decor.push(k);s.buildingIds[k]=type;s.positions[k]={x,z,angle,stored};s.stats.decor++;return k};
 // Civic and residential blocks around an interconnected two-way boulevard.
 for(const [type,x,z,angle=0] of [
 ['city-single-house-v1',-25,-9],['modern-villa-v1',-17.7,-9],['city-pool-villa-v1',-4,-8],
 ['city-cafe-v1',-25,9.1],['city-market-v1',-17.5,9.1],['city-warehouse-v1',-3,9],
 ['city-highrise-v1',8,-8],['city-tower-v1',25.7,-8],['city-highrise-v1',25,9],['city-cafe-v1',8,9],
 ['city-school-v1',-17,-29],['city-hospital-v1',5,-30],
 ['city-lake-v1',28,-33],['city-hill-v1',-32,-29],['city-mountain-v1',-46.5,-39],['city-forest-v1',-43,0],
 ['city-football-v1',-24,27],['city-stadium-v1',-10,33],['city-swimming-pool-v1',4,28],['city-waterpark-v1',4,44],
 ['city-station-v1',25,21.85],['city-airport-v1',56,-5],
 ['city-bus-stop-v1',-22.5,3.75],['city-bus-stop-v1',10.5,18.75],['city-bus-stop-v1',37.5,3.75],
 ['city-rail-platform-v1',25.5,26.1],['city-rail-platform-v1',31.5,45.9],
 ['city-air-gate-v1',52.5,-16.5,Math.PI/2],['city-air-gate-v1',52.5,13.5,Math.PI/2],
 ])put(type,x,z,angle);
 const roads=new Set(),add=(x,z)=>roads.add(x+','+z);
 for(let x=-31.5;x<=31.5;x+=3){add(x,-16.5);add(x,1.5);add(x,16.5)}
 for(let z=-16.5;z<=16.5;z+=3)for(const x of [-31.5,-10.5,19.5,31.5])add(x,z);
 for(let x=34.5;x<=40.5;x+=3)add(x,1.5); // terminal approach
 for(const k of roads){const [x,z]=k.split(',').map(Number);const ports=step.flatMap(([dx,dz],i)=>roads.has((x+dx)+','+(z+dz))?[i]:[]);const t=roadTileFor(ports);if(t)put(t.type,x,z,t.angle)}
 // Lamps spaced around outer boulevard. Signals at crossing corners, paired by approach.
 for(const x of [-28.5,-19.5,-4.5,7.5,25.5])for(const z of [-14.75,14.75])put('city-street-lamp-v1',x,z);
 for(const x of [-10.5,19.5]){
  put('city-traffic-light-v1',x-1.23,.27,0);put('city-traffic-light-v1',x+1.23,2.73,Math.PI);
  put('city-traffic-light-v1',x+1.23,.27,Math.PI/2);put('city-traffic-light-v1',x-1.23,2.73,-Math.PI/2);
 }
 for(const [type,x,z,a] of [
  ['city-car-v1',-25.5,-16.5,Math.PI/2],['city-car-v1',-1.5,-16.5,-Math.PI/2],
  ['city-car-v1',28.5,16.5,-Math.PI/2],['city-car-v1',-31.5,7.5,Math.PI],
  ['city-car-v1',4.5,1.5,Math.PI/2],['city-bus-v1',-22.5,1.5,Math.PI/2],
  ['city-bus-v1',10.5,16.5,-Math.PI/2],['city-car-v1',37.5,1.5,-Math.PI/2],
 ])put(type,x,z,a);
 const rail='city-rail-straight-v1',turn='city-rail-turn-v1';
 for(let x=16.5;x<=40.5;x+=3)for(let z=28.5;z<=43.5;z+=3){
  if(x===16.5&&z===28.5)put(turn,x,z,-Math.PI/2);
  else if(x===40.5&&z===28.5)put(turn,x,z,Math.PI);
  else if(x===40.5&&z===43.5)put(turn,x,z,Math.PI/2);
  else if(x===16.5&&z===43.5)put(turn,x,z,0);
  else if(z===28.5||z===43.5)put(rail,x,z,Math.PI/2);
  else if(x===16.5||x===40.5)put(rail,x,z);
 }
 put('city-train-v1',25.5,28.5,Math.PI/2);
 for(let z=-19.5;z<=16.5;z+=3)put('city-runway-v1',46.5,z);
 put('city-plane-v1',46.5,-16.5);
 // Park lawns seamlessly adjoin each other, leaving plazas between facilities.
 for(let x=-28.5;x<=-19.5;x+=3)for(let z=37.5;z<=43.5;z+=3)put('city-grass-v1',x,z);
 const people=['man','woman','child','dress','elder'];
 const person=(n,x,z,a=0)=>put('city-person-'+people[n%people.length]+'-v1',x,z,a);
 for(let i=0;i<10;i++)person(i,-28.5+i*5.7,-15.3,Math.PI/2);
 for(let i=0;i<8;i++)person(i+2,-28+i*7.3,2.73,Math.PI/2);
 for(let i=0;i<4;i++)person(i,-24+((i%2)-.5)*2.7,27+Math.floor(i/2)*1.7-.8);
 for(let i=0;i<4;i++)person(i+1,-10+((i%2)-.5)*2.8,33+Math.floor(i/2)*1.9-.95);
 for(let i=0;i<4;i++)person(i,2.0+(i%2)*1.6,26.8+Math.floor(i/2)*1.7);
 for(let i=0;i<4;i++)person(i,-27+i*2,40.5);
 for(let i=0;i<5;i++)person(i,23+i*1.0,26.2);
 person(0,24.2,23.85);person(1,25.7,23.85);
 for(let i=0;i<3;i++)person(i+2,30+i*1.1,46);
 for(let i=0;i<3;i++)person(i,52.5,-17.6+i*.85);
 for(let i=0;i<3;i++)person(i+2,52.5,12.4+i*.85);
 for(let i=0;i<3;i++){person(i,-23+i*.65,3.75);person(i+1,10+i*.65,18.75);person(i+2,37+i*.65,3.75)}
 // Existing farm's nine beds are preserved, but moved to their own district.
 for(let k=0;k<s.plots.length;k++)s.layout['plot-'+k]={x:-43.5+Math.floor(k/3)*3,z:28.5+k%3*3,angle:0,stored:false};
 for(const type of Object.keys(URBAN_CATALOG))put(type,0,0,0,true);
 return s;
}
