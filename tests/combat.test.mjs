import test from 'node:test';import assert from 'node:assert/strict';
import {createRace,step,CARS,wrapAngle} from '../src/sim.mjs';
import {combatStep,ramContact,combatTarget,pruneCombat} from '../src/combat.mjs';
import {TRACKS,positionAt} from '../src/tracks.mjs';
import {fresh,validateCareer} from '../src/career.mjs';
import {boards,MARKET,marketBuy,marketReturn,marketSelection,consumeMarket,settleLeague} from '../src/league.mjs';
function fixture(market=null){
 const r=createRace(TRACKS[0],{arcade:true,market,opponents:[{id:'r1',car:'marten',name:'RIVAL'}]});r.countdown=0;r.elapsed=2;r.pickups=[];r.hazards=[];
 const p=r.player,q=r.cars[1],pos=positionAt(r.track,r.track.length*.12);Object.assign(p,pos);Object.assign(q,{x:p.x+Math.cos(p.angle)*65,y:p.y+Math.sin(p.angle)*65,angle:p.angle});return {r,p,q}
}
test('arcade weapon consumes ammunition, damages actual car ahead, and misses behind',()=>{
 const {r,p,q}=fixture();assert.equal(combatTarget(p,r),q);const ammo=p.ammo;combatStep(r,p,{fire:true},1/120);assert.equal(p.ammo,ammo-1);assert(q.damage>0);assert.equal(p.combat.hits,1);assert.equal(r.effects[0].kind,'shot');
 const damage=q.damage;combatStep(r,p,{fire:true},1/120);assert.equal(q.damage,damage);p.fireCooldown=0;Object.assign(q,{x:p.x-Math.cos(p.angle)*65,y:p.y-Math.sin(p.angle)*65});combatStep(r,p,{fire:true},1/120);assert.equal(q.damage,damage);assert.equal(p.ammo,ammo-2);
 p.ammo=0;p.fireCooldown=0;const shots=p.combat.shots;combatStep(r,p,{fire:true},1/120);assert.equal(p.combat.shots,shots);
});
test('oil and mine are visible world hazards, finite stocks, owner grace, actual rival collision',()=>{
 const {r,p,q}=fixture('mines');assert.equal(p.mine,8);combatStep(r,p,{oil:true},1/120);assert.equal(p.oil,1);const oil=r.hazards[0];assert.equal(oil.kind,'oil');Object.assign(q,{x:oil.x,y:oil.y,vx:100,vy:0});combatStep(r,q,{},1/120);assert(q.slip>0);assert(q.vx<100);
 p.trapCooldown=0;combatStep(r,p,{mine:true},1/120);const mine=r.hazards[1];assert.equal(p.mine,7);const damage=q.damage;Object.assign(q,{x:mine.x,y:mine.y});combatStep(r,q,{},1/120);assert(q.damage>damage);assert.equal(mine.active,false);assert(r.effects.some(e=>e.kind==='burst'));pruneCombat(r);assert(!r.hazards.some(h=>h.kind==='mine'));
});
test('reinforced points equipment increases arcade front impact and wrecks the car without a false finish',()=>{
 const base=fixture(),strong=fixture('spikes');for(const f of [base,strong]){const nx=Math.cos(f.p.angle),ny=Math.sin(f.p.angle);ramContact(f.r,f.p,f.q,nx,ny,90)}
 assert(strong.q.damage>base.q.damage);strong.q.damage=99;strong.p.fireCooldown=0;combatStep(strong.r,strong.p,{fire:true},1/120);assert(strong.q.wrecked);assert.equal(strong.q.finish,null);assert.equal(strong.p.combat.knockouts,1);
});
test('classic race ignores all arcade actions and time trial can retain clean physics',()=>{
 const r=createRace(TRACKS[0],{arcade:false,mode:'time-trial'});r.countdown=0;assert.equal(r.hazards.length,0);step(r,{fire:true,oil:true,mine:true,pulse:true,gas:1},1/120);assert.equal(r.effects.length,0);assert.equal(r.player.armed,undefined)
});
test('all clandestine market items are persisted and effects are physically applied to race',()=>{
 for(const id of ['spikes','mines','oil','rocket','ammo','sabotage']){const s=fresh();s.cash=4000;assert(marketBuy(s,id));assert.equal(validateCareer(s).league.market,id);const {r,p,q}=fixture(id);
  if(id==='spikes')assert.equal(p.spikes,2);if(id==='mines')assert.equal(p.mine,8);if(id==='oil')assert.equal(p.oil,6);if(id==='rocket')assert.equal(p.boostCapacity,175);if(id==='ammo')assert.equal(p.ammoCapacity,90);if(id==='sabotage')assert.equal(q.damage,18)
 }
});
test('combat cash and knockout contract awarded only once on legitimate podium',()=>{
 const s=fresh(),b=boards(s)[0],r=createRace(b.track,{arcade:true,mode:'league',opponents:b.drivers.slice(0,3)});r.ended=true;r.rank=1;r.player.finish=40;r.player.combat.cash=75;r.player.combat.knockouts=1;r.results=[{id:0,rank:1},...b.drivers.slice(0,3).map((d,i)=>({id:i+1,leagueId:d.id,rank:i+2,wrecked:false}))];b.sponsor={id:'knockout',reward:300};const res=settleLeague(s,r,{board:b,sponsor:true});assert.equal(res.pickupBonus,75);assert.equal(res.sponsor,300);assert.equal(settleLeague(s,r,{board:b}),null);
});
test('oil on authored tracks, race effects remain bounded after simulation',()=>{
 const r=createRace(TRACKS[1],{arcade:true,difficulty:'standard'});assert.equal(r.hazards.filter(q=>q.kind==='oil').length,6);
 r.countdown=0;for(let i=0;i<120*35&&!r.ended;i++) step(r,{gas:1,steer:0,fire:true,oil:true,mine:true},1/120);
 assert(r.effects.length<=100);assert(r.hazards.length<=64);assert(r.cars.every(c=>Number.isFinite(c.x)&&Number.isFinite(c.damage)&&c.damage>=0&&c.damage<=100));assert(r.player.ammo>=0);assert(r.player.mine>=0);assert(r.player.oil>=0);
});

