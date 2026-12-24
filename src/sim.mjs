import {nearest,positionAt} from './tracks.mjs';
export const CARS=[
 {id:'marten',name:'Marten GT',color:'#d84532',price:0,accel:175,top:315,grip:5.5,turn:2.45,armor:1.0},
 {id:'viper',name:'Viper RS',color:'#45b8a6',price:2200,accel:210,top:340,grip:6.2,turn:2.6,armor:.9},
 {id:'falcon',name:'Falcon XR',color:'#8a91e2',price:5100,accel:245,top:372,grip:5.85,turn:2.7,armor:1.12},
 {id:'phantom',name:'Phantom R',color:'#e86e69',price:9750,accel:270,top:395,grip:6.65,turn:2.85,armor:1.2}
];
export const UPGRADES=[
 {id:'engine',name:'Engine tuning',desc:'Faster acceleration and top speed',base:650},
 {id:'tires',name:'Rally tires',desc:'More grip on loose terrain',base:480},
 {id:'handling',name:'Suspension',desc:'More responsive steering',base:550},
 {id:'armor',name:'Reinforced body',desc:'Less impact damage',base:420}
];
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const wrapAngle=x=>Math.atan2(Math.sin(x),Math.cos(x));
function config(car,up={}){return {...car,accel:car.accel*(1+.085*(up.engine||0)),top:car.top*(1+.05*(up.engine||0)),grip:car.grip*(1+.15*(up.tires||0)),turn:car.turn*(1+.09*(up.handling||0)),armor:car.armor*(1+.28*(up.armor||0))};}
const colors=['#70c7f0','#eab75d','#dc777b','#78d7a4','#bda0dc','#dce0ee'];
function createCar(track,idx,base,up,damage=0){
 const s=-38-Math.floor(idx/2)*51,off=(idx%2?1:-1)*track.width*.19,p=positionAt(track,s,off);
 return {id:idx,name:idx===0?'YOU':['MICA','VOLT','ASH','GHOST','NOVA'][idx-1],color:idx===0?base.color:colors[idx-1],...p,vx:0,vy:0,progress:s,lastS:p.s,lap:0,finish:null,damage,ai:idx!==0,spec:config(base,up),boost:100,collideTimer:0,steerVisual:0,off:false};
}
export function createRace(track,{car=CARS[0],upgrades={},damage=0,mode='career',difficulty='standard',laps=track.laps}={}){
 const tier=Math.min(3,Math.floor(track.unlock/2));
 const rivals=[CARS[tier],CARS[tier],CARS[Math.min(3,tier+1)],CARS[tier],CARS[Math.min(3,tier+1)]];
 const bots=(mode==='time-trial'?[car]:[car,...rivals]).map((c,i)=>createCar(track,i,c,i===0?upgrades:{},i===0?damage:0));
 return {track,mode,difficulty,laps,cars:bots,elapsed:0,countdown:3.6,ended:false,results:null,frame:0,player:bots[0],events:[],rank:1};
}
function aiInput(car,race){
 const speed=Math.hypot(car.vx,car.vy),p=nearest(race.track,car.x,car.y);
 const look=clamp(60+speed*.28,60,156),offset=Math.sin(car.id*2.4+race.elapsed*.18)*race.track.width*.14;
 const t=positionAt(race.track,p.s+look,offset),error=wrapAngle(Math.atan2(t.y-car.y,t.x-car.x)-car.angle);
 const bend=Math.abs(wrapAngle(positionAt(race.track,p.s+look+55).angle-p.angle)),difficulty=race.difficulty==='hard'?1.0:race.difficulty==='casual'?.78:.9;
 const target=car.spec.top*difficulty*(1-clamp(bend*.70,.02,.55));
 // AI uses the same physics and actual inputs; no positional teleport or scripted rank.
 return {steer:clamp(error*2.4,-1,1),gas:speed<target?1:.28,brake:speed>target+25||Math.abs(error)>1.1?.7:0,boost:race.difficulty==='hard'&&bend<.1&&speed>170&&car.boost>30};
}
function drive(car,input,track,dt){
 const p=nearest(track,car.x,car.y),road=p.distance<track.width*.5;
 const loose=track.surface==='ice'?.54:track.surface==='gravel'?.8:track.surface==='sand'?.71:track.surface==='salt'?.9:1;
 const traction=road?loose:.36;car.off=!road;
 const fx=Math.cos(car.angle),fy=Math.sin(car.angle),rx=-fy,ry=fx;
 let v=car.vx*fx+car.vy*fy,lateral=car.vx*rx+car.vy*ry;
 const damageScale=1-car.damage*.004;
 const steer=clamp(input.steer||0,-1,1),gas=clamp(input.gas||0,0,1),brake=clamp(input.brake||0,0,1);
 const boost=!!input.boost&&gas>.2&&car.boost>0&&road;
 car.boost=clamp(car.boost+(boost?-30:7)*dt,0,100);
 const top=car.spec.top*damageScale*(road?1:.58)*(boost?1.19:1);
 v+=gas*car.spec.accel*damageScale*(boost?1.42:1)*dt;
 if(brake){if(v>12)v=Math.max(0,v-350*brake*dt);else v=Math.max(-75,v-82*brake*dt)}
 v*=Math.exp(-(gas?.19:.62)*(road?1:2.4)*dt);
 v=clamp(v,-75,top);
 const turn=steer*car.spec.turn*clamp(Math.abs(v)/95,.13,1)*Math.sign(v||1)*(1-clamp(Math.abs(v)/top,0,1)*.22);
 car.angle=wrapAngle(car.angle+turn*dt);
 car.steerVisual=steer;
 // Preserve lateral velocity on turn-in and let grip decay it (drift).
 lateral=(lateral-v*turn*dt)*Math.exp(-car.spec.grip*traction*(brake?.52:1)*dt);
 car.vx=Math.cos(car.angle)*v-Math.sin(car.angle)*lateral;car.vy=Math.sin(car.angle)*v+Math.cos(car.angle)*lateral;
 car.x+=car.vx*dt;car.y+=car.vy*dt;
 const q=nearest(track,car.x,car.y),limit=track.width*.5+92;
 if(q.distance>limit){const nx=(car.x-q.x)/q.distance,ny=(car.y-q.y)/q.distance,out=car.vx*nx+car.vy*ny;
  car.x=q.x+nx*limit;car.y=q.y+ny*limit;
  if(out>0){car.vx-=nx*out*1.4;car.vy-=ny*out*1.4;car.damage=clamp(car.damage+out*.014/car.spec.armor,0,100)}
 }
 const s=nearest(track,car.x,car.y).s;
 let delta=s-car.lastS;if(delta>track.length/2)delta-=track.length;if(delta<-track.length/2)delta+=track.length;
 // Nearest path may jump on tight bends. Never award progress unattainable by actual motion.
 if(Math.abs(delta)<=Math.max(6,Math.hypot(car.vx,car.vy)*dt*3+8))car.progress+=delta;
 car.lastS=s;car.lap=clamp(Math.floor(Math.max(0,car.progress)/track.length)+1,1,99);car.collideTimer=Math.max(0,car.collideTimer-dt);
}
function collide(a,b){
 const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);if(d<1e-5||d>25)return;
 const nx=dx/d,ny=dy/d,overlap=(25-d)*.5;a.x-=nx*overlap;a.y-=ny*overlap;b.x+=nx*overlap;b.y+=ny*overlap;
 const rel=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
 if(rel<0){const j=-rel*.55;a.vx-=nx*j;a.vy-=ny*j;b.vx+=nx*j;b.vy+=ny*j;
  if(!a.collideTimer)a.damage=clamp(a.damage+j*.034/a.spec.armor,0,100);
  if(!b.collideTimer)b.damage=clamp(b.damage+j*.034/b.spec.armor,0,100);
  a.collideTimer=b.collideTimer=.25;
 }
}
export function orderCars(race){return [...race.cars].sort((a,b)=>a.finish!==null&&b.finish!==null?a.finish-b.finish:a.finish!==null?-1:b.finish!==null?1:b.progress-a.progress);}
export function step(race,input,dt){
 if(race.ended)return;dt=clamp(dt,0,1/30);race.frame++;
 if(race.countdown>0){race.countdown=Math.max(0,race.countdown-dt);return}
 race.elapsed+=dt;
 for(const c of race.cars){
  if(c.finish!==null)continue;
  drive(c,c.ai?aiInput(c,race):input,race.track,dt);
  if(c.progress>=race.track.length*race.laps){c.finish=race.elapsed;c.lap=race.laps;}
 }
 for(let i=0;i<race.cars.length;i++)for(let j=i+1;j<race.cars.length;j++)if(race.cars[i].finish===null&&race.cars[j].finish===null)collide(race.cars[i],race.cars[j]);
 race.rank=orderCars(race).findIndex(c=>c===race.player)+1;
 if(race.player.finish!==null||race.elapsed>600){race.ended=true;race.results=orderCars(race).map((c,i)=>({rank:i+1,name:c.name,id:c.id,time:c.finish,progress:c.progress,damage:c.damage}));}
}
export function speedKph(c){return Math.round(Math.hypot(c.vx,c.vy)*.73)}
export function formatTime(s){if(!Number.isFinite(s))return '—';return Math.floor(s/60)+':'+(s%60).toFixed(2).padStart(5,'0')}
