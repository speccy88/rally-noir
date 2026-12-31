// Arcade-only fictional race combat. Values are game balance units, not real-world specifications.
import {positionAt} from './tracks.mjs';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// Fixed 120 Hz steps may sum to just below 2.0 at the two-second boundary.
export const weaponsReady=race=>race.elapsed>=2-1e-9;
export function combatLoadout(car,market=null,leaguePlayer=false){
 const kit=Array.isArray(market)?market:market?[market]:[];
 Object.assign(car,{armed:true,ammo:54,ammoCapacity:54,fireCooldown:0,oil:2,mine:leaguePlayer?0:2,trapCooldown:0,mineHeld:false,oilHeld:false,slip:0,spikes:kit.includes('spikes')?2:1,rocket:kit.includes('rocket'),lastHit:null,combat:{shots:0,hits:0,ramHits:0,oilUsed:0,minesUsed:0,knockouts:0,damageDealt:0,cash:0}});
 if(kit.includes('ammo')){car.ammo=car.ammoCapacity=90}
 if(kit.includes('mines'))car.mine=8;
 if(kit.includes('oil'))car.oil=6;
 if(kit.includes('rocket')){car.boostCapacity=175;car.boost=175}
}
export function courseHazards(track){
 return Array.from({length:6},(_,i)=>({...positionAt(track,track.length*[.111,.222,.389,.556,.667,.833][i],(i%2?1:-1)*track.width*.17),kind:'oil',owner:null,active:true,until:Infinity,r:19}));
}
function addEffect(race,x,y,kind,extra={}){race.effects.push({x,y,kind,t:race.elapsed,...extra});if(race.effects.length>100)race.effects.splice(0,race.effects.length-100)}
export function applyCombatDamage(race,target,source,amount,kind){
 if(target.wrecked||target.finish!==null)return false;
 const before=target.damage,delta=amount/target.spec.armor*(target.shield?.65:1);
 target.damage=clamp(before+delta,0,100);target.lastHit=race.elapsed;
 if(source&&source!==target){source.combat.damageDealt+=target.damage-before;source.combat.hits++;if(kind==='ram')source.combat.ramHits++}
 addEffect(race,target.x,target.y,'spark',{color:'#ffb75c'});
 if(target.damage>=100){target.wrecked=true;target.vx=target.vy=0;addEffect(race,target.x,target.y,'wreck');if(source&&source!==target)source.combat.knockouts++}
 return true;
}
export function combatTarget(car,race){
 // Simple virtual-world overlap selection; all aiming is restricted to the game.
 const fx=Math.cos(car.angle),fy=Math.sin(car.angle);let best=null,bestD=Infinity;
 for(const other of race.cars){if(other===car||other.wrecked||other.finish!==null)continue;const dx=other.x-car.x,dy=other.y-car.y,forward=dx*fx+dy*fy,side=Math.abs(-dx*fy+dy*fx);
  if(forward>15&&forward<145&&side<13+forward*.10&&forward<bestD){best=other;bestD=forward}
 }return best;
}
export function aiCombat(car,race){
 if(!race.arcade||!weaponsReady(race))return {};
 const expert=race.difficulty==='hard',easy=race.difficulty==='casual';
 // Stagger decisions by driver in simulation seconds, independently of FPS.
 const phase=race.elapsed+car.id*.91;
 const canFire=phase%(expert?1.9:easy?3.5:2.65)<(expert?.32:easy?.15:.24);
 const behind=race.cars.some(o=>o!==car&&!o.wrecked&&o.finish===null&&
  Math.hypot(o.x-car.x,o.y-car.y)<90&&(o.x-car.x)*Math.cos(car.angle)+(o.y-car.y)*Math.sin(car.angle)<-15);
 return {
  fire:canFire&&car.ammo>0&&!!combatTarget(car,race),
  oil:behind&&phase%11.5<.22,
  mine:behind&&phase%(expert?12.5:17)<.24,
  pulse:behind&&phase%(expert?8.5:easy?17:12.75)<.3
 };
}
export function combatStep(race,car,input,dt){
 if(!race.arcade||car.wrecked||car.finish!==null)return;
 car.fireCooldown=Math.max(0,car.fireCooldown-dt);car.trapCooldown=Math.max(0,car.trapCooldown-dt);car.slip=Math.max(0,car.slip-dt);
 if(weaponsReady(race)){
  if(input.fire&&car.ammo>0&&car.fireCooldown===0){
   const count=Math.min(car.spec.guns,car.ammo);
   car.ammo-=count;car.fireCooldown=.15;car.combat.shots+=count;
   const target=combatTarget(car,race),fx=Math.cos(car.angle),fy=Math.sin(car.angle);
   for(let i=0;i<count;i++){
    const offset=i===0?8:-8;
    const x=car.x+fx*18-fy*offset,y=car.y+fy*18+fx*offset;
    addEffect(race,x,y,'shot',{ex:target?target.x-fy*offset*.5:x+fx*122,ey:target?target.y+fx*offset*.5:y+fy*122});
    if(target)applyCombatDamage(race,target,car,2.3,'shot');
   }
  }
  const newMine=!!input.mine&&!car.mineHeld,newOil=!!input.oil&&!car.oilHeld;car.mineHeld=!!input.mine;car.oilHeld=!!input.oil;
  if(car.trapCooldown===0&&((newOil&&car.oil>0)||(newMine&&car.mine>0))){
   const kind=newMine&&car.mine>0?'mine':'oil';car[kind]--;car.combat[kind==='mine'?'minesUsed':'oilUsed']++;car.trapCooldown=.8;
   race.hazards.push({kind,x:car.x-Math.cos(car.angle)*28,y:car.y-Math.sin(car.angle)*28,owner:car.id,active:true,until:race.elapsed+28,r:kind==='oil'?20:13,placed:race.elapsed});
  }
 }
 for(const q of race.hazards){if(!q.active||race.elapsed>q.until||q.owner===car.id&&race.elapsed-(q.placed??0)<1.2||Math.hypot(car.x-q.x,car.y-q.y)>q.r+6)continue;
  if(q.kind==='oil'){if(car.slip<=0){car.slip=.9;car.vx*=.90;car.vy*=.90;car.pickups.hazard++;addEffect(race,car.x,car.y,'slip')}else car.slip=Math.max(car.slip,.32)}
  if(q.kind==='mine'){q.active=false;car.vx*=.48;car.vy*=.48;const owner=race.cars.find(o=>o.id===q.owner);applyCombatDamage(race,car,owner,12,'mine');addEffect(race,q.x,q.y,'burst')}
 }
}
export function ramContact(race,a,b,nx,ny,j){
 if(!race.arcade||!weaponsReady(race)||j<14)return;
 const aFront=Math.cos(a.angle)*nx+Math.sin(a.angle)*ny>.64,bFront=-(Math.cos(b.angle)*nx+Math.sin(b.angle)*ny)>.64;
 if(aFront&&a.spikes&&!a.collideTimer)applyCombatDamage(race,b,a,Math.min(18,j*.048*a.spikes),'ram');
 if(bFront&&b.spikes&&!b.collideTimer)applyCombatDamage(race,a,b,Math.min(18,j*.048*b.spikes),'ram');
}
export function pruneCombat(race){
 race.effects=race.effects.filter(e=>race.elapsed-e.t<(e.kind==='shot'?.15:e.kind==='wreck'?1.6:.6)).slice(-100);
 race.hazards=race.hazards.filter(q=>q.active&&race.elapsed<=q.until).slice(-64);
}
