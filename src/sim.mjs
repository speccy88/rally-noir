import {nearest,positionAt} from './tracks.mjs';
import {combatLoadout,courseHazards,aiCombat,combatStep,ramContact,pruneCombat,weaponsReady} from './combat.mjs';
export const CARS=[
 {id:'marten',guns:1,name:'Marten GT',color:'#d84532',price:0,accel:175,top:315,grip:5.5,turn:2.45,armor:1.0},
 {id:'viper',guns:1,name:'Viper RS',color:'#45b8a6',price:2200,accel:210,top:340,grip:6.2,turn:2.6,armor:.9},
 {id:'falcon',guns:1,name:'Falcon XR',color:'#8a91e2',price:5100,accel:245,top:372,grip:5.85,turn:2.7,armor:1.12},
 {id:'phantom',guns:2,name:'Phantom R',color:'#e86e69',price:9750,accel:270,top:395,grip:6.65,turn:2.85,armor:1.2},
 {id:'lynx',guns:2,name:'Lynx Turbo',color:'#e2b44c',price:16000,accel:290,top:420,grip:7.0,turn:2.90,armor:1.30},
 {id:'spectre',guns:2,name:'Spectre X',color:'#76bb6f',price:24000,accel:315,top:445,grip:7.35,turn:3.05,armor:1.42}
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
 return {id:idx,slot:idx,name:idx===0?'VOUS':['MICA','VOLT','ASH','GHOST','NOVA'][idx-1],color:idx===0?base.color:colors[idx-1],...p,vx:0,vy:0,progress:s,lastS:p.s,lap:1,splits:[],lastLine:0,bestLap:null,finish:null,damage,ai:idx!==0,spec:config(base,up),boost:100,collideTimer:0,steerVisual:0,braking:false,boosting:false,skidding:false,off:false,wrecked:false,boostCapacity:100,pulseCharges:3,pulseCooldown:0,shield:false,leagueId:null,skill:1,pickups:{boost:0,repair:0,pulse:0,hazard:0,ammo:0,cash:0,bigCash:0,bigRepair:0}};
}
export function createRace(track,{car=CARS[0],upgrades={},damage=0,mode='career',difficulty='standard',laps=track.laps,opponents=null,arcade=false,market=null,contract=null,gridSlot=0}={}){
 const kit=Array.isArray(market)?market:market?[market]:[];
 const tier=Math.min(3,Math.floor(track.unlock/2));
 const rivals=[CARS[tier],CARS[tier],CARS[Math.min(3,tier+1)],CARS[tier],CARS[Math.min(3,tier+1)]];
 const bots=[createCar(track,0,car,upgrades,kit.includes('kit')?Math.max(0,damage-25):damage)];
 if(mode!=='time-trial'){
  const list=opponents??rivals.map(c=>({car:c.id}));
  list.forEach((r,i)=>{const c=CARS.find(c=>c.id===r.car)??CARS[0],bot=createCar(track,i+1,c,r.upgrades??{},0);if(r.name)bot.name=r.name;if(r.id)bot.leagueId=r.id;if(Number.isFinite(r.skill))bot.skill=clamp(r.skill,.7,1.08);bots.push(bot)})
 }
 // Rotate grid slots without changing identity, controls, equipment or car IDs.
 if(Number.isInteger(gridSlot)&&gridSlot>0&&gridSlot<bots.length){
  const grid=bots.map(({x,y,angle,progress,lastS,s,slot})=>({x,y,angle,progress,lastS,s,slot}));
  bots.forEach((car,i)=>Object.assign(car,grid[(i+gridSlot)%bots.length]))
 }
 if(kit.includes('cell')){bots[0].boostCapacity=145;bots[0].boost=145}
 if(kit.includes('shield'))bots[0].shield=true;
 if(arcade){
  bots.forEach((c,i)=>combatLoadout(c,i===0?kit:null,i===0&&mode==='league'));
  if(kit.includes('sabotage')&&bots.length>1){
   // Compare upgraded cars at each driver's pace, independently of grid order.
   const rival=bots.slice(1).reduce((a,b)=>a.spec.top*a.skill>=b.spec.top*b.skill?a:b);
   rival.damage=18;
  }
 }
 const pickups=arcade?Array.from({length:18},(_,i)=>{const p=positionAt(track,Math.min(track.length-195,(i+.5)*track.length/18),(i%2?1:-1)*track.width*.22);return {...p,id:i,type:i===10?'bigCash':i===13?'bigRepair':['boost','repair','pulse','ammo','cash','hazard'][i%6],active:true,respawn:0}}):[];
 const contractTokens=contract?.id==='tokens'?[.18,.48,.79].map((f,i)=>({...positionAt(track,track.length*f,(i%2?1:-1)*track.width*.12),active:true})):[];
 return {contract,contractTokens,contractCollected:0,track,mode,difficulty,laps,cars:bots,elapsed:0,countdown:3.6,ended:false,endReason:null,results:null,frame:0,player:bots[0],events:[],rank:bots[0].slot+1,arcade,pickups,pulses:[],hazards:arcade?courseHazards(track):[],effects:[]};
}
function aiInput(car,race){
 const track=race.track,p=nearest(track,car.x,car.y),speed=Math.hypot(car.vx,car.vy);
 const easy=race.difficulty==='casual',hard=race.difficulty==='hard';
 const look=clamp(58+speed*.28,58,162);
 const aim=positionAt(track,p.s+look),exit=positionAt(track,p.s+look+55);
 // Sample both parts of a turn so an approaching S-bend cannot cancel itself out.
 const bend=Math.abs(wrapAngle(aim.angle-p.angle))+Math.abs(wrapAngle(exit.angle-aim.angle));
 const lane=car.id%2?1:-1;
 let offset=track.width*(lane*.10+Math.sin(car.id*2.4+race.elapsed*.48)*.075);
 // Pick a side before reaching a slower competitor, including a stopped car.
 // Work in the track's frame to avoid following a rival's spin.
 const fx=Math.cos(p.angle),fy=Math.sin(p.angle);
 let nearestAhead=look;
 for(const other of race.cars){
  if(other===car||other.wrecked||other.finish!==null)continue;
  const dx=other.x-car.x,dy=other.y-car.y,d=dx*fx+dy*fy;
  if(d<8||d>nearestAhead)continue;
  const side=p.side+dy*fx-dx*fy;
  if(Math.abs(side-offset)>28)continue;
  const pass=Math.abs(side)<6?lane:-Math.sign(side);
  offset=clamp(side+pass*33,-track.width*.31,track.width*.31);
  nearestAhead=d;
 }
 // Tight turns take priority over passing. Aim just past the apex.
 offset*=clamp(1.45-bend,.2,1);
 const error=wrapAngle(Math.atan2(aim.y+Math.cos(aim.angle)*offset-car.y,
                                  aim.x-Math.sin(aim.angle)*offset-car.x)-car.angle);
 const ability=(1+(car.skill-1)*(easy?.22:.60))*(1+.018*Math.sin(car.id*4+race.elapsed*.7));
 const pace=easy?Math.min(317,car.spec.top*.80):car.spec.top*(hard?.995:.91);
 const target=pace*ability*(1-clamp(bend*(easy?.58:.49),.015,.67));
 const excess=speed-target;
 const brake=speed>72?clamp(Math.max((excess-10)/52,(Math.abs(error)-.95)*2),0,.86):0;
 const boost=!easy&&bend<(hard?.22:.13)&&Math.abs(error)<.18&&speed>155
             &&car.boost>18&&speed<target*(hard?1.16:1.07);
 return {steer:clamp(error*2.3,-1,1),gas:brake?0:boost?1:clamp(.45-excess*.06,.04,1),
         brake,boost,...aiCombat(car,race)};
}