test('holding a trap button consumes only one stock until released',()=>{
 const {r,p}=fixture('mines');for(let i=0;i<240;i++)combatStep(r,p,{mine:true},1/120);assert.equal(p.mine,7);combatStep(r,p,{},1/120);combatStep(r,p,{mine:true},1/120);assert.equal(p.mine,6);assert.equal(r.hazards.filter(q=>q.kind==='mine').length,2);
});

test('multiple distinct one-race items combine, cannot double charge, refund or duplicate after consumption',()=>{
 const s=fresh();s.cash=4000;assert(marketBuy(s,'spikes'));assert(marketBuy(s,'mines'));assert(marketBuy(s,'ammo'));assert(marketBuy(s,'rocket'));assert(!marketBuy(s,'oil'));assert(!marketBuy(s,'spikes'));assert(!marketBuy(s,'cell'));
 let restored=validateCareer(s);assert.deepEqual(marketSelection(restored),['spikes','mines','ammo','rocket']);const {p}=fixture(marketSelection(restored));assert.equal(p.spikes,2);assert.equal(p.mine,8);assert.equal(p.ammoCapacity,90);assert.equal(p.boostCapacity,175);const cash=restored.cash;assert(marketReturn(restored,'ammo'));assert.equal(restored.cash,cash+MARKET.find(x=>x.id==='ammo').cost);assert(!marketReturn(restored,'ammo'));consumeMarket(restored);assert.deepEqual(marketSelection(restored),[]);assert.equal(restored.league.market,null);
});

