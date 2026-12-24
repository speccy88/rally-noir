import {nearest,positionAt} from './tracks.mjs';
import {combatLoadout,courseHazards,aiCombat,combatStep,ramContact,pruneCombat} from './combat.mjs';
export const CARS=[
 {id:'marten',name:'Marten GT',color:'#d84532',price:0,accel:175,top:315,grip:5.5,turn:2.45,armor:1.0},
 {id:'viper',name:'Viper RS',color:'#45b8a6',price:2200,accel:210,top:340,grip:6.2,turn:2.6,armor:.9},
 {id:'falcon',name:'Falcon XR',color:'#8a91e2',price:5100,accel:245,top:372,grip:5.85,turn:2.7,armor:1.12},
 {id:'phantom',name:'Phantom R',color:'#e86e69',price:9750,accel:270,top:395,grip:6.65,turn:2.85,armor:1.2},
 {id:'lynx',name:'Lynx Turbo',color:'#e2b44c',price:16000,accel:290,top:420,grip:7.0,turn:2.90,armor:1.30},
 {id:'spectre',name:'Spectre X',color:'#76bb6f',price:24000,accel:315,top:445,grip:7.35,turn:3.05,armor:1.42}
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
 return {id:idx,name:idx===0?'YOU':['MICA','VOLT','ASH','GHOST','NOVA'][idx-1],color:idx===0?base.color:colors[idx-1],...p,vx:0,vy:0,progress:s,lastS:p.s,lap:0,finish:null,damage,ai:idx!==0,spec:config(base,up),boost:100,collideTimer:0,steerVisual:0,off:false,wrecked:false,boostCapacity:100,pulseCharges:3,pulseCooldown:0,shield:false,leagueId:null,skill:1,pickups:{boost:0,repair:0,pulse:0,hazard:0,ammo:0,cash:0}};
}
export function createRace(track,{car=CARS[0],upgrades={},damage=0,mode='career',difficulty='standard',laps=track.laps,opponents=null,arcade=false,market=null,contract=null}={}){
 const kit=Array.isArray(market)?market:market?[market]:[];
 const tier=Math.min(3,Math.floor(track.unlock/2));
 const rivals=[CARS[tier],CARS[tier],CARS[Math.min(3,tier+1)],CARS[tier],CARS[Math.min(3,tier+1)]];
 const bots=[createCar(track,0,car,upgrades,kit.includes('kit')?Math.max(0,damage-25):damage)];
 if(mode!=='time-trial'){
  const list=opponents??rivals.map(c=>({car:c.id}));
  list.forEach((r,i)=>{const c=CARS.find(c=>c.id===r.car)??CARS[0],bot=createCar(track,i+1,c,r.upgrades??{},0);if(r.name)bot.name=r.name;if(r.id)bot.leagueId=r.id;if(Number.isFinite(r.skill))bot.skill=clamp(r.skill,.7,1.08);bots.push(bot)})
 }
 if(kit.includes('cell')){bots[0].boostCapacity=145;bots[0].boost=145}
 if(kit.includes('shield'))bots[0].shield=true;
 if(arcade){bots.forEach((c,i)=>combatLoadout(c,i===0?kit:null));if(kit.includes('sabotage')&&bots.length>1){const rival=bots.slice(1).sort((a,b)=>b.spec.top-a.spec.top)[0];rival.damage=18;}}
 const pickups=arcade?Array.from({length:18},(_,i)=>{const p=positionAt(track,(i+.5)*track.length/18,(i%2?1:-1)*track.width*.22);return {...p,id:i,type:['boost','repair','pulse','ammo','cash','hazard'][i%6],active:true,respawn:0}}):[];
 const contractTokens=contract?.id==='tokens'?[.18,.48,.79].map((f,i)=>({...positionAt(track,track.length*f,(i%2?1:-1)*track.width*.12),active:true})):[];
 return {contract,contractTokens,contractCollected:0,track,mode,difficulty,laps,cars:bots,elapsed:0,countdown:3.6,ended:false,results:null,frame:0,player:bots[0],events:[],rank:1,arcade,pickups,pulses:[],hazards:arcade?courseHazards(track):[],effects:[]};
}
function aiInput(car,race){
 const speed=Math.hypot(car.vx,car.vy),p=nearest(race.track,car.x,car.y);
 const look=clamp(60+speed*.28,60,156),offset=Math.sin(car.id*2.4+race.elapsed*.18)*race.track.width*.14;
 const t=positionAt(race.track,p.s+look,offset),error=wrapAngle(Math.atan2(t.y-car.y,t.x-car.x)-car.angle);
 const bend=Math.abs(wrapAngle(positionAt(race.track,p.s+look+55).angle-p.angle)),difficulty=race.difficulty==='hard'?1.0:race.difficulty==='casual'?.78:.9;
 const target=car.spec.top*difficulty*car.skill*(1-clamp(bend*.70,.02,.55));
 // AI uses the same physics and actual inputs; no positional teleport or scripted rank.
 return {steer:clamp(error*2.4,-1,1),gas:speed<target?1:.28,brake:speed>target+25||Math.abs(error)>1.1?.7:0,boost:race.difficulty==='hard'&&bend<.1&&speed>170&&car.boost>30,pulse:race.arcade&&race.frame%Math.max(130,270+car.id*31)===0,...aiCombat(car,race)};
}
function drive(car,input,track,dt){
 const p=nearest(track,car.x,car.y),road=p.distance<track.width*.5;
 const loose=track.surface==='ice'?.54:track.surface==='gravel'?.8:track.surface==='sand'?.71:track.surface==='salt'?.9:1;
 const traction=(road?loose:.36)*(car.slip>0?.22:1);car.off=!road;
 const fx=Math.cos(car.angle),fy=Math.sin(car.angle),rx=-fy,ry=fx;
 let v=car.vx*fx+car.vy*fy,lateral=car.vx*rx+car.vy*ry;
 const damageScale=1-car.damage*.004;
 const steer=clamp(input.steer||0,-1,1),gas=clamp(input.gas||0,0,1),brake=clamp(input.brake||0,0,1);
 const boost=!!input.boost&&gas>.2&&car.boost>0&&road;
 car.boost=clamp(car.boost+(boost?-30:7)*dt,0,car.boostCapacity);car.pulseCooldown=Math.max(0,car.pulseCooldown-dt);
 const top=car.spec.top*damageScale*(road?1:.58)*(boost?(car.rocket?1.30:1.19):1);
 v+=gas*car.spec.accel*damageScale*(boost?1.42:1)*dt;
 if(brake){if(v>12)v=Math.max(0,v-350*brake*dt);else v=Math.max(-75,v-82*brake*dt)}
 v*=Math.exp(-(gas?.19:.62)*(road?1:2.4)*dt);
 v=clamp(v,-75,top);
 const turn=(steer+(car.slip>0?Math.sin(car.slip*7+car.id)*.28:0))*car.spec.turn*clamp(Math.abs(v)/95,.13,1)*Math.sign(v||1)*(1-clamp(Math.abs(v)/top,0,1)*.22);
 car.angle=wrapAngle(car.angle+turn*dt);
 car.steerVisual=steer;
 // Preserve lateral velocity on turn-in and let grip decay it (drift).
 lateral=(lateral-v*turn*dt)*Math.exp(-car.spec.grip*traction*(brake?.52:1)*dt);
 car.vx=Math.cos(car.angle)*v-Math.sin(car.angle)*lateral;car.vy=Math.sin(car.angle)*v+Math.cos(car.angle)*lateral;
 car.x+=car.vx*dt;car.y+=car.vy*dt;
 const q=nearest(track,car.x,car.y),limit=track.width*.5+92;
 if(q.distance>limit){const nx=(car.x-q.x)/q.distance,ny=(car.y-q.y)/q.distance,out=car.vx*nx+car.vy*ny;
  car.x=q.x+nx*limit;car.y=q.y+ny*limit;
  if(out>0){car.vx-=nx*out*1.4;car.vy-=ny*out*1.4;car.damage=clamp(car.damage+out*.014/car.spec.armor*(car.shield?.65:1),0,100)}
 }
 const s=nearest(track,car.x,car.y).s;
 let delta=s-car.lastS;if(delta>track.length/2)delta-=track.length;if(delta<-track.length/2)delta+=track.length;
 // Nearest path may jump on tight bends. Never award progress unattainable by actual motion.
 if(Math.abs(delta)<=Math.max(6,Math.hypot(car.vx,car.vy)*dt*3+8))car.progress+=delta;
 car.lastS=s;car.lap=clamp(Math.floor(Math.max(0,car.progress)/track.length)+1,1,99);car.collideTimer=Math.max(0,car.collideTimer-dt);
}
function collide(race,a,b){
 const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);if(d<1e-5||d>25)return;
 const nx=dx/d,ny=dy/d,overlap=(25-d)*.5;a.x-=nx*overlap;a.y-=ny*overlap;b.x+=nx*overlap;b.y+=ny*overlap;
 const rel=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
 if(rel<0){const j=-rel*.55;a.vx-=nx*j;a.vy-=ny*j;b.vx+=nx*j;b.vy+=ny*j;
  ramContact(race,a,b,nx,ny,j);
  if(!a.collideTimer)a.damage=clamp(a.damage+j*.034/a.spec.armor*(a.shield?.65:1),0,100);
  if(!b.collideTimer)b.damage=clamp(b.damage+j*.034/b.spec.armor*(b.shield?.65:1),0,100);
  a.collideTimer=b.collideTimer=.25;
 }
}
export function orderCars(race){return [...race.cars].sort((a,b)=>a.finish!==null&&b.finish!==null?a.finish-b.finish:a.finish!==null?-1:b.finish!==null?1:a.wrecked!==b.wrecked?(a.wrecked?1:-1):b.progress-a.progress);}
function arcadeStep(race,car,input){
 if(!race.arcade)return;
 for(const pickup of race.pickups){if(!pickup.active&&race.elapsed>=pickup.respawn)pickup.active=true;if(!pickup.active||Math.hypot(car.x-pickup.x,car.y-pickup.y)>20)continue;
  pickup.active=false;pickup.respawn=race.elapsed+18;car.pickups[pickup.type]++;
  if(pickup.type==='boost')car.boost=Math.min(car.boostCapacity,car.boost+45);
  else if(pickup.type==='repair')car.damage=Math.max(0,car.damage-15);
  else if(pickup.type==='pulse')car.pulseCharges=Math.min(5,car.pulseCharges+1);
  else if(pickup.type==='ammo')car.ammo=Math.min(car.ammoCapacity,car.ammo+24);
  else if(pickup.type==='cash')car.combat.cash=Math.min(300,car.combat.cash+75);
  else{car.slip=Math.max(car.slip,1);car.vx*=.72;car.vy*=.72}
 }
 if(input.pulse&&car.pulseCharges>0&&car.pulseCooldown<=0){
  car.pulseCharges--;car.pulseCooldown=1.4;
  race.pulses.push({x:car.x,y:car.y,t:race.elapsed,color:car.color});
  // Purely fictional arcade energy field: nearby racers briefly lose speed.
  for(const other of race.cars){if(other===car||other.wrecked||other.finish!==null||Math.hypot(other.x-car.x,other.y-car.y)>85)continue;other.vx*=.68;other.vy*=.68;other.damage=clamp(other.damage+9/other.spec.armor*(other.shield?.65:1),0,100)}
 }
 race.pulses=race.pulses.filter(p=>race.elapsed-p.t<.45).slice(-16);
}
export function step(race,input,dt){
 if(race.ended)return;dt=clamp(dt,0,1/30);race.frame++;
 if(race.countdown>0){race.countdown=Math.max(0,race.countdown-dt);return}
 race.elapsed+=dt;
 for(const c of race.cars){
  if(c.finish!==null||c.wrecked)continue;
  const control=c.ai?aiInput(c,race):input;drive(c,control,race.track,dt);arcadeStep(race,c,control);combatStep(race,c,control,dt);
  if(!c.ai)for(const token of race.contractTokens){if(token.active&&Math.hypot(c.x-token.x,c.y-token.y)<24){token.active=false;race.contractCollected++}}
  if(c.damage>=100){c.wrecked=true;c.vx=c.vy=0;continue}
  if(c.progress>=race.track.length*race.laps){c.finish=race.elapsed;c.lap=race.laps;}
 }
 for(let i=0;i<race.cars.length;i++)for(let j=i+1;j<race.cars.length;j++)if(race.cars[i].finish===null&&race.cars[j].finish===null&&!race.cars[i].wrecked&&!race.cars[j].wrecked)collide(race,race.cars[i],race.cars[j]);
 for(const c of race.cars){if(c.damage>=100&&c.finish===null){c.wrecked=true;c.vx=c.vy=0;}}if(race.arcade)pruneCombat(race);
 race.rank=orderCars(race).findIndex(c=>c===race.player)+1;
 if(race.player.finish!==null||race.player.wrecked||race.elapsed>600){race.ended=true;race.results=orderCars(race).map((c,i)=>({rank:i+1,name:c.name,id:c.id,leagueId:c.leagueId,time:c.finish,progress:c.progress,damage:c.damage,wrecked:c.wrecked}));}
}
export function speedKph(c){return Math.round(Math.hypot(c.vx,c.vy)*.73)}
export function formatTime(s){if(!Number.isFinite(s))return '—';return Math.floor(s/60)+':'+(s%60).toFixed(2).padStart(5,'0')}