// Dimensions of the oriented chassis. A broad-phase bounding circle rejects
// distant cars before testing the four separating axes of the two bodies.
const halfLength=21,halfWidth=11;
function support(fx,fy,nx,ny){
 return halfLength*Math.abs(fx*nx+fy*ny)+halfWidth*Math.abs(fx*ny-fy*nx);
}
function constrainCar(car,track){
 const p=nearest(track,car.x,car.y),barrier=track.width*.5+18;
 if(p.distance<barrier-Math.hypot(halfLength,halfWidth))return p;
 const nx=(car.x-p.x)/p.distance,ny=(car.y-p.y)/p.distance;
 const limit=barrier-support(Math.cos(car.angle),Math.sin(car.angle),nx,ny);
 if(p.distance<=limit)return p;
 car.x=p.x+nx*limit;car.y=p.y+ny*limit;
 const out=car.vx*nx+car.vy*ny;
 if(out>0){
  // Deflect the normal component only. Sliding along a rail shouldn't drain
  // the car's condition each tick or stop forward motion.
  car.vx-=nx*out*1.18;car.vy-=ny*out*1.18;
  if(out>36){
   car.damage=clamp(car.damage+(out-36)*.014/car.spec.armor*(car.shield?.65:1),0,100);
   car.skidding=true;
  }
 }
 return nearest(track,car.x,car.y);
}
function drive(car,input,track,dt){
 const p=nearest(track,car.x,car.y),road=p.distance<track.width*.5;
 const surface=track.surface==='ice'?.58:track.surface==='gravel'?.82:track.surface==='sand'?.76:track.surface==='salt'?.92:1;
 const grip=car.spec.grip*1.42*(road?surface:.42)*(car.slip>0?.27:1);
 const fx=Math.cos(car.angle),fy=Math.sin(car.angle);
 let v=car.vx*fx+car.vy*fy,lateral=car.vy*fx-car.vx*fy;
 const damageScale=1-car.damage*.0028;
 const steer=clamp(input.steer||0,-1,1),gas=clamp(input.gas||0,0,1),brake=clamp(input.brake||0,0,1);
 car.braking=brake>.05&&v>2;
 car.boosting=!!input.boost&&gas>.2&&!brake&&car.boost>0&&road&&v>=0;
 if(car.rocket&&car.boosting)car.damage=Math.min(100,car.damage+1.5*dt);
 car.boost=clamp(car.boost+(car.boosting?-30:7)*dt,0,car.boostCapacity);
 car.pulseCooldown=Math.max(0,car.pulseCooldown-dt);
 car.collideTimer=Math.max(0,car.collideTimer-dt);
 const top=car.spec.top*damageScale*(road?1:.65)*(car.boosting?(car.rocket?1.30:1.19):1);
 v+=gas*car.spec.accel*1.22*damageScale*(car.boosting?(car.rocket?1.64:1.44):1)*dt;
 if(brake){
  if(v>2||gas)v=Math.max(0,v-440*brake*dt);
  else v=Math.max(-92,v-126*brake*dt);
 }
 v*=Math.exp(-(gas?.18:.65)*(road?1:2.5)*dt);
 if(v>top)v=Math.max(top,v-660*dt);
 const traction=clamp(Math.abs(v)/78,gas||brake?.35:0,1);
 const turn=(steer+(car.slip>0?Math.sin(car.slip*7+car.id)*.27:0))*car.spec.turn*1.38*
             traction*(v<0?-1:1)*(1-clamp(Math.abs(v)/top,0,1)*.20);
 const yaw=turn*dt;
 car.angle=wrapAngle(car.angle+yaw);
 car.steerVisual=steer;
 // Rotate the velocity into the new chassis frame, then damp the lateral
 // component. This preserves a visible tail slide when braking or on ice.
 const drift=lateral*Math.cos(yaw)-v*Math.sin(yaw);
 v+=(v*(Math.cos(yaw)-1)+lateral*Math.sin(yaw))*.45;
 lateral=drift*Math.exp(-grip*(car.braking?.67:1)*dt);
 car.skidding=Math.abs(lateral)>49||car.braking&&v>148||car.slip>0&&Math.abs(v)>35;
 car.vx=Math.cos(car.angle)*v-Math.sin(car.angle)*lateral;
 car.vy=Math.sin(car.angle)*v+Math.cos(car.angle)*lateral;
 car.x+=car.vx*dt;car.y+=car.vy*dt;
 const q=constrainCar(car,track);
 car.off=q.distance>track.width*.5;
 let delta=q.s-car.lastS;
 if(delta>track.length/2)delta-=track.length;
 if(delta<-track.length/2)delta+=track.length;
 // The nearest point can switch between adjacent arms at an inside hairpin.
 // Accept a short local switch, never progress from a jump across the map.
 const moved=Math.hypot(car.vx,car.vy)*dt;
 if(Math.abs(delta)<=moved*3+8)car.progress+=delta;
 else if(Math.abs(delta)<track.width*2){
  const previous=positionAt(track,car.lastS);
  if(Math.hypot(previous.x-car.x,previous.y-car.y)<=track.width*.5+18+moved)car.progress+=delta;
 }
 car.lastS=q.s;
}
function collide(race,a,b){
 const dx=b.x-a.x,dy=b.y-a.y;
 if(dx*dx+dy*dy>=4*(halfLength*halfLength+halfWidth*halfWidth))return;
 const ax=Math.cos(a.angle),ay=Math.sin(a.angle),bx=Math.cos(b.angle),by=Math.sin(b.angle);
 let depth=Infinity,nx=0,ny=0;
 for(const [x,y] of [[ax,ay],[-ay,ax],[bx,by],[-by,bx]]){
  const signed=dx*x+dy*y;
  const overlap=support(ax,ay,x,y)+support(bx,by,x,y)-Math.abs(signed);
  if(overlap<=0)return;
  if(overlap<depth){
   depth=overlap;
   nx=signed<0?-x:x;ny=signed<0?-y:y;
  }
 }
 a.x-=nx*depth*.5;a.y-=ny*depth*.5;b.x+=nx*depth*.5;b.y+=ny*depth*.5;
 const closing=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
 if(closing>0){
  const j=closing*.565;
  a.vx-=nx*j;a.vy-=ny*j;b.vx+=nx*j;b.vy+=ny*j;
  if(j>12){
   ramContact(race,a,b,nx,ny,j);
   for(const c of [a,b]){
    if(!c.collideTimer)c.damage=clamp(c.damage+(j-12)*.024/c.spec.armor*(c.shield?.65:1),0,100);
    c.collideTimer=.24;
   }
  }
 }
 constrainCar(a,race.track);constrainCar(b,race.track);
}
export function orderCars(race){return [...race.cars].sort((a,b)=>a.finish!==null&&b.finish!==null?a.finish-b.finish:a.finish!==null?-1:b.finish!==null?1:a.wrecked!==b.wrecked?(a.wrecked?1:-1):b.progress-a.progress||a.slot-b.slot);}
function arcadeStep(race,car,input){
 if(!race.arcade)return;
 for(const pickup of race.pickups){if(!pickup.active&&race.elapsed>=pickup.respawn)pickup.active=true;if(!pickup.active||Math.hypot(car.x-pickup.x,car.y-pickup.y)>20)continue;
  pickup.active=false;pickup.respawn=race.elapsed+9;car.pickups[pickup.type]++;
  const before={boost:car.boost,repair:car.damage,pulse:car.pulseCharges,ammo:car.ammo,cash:car.combat.cash};
  if(pickup.type==='boost')car.boost=Math.min(car.boostCapacity,car.boost+45);
  else if(pickup.type==='bigRepair')car.damage=Math.max(0,car.damage-25);
  else if(pickup.type==='repair')car.damage=Math.max(0,car.damage-(2+(pickup.id+car.pickups.repair*3)%4));
  else if(pickup.type==='pulse')car.pulseCharges=Math.min(5,car.pulseCharges+1);
  else if(pickup.type==='ammo')car.ammo=Math.min(car.ammoCapacity,car.ammo+24);
  else if(pickup.type==='cash'||pickup.type==='bigCash')car.combat.cash+=pickup.type==='cash'?50:150;
  else{car.slip=Math.max(car.slip,1);car.vx*=.72;car.vy*=.72}
  const diff=Math.round(before.repair)-Math.round(car.damage);
  const label={bigCash:'+150 $',bigRepair:diff?'−'+diff+' %':'',repair:diff?'−'+diff+' %':'',cash:'+50 $',boost:car.boost>before.boost?'TURBO +':'',ammo:car.ammo>before.ammo?'+'+(car.ammo-before.ammo)+' TIRS':'',pulse:car.pulseCharges>before.pulse?'+1 ONDE':'',hazard:'GLISSADE'}[pickup.type];
  if(label)race.events.push({car,label,t:race.elapsed,kind:pickup.type});
 }
 if(input.pulse&&weaponsReady(race)&&car.pulseCharges>0&&car.pulseCooldown<=0){
  car.pulseCharges--;car.pulseCooldown=1.4;
  race.pulses.push({x:car.x,y:car.y,t:race.elapsed,color:car.color});
  // Purely fictional arcade energy field: nearby racers briefly lose speed.
  for(const other of race.cars){if(other===car||other.wrecked||other.finish!==null||Math.hypot(other.x-car.x,other.y-car.y)>85)continue;other.vx*=.68;other.vy*=.68;other.damage=clamp(other.damage+4/other.spec.armor*(other.shield?.65:1),0,100)}
 }
 race.pulses=race.pulses.filter(p=>race.elapsed-p.t<.45).slice(-16);
}
export function step(race,input,dt){
 if(race.ended)return;dt=clamp(dt,0,1/30);race.frame++;
 if(race.countdown>0){race.countdown=Math.max(0,race.countdown-dt);return}
 race.elapsed+=dt;
 if(race.events.length)race.events=race.events.filter(e=>race.elapsed-e.t<.95);
 for(const c of race.cars){
  if(c.wrecked||c.damage>=100)continue;
  if(c.finish!==null){
   // Let each finisher roll past the line without changing their recorded time.
   const k=Math.exp(-3.9*dt);c.vx*=k;c.vy*=k;
   const o=nearest(race.track,c.x,c.y),a=positionAt(race.track,o.s+Math.hypot(c.vx,c.vy)*dt,o.side);
   c.x=a.x;c.y=a.y;c.angle=a.angle;c.boosting=false;c.skidding=false;continue
  }
  const prev=c.progress;
  const control=c.ai?aiInput(c,race):input;
  drive(c,control,race.track,dt);
  if(c.damage>=100){c.wrecked=true;c.vx=c.vy=0;continue}
  arcadeStep(race,c,control);combatStep(race,c,control,dt);
  if(!c.ai)for(const token of race.contractTokens){if(token.active&&Math.hypot(c.x-token.x,c.y-token.y)<24){token.active=false;race.contractCollected++}}
  if(c.damage>=100){c.wrecked=true;c.vx=c.vy=0;continue}
  // One split per complete forward circuit. Reversing over the same line cannot add a lap.
  const goal=(c.splits.length+1)*race.track.length;
  if(c.progress>=goal&&prev<goal){
   const crossing=race.elapsed-dt*(c.progress-goal)/(c.progress-prev);
   const split=crossing-c.lastLine;
   c.splits.push(split);c.bestLap=Math.min(c.bestLap??Infinity,split);c.lastLine=crossing;
   if(c.splits.length===race.laps)c.finish=crossing;
  }
  c.lap=Math.min(race.laps,1+c.splits.length);
 }
 for(let i=0;i<race.cars.length;i++)for(let j=i+1;j<race.cars.length;j++)if(race.cars[i].finish===null&&race.cars[j].finish===null&&!race.cars[i].wrecked&&!race.cars[j].wrecked)collide(race,race.cars[i],race.cars[j]);
 for(const c of race.cars){if(c.damage>=100&&c.finish===null){c.wrecked=true;c.vx=c.vy=0;}}if(race.arcade)pruneCombat(race);
 const player=race.player,hasRivals=race.cars.length>1;
 if(player.wrecked)race.endReason='wreck';
 else if(player.finish!==null)race.endReason='finish';
 else if(hasRivals&&race.cars.every(c=>c===player||c.wrecked)){
  // A knockout win has an elapsed duel time, but no artificial lap or split.
  race.endReason='elimination';
  player.finish=race.elapsed;
 }else if(hasRivals&&race.cars.every(c=>c===player||c.finish!==null))race.endReason='opponents';
 else if(race.elapsed>=600)race.endReason='timeout';
 const order=orderCars(race);
 race.rank=order.indexOf(player)+1;
 if(race.endReason){
  race.ended=true;
  race.results=order.map((c,i)=>({rank:i+1,name:c.name,id:c.id,leagueId:c.leagueId,time:c.finish,bestLap:c.bestLap,progress:c.progress,damage:c.damage,wrecked:c.wrecked}));
 }
}
export function speedKph(c){return Math.round(Math.hypot(c.vx,c.vy)*.73)}
export function formatTime(s){if(!Number.isFinite(s))return '—';const cs=Math.round(s*100);return Math.floor(cs/6000)+':'+(cs%6000/100).toFixed(2).padStart(5,'0')}