test('all active weapons unlock after two racing seconds without consuming stock during the countdown',()=>{
 const r=createRace(TRACKS[0],{mode:'league',arcade:true,market:'mines',opponents:[{car:'viper'}]});
 r.countdown=0;r.hazards=[];r.pickups=[];
 const controls={pulse:true,mine:true,oil:true,fire:true},p=r.player;
 for(let i=0;i<239;i++)step(r,controls,1/120);
 for(const c of r.cars)assert.deepEqual([c.combat.shots,c.combat.minesUsed,c.combat.oilUsed,c.pulseCharges],[0,0,0,3]);
 assert.deepEqual([p.ammo,p.mine,p.oil],[54,8,2]);
 step(r,controls,1/120);
 assert.deepEqual([p.ammo,p.mine,p.oil,p.pulseCharges],[53,7,2,2]);
 assert.equal(createRace(TRACKS[0],{mode:'league',arcade:true}).player.mine,0);
 assert.equal(createRace(TRACKS[0],{mode:'practice',arcade:true}).player.mine,2);
});

test('gun count determines separate tracers, ammunition consumption and hits, including the last round',()=>{
 for(const [i,car] of CARS.entries()){
  const r=createRace(TRACKS[0],{car,arcade:true,opponents:[{car:'marten'}]});
  r.elapsed=2;r.hazards=[];
  const [p,q]=r.cars,count=i<3?1:2;
  Object.assign(p,{x:0,y:0,angle:0});Object.assign(q,{x:60,y:0});
  combatStep(r,p,{fire:true},1/120);
  const shots=r.effects.filter(e=>e.kind==='shot');
  assert.equal(new Set(shots.map(e=>e.y)).size,count);
  assert.deepEqual([p.ammo,p.combat.hits,p.combat.shots,q.damage],[54-count,count,count,2.3*count]);
  p.ammo=1;p.fireCooldown=0;
  combatStep(r,p,{fire:true},1/120);
  assert.equal(p.ammo,0);assert.equal(p.combat.shots,count+1);
 }
});

test('rocket fuel wears the chassis only during boost and sabotage selects the strongest driver',()=>{
 const normal=fixture(),rocket=fixture('rocket');
 for(const {r,p} of [normal,rocket]){
  step(r,{gas:1},1/120);
  assert.equal(p.damage,0);
  step(r,{gas:1,boost:true},1/120);
 }
 assert.ok(rocket.p.damage>0);assert.equal(normal.p.damage,0);
 assert.ok(Math.hypot(rocket.p.vx,rocket.p.vy)>Math.hypot(normal.p.vx,normal.p.vy));
 const before=rocket.p.damage;
 step(rocket.r,{boost:true,brake:1},1/120);
 assert.equal(rocket.p.damage,before);
 const r=createRace(TRACKS[0],{mode:'league',arcade:true,market:'sabotage',opponents:[
  {car:'viper',skill:.9},{car:'viper',skill:1},{car:'marten',skill:.95}]});
 assert.deepEqual(r.cars.map(c=>c.damage),[0,0,18,0]);
});

test('immediate end conditions preserve actual lap counts and the elapsed time of an elimination win',()=>{
 const dt=1/120;
 for(const reason of ['finish','wreck','opponents','elimination']){
  const {r,p,q}=fixture();
  if(reason==='finish')p.finish=1.9;
  if(reason==='wreck')p.damage=100;
  if(reason==='opponents')q.finish=1.95;
  if(reason==='elimination')q.damage=100;
  step(r,{},dt);
  assert.equal(r.ended,true);assert.equal(r.endReason,reason);
  const elapsed=r.elapsed;
  step(r,{gas:1},dt);assert.equal(r.elapsed,elapsed);
  if(reason==='elimination'){
   assert.equal(r.rank,1);assert.equal(r.results[0].time,elapsed);
   assert.equal(p.finish,elapsed);assert.equal(p.bestLap,null);assert.deepEqual(p.splits,[]);
  }
 }
 const solo=createRace(TRACKS[0],{mode:'time-trial'});
 solo.countdown=0;step(solo,{},dt);
 assert.equal(solo.ended,false);assert.equal(solo.player.finish,null);
});
