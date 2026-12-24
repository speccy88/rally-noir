import {orderCars,speedKph,formatTime} from './sim.mjs';
import {nearest} from './tracks.mjs';
import {drawShowroom} from './showroom.mjs';
import {speedDial,itemGraphic} from './console.mjs';
const $=id=>document.getElementById(id);
function write(id,value){
 const e=$(id),text=String(value);if(e.textContent!==text)e.textContent=text
}
function gauge(id,value){
 const e=$(id),p=Math.min(100,Math.max(0,Math.round(value)))+'%';
 if(e.style.width!==p)e.style.width=p
}
export function preparePanel(race){
 const p=race.player;
 $('game').classList.toggle('solo',race.cars.length===1);
 $('game').classList.toggle('six',race.cars.length>4);
 const list=$('rivals');list.replaceChildren();
 const strip=$('ammo-stock');strip.replaceChildren();strip.hidden=!race.arcade;
 if(race.arcade)for(const [id,label] of [['oil','Huile'],['mines','Pièges'],['pulse','Ondes']]){
  const b=document.createElement('div'),count=document.createElement('strong');
  b.title=label;count.id='stock-'+id;b.append(itemGraphic(id),count);strip.append(b)
 }

 for(const a of race.cars.slice(1)){
  const row=document.createElement('div');row.id='driver-'+a.id;
  row.style.setProperty('--paint',a.color);
  for(const id of ['pos','name','state']){
   const s=document.createElement('span');s.id=id+'-'+a.id;
   if(id==='name')s.textContent=a.name;row.append(s)
  }
  list.append(row)
 }
 drawShowroom($('car-profile'),p.spec.id,p.color);
 $('panel').style.setProperty('--own',p.color);
 write('driver-name',p.name);write('rank-total','/'+race.cars.length);
 write('lap-total','/'+race.laps);
 $('finish-flag').hidden=true;$('ammo-line').hidden=!race.arcade;
 $('rivals').hidden=race.cars.length===1;
}
export function panel(race){
 const p=race.player,now=p.finish??race.elapsed;
 write('rank',race.rank);write('lap',p.lap);write('timer',formatTime(now));
 write('split',formatTime(p.finish===null?now-p.lastLine:p.splits.at(-1)));
 write('best-lap',formatTime(p.bestLap));write('speed',speedKph(p));speedDial(speedKph(p));
 write('damage-value',Math.round(p.damage)+' %');
 gauge('boost-meter',100*p.boost/p.boostCapacity);gauge('damage-meter',p.damage);
 $('damage-line').classList.toggle('critical',p.damage>=70);
 const order=orderCars(race);
 for(const a of race.cars.slice(1)){
  write('pos-'+a.id,order.indexOf(a)+1);
  write('state-'+a.id,a.wrecked?'H.-C.':a.finish!==null?'FIN':(innerHeight>=690&&innerWidth>innerHeight?'TOUR ':'T')+a.lap+'/'+race.laps);
  $('driver-'+a.id).classList.toggle('out',a.wrecked)
 }
 if(race.arcade){
  gauge('ammo-meter',p.ammo/p.ammoCapacity*100);write('ammo-value',p.ammo);
  write('stock-oil',p.oil);write('stock-mines',p.mine);write('stock-pulse',p.pulseCharges);
  write('combat-hud','Huile '+p.oil+' · Pièges '+p.mine);write('pulse-hud','Onde '+p.pulseCharges);
  for(const [id,count] of [['fire-btn',p.ammo],['mine-btn',p.mine],['oil-btn',p.oil],['pulse-btn',p.pulseCharges]]){
   const b=$(id);b.querySelector('b').textContent=count;b.classList.toggle('empty',count<=0)
  }
 }
 if(race.contract)write('contract-hud',race.contract.id==='tokens'?'BALISES '+race.contractCollected+'/3':race.contract.name);
 const q=nearest(race.track,p.x,p.y);
 const wrong=(p.vx*Math.cos(q.angle)+p.vy*Math.sin(q.angle)) < -28;
 const message=wrong?'SENS INVERSE':p.slip>0?'GLISSADE':p.off?'HORS PISTE':p.splits.length&&race.elapsed-p.lastLine<2.1?
  (p.lap===race.laps?'DERNIER TOUR':'TOUR '+p.splits.length)+' · '+formatTime(p.splits.at(-1)):'';
 $('race-message').hidden=!message||p.finish!==null;write('race-message',message);
 const signal=$('countdown');
 signal.hidden=race.elapsed>1.05;
 if(!signal.hidden){
  const n=race.countdown===0?4:Math.min(3,Math.floor((3.6-race.countdown)/.9));
  signal.dataset.lamps=n;signal.setAttribute('aria-label',n===4?'Départ':'Départ dans '+Math.ceil(race.countdown)+' secondes')
 }
 $('finish-flag').hidden=p.finish===null;
}
