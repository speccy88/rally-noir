import {orderCars,speedKph,formatTime} from './sim.mjs';
import {nearest} from './tracks.mjs';
import {drawShowroom} from './showroom.mjs';
import {speedDial,itemGraphic} from './console.mjs';
const $=id=>document.getElementById(id);
function write(id,value){
 const e=typeof id==='string'?$(id):id,text=String(value);
 if(e.textContent!==text)e.textContent=text
}
function show(e,on){
 if(e.hidden===on)e.hidden=!on
}
function gauge(id,value){
 const e=$(id),p=Math.min(100,Math.max(0,Math.round(value)));
 // Clip a fixed red-to-green scale, so only its red section remains at low boost.
 if(e._level===p)return;
 e._level=p;e.style.clipPath='inset(0 '+(100-p)+'% 0 0)'
}
// Reserve 100% for an actual knockout, even after a hit worth 99.8 points.
const damageOf=car=>car.wrecked||car.damage>=100?100:Math.min(99,Math.round(car.damage));

// Rasterize the same bodywork as the garage, with a fixed side view. Rebuild
// only on a change of damage band, including when a pickup repairs the car.
function updateProfile(canvas,car,damage){
 const stage=damage===100?6:damage>=90?5:damage>=70?4:damage>=50?3:damage>=30?2:damage>=10?1:0;
 if(canvas._stage===stage)return;
 canvas._stage=stage;
 drawShowroom(canvas,car.spec.id,car.color,-.46);
 if(!stage)return;
 const c=canvas.getContext('2d');
 c.save();c.scale(canvas.width/160,canvas.height/82);
 c.globalCompositeOperation='source-atop';
 c.fillStyle='rgba(16,10,12,'+(stage*.09)+')';c.fillRect(0,0,160,82);
 function mark(points,color,width){
  c.beginPath();c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
 }
 // Bare metal on the doors, a split bumper and then a cracked windscreen.
 mark([50,48,64,45,61,49,85,46],'#311d21',4);
 mark([49,47,65,44,62,48,84,45],'#c0b8a2',1.5);
 if(stage>=2){
  mark([144,49,124,44,128,39,111,42],'#261b1c',7);
  mark([143,51,121,45,126,39,110,43],'#f8be75',2)
 }
 if(stage>=3){
  mark([68,28,75,35,82,30,89,41],'#d7e9e8',2);
  mark([75,35,70,42,62,39],'#b2b4c9',1.5);
  mark([15,45,36,37,32,44,41,46],'#21181b',5)
 }
 if(stage>=4){
  mark([96,39,118,40,142,50],'#1d1616',12);
  mark([101,41,117,37,126,45,137,43],'#a25228',3);
  c.globalCompositeOperation='source-over';
  for(const [x,y,s] of [[117,30,7],[114,24,8],[118,17,10],[124,11,9],[120,5,6]]){
   c.fillStyle=stage===4?'#d8d3c2c9':'#171315ee';c.fillRect(x,y,s,s);
   c.fillStyle=stage===4?'#ffffe2a1':'#78675edb';c.fillRect(x,y,s*.6,3)
  }
 }
 if(stage>=5){
  mark([108,41,108,30,115,37,116,23,122,37,129,31,128,44],'#fd5720',5);
  mark([110,41,116,34,118,42,124,37],'#ffdf68',3)
 }
 if(stage===6){
  mark([57,20,101,64,79,42,101,20,57,64],'#180a09',10);
  mark([57,20,101,64,79,42,101,20,57,64],'#ff503c',6)
 }
 c.restore()
}

function setupInstruments(){
 if($('mine-lights'))return;
 $('panel').prepend($('driver-name'));
 $('damage-line').prepend($('car-profile'));
 const lights=document.createElement('span');
 lights.id='mine-lights';lights.setAttribute('role','img');
 $('ammo-line').querySelector('label').append(lights)
}
function mineLights(n){
 const lights=$('mine-lights');
 if(lights._count===n)return;
 lights._count=n;
 lights.style.setProperty('--count',n);
 lights.title=n+(n===1?' mine':' mines');
 lights.setAttribute('aria-label',lights.title)
}
function rival(car,pos,laps){
 const row=$('driver-'+car.id),damage=damageOf(car);
 const out=damage===100,done=!out&&car.finish!==null;
 write('pos-'+car.id,pos);
 if(row._damage!==damage){
  row._damage=damage;
  row.style.setProperty('--damage',damage+'%')
 }
 const state=out?'H.-C.':done?'FIN':car.lap+'/'+laps;
 if(row._state!==state){
  row._state=state;
  row.classList.toggle('out',out);row.classList.toggle('finished',done);
  write('state-'+car.id,state)
 }
}
export function preparePanel(race){
 const p=race.player;
 setupInstruments();
 $('game').classList.toggle('solo',race.cars.length===1);
 $('game').classList.toggle('six',race.cars.length>4);
 const list=$('rivals');list.replaceChildren();
 const strip=$('ammo-stock');strip.replaceChildren();strip.hidden=!race.arcade;
 if(race.arcade)for(const [id,label] of [['oil','Huile'],['mines','Mines'],['pulse','Ondes']]){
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
 const profile=$('car-profile');profile._stage=-1;
 updateProfile(profile,p,damageOf(p));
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
 const speed=speedKph(p),damage=damageOf(p);
 write('best-lap',formatTime(p.bestLap));write('speed',speed);speedDial(speed);
 write('damage-value',damage+' %');updateProfile($('car-profile'),p,damage);
 gauge('boost-meter',100*p.boost/p.boostCapacity);gauge('damage-meter',damage);
 $('damage-line').classList.toggle('critical',damage>=70);
 const order=orderCars(race);
 for(let i=0;i<order.length;i++)if(order[i]!==p)rival(order[i],i+1,race.laps);
 if(race.arcade){
  gauge('ammo-meter',p.ammo/p.ammoCapacity*100);write('ammo-value',p.ammo);
  mineLights(p.mine);
  write('stock-oil',p.oil);write('stock-mines',p.mine);write('stock-pulse',p.pulseCharges);
  write('combat-hud','Huile '+p.oil+' · Mines '+p.mine);write('pulse-hud','Onde '+p.pulseCharges);
  for(const [id,count] of [['fire-btn',p.ammo],['mine-btn',p.mine],['oil-btn',p.oil],['pulse-btn',p.pulseCharges]]){
   const b=$(id);write(b.querySelector('b'),count);b.classList.toggle('empty',count<=0)
  }
 }
 if(race.contract)write('contract-hud',race.contract.id==='tokens'?'BALISES '+race.contractCollected+'/3':race.contract.name);
 const q=nearest(race.track,p.x,p.y);
 const wrong=(p.vx*Math.cos(q.angle)+p.vy*Math.sin(q.angle)) < -28;
 const message=wrong?'SENS INVERSE':p.slip>0?'GLISSADE':p.off?'HORS PISTE':p.splits.length&&race.elapsed-p.lastLine<2.1?
  (p.lap===race.laps?'DERNIER TOUR':'TOUR '+p.splits.length)+' · '+formatTime(p.splits.at(-1)):'';
 show($('race-message'),!!message&&p.finish===null);write('race-message',message);
 const signal=$('countdown');
 show(signal,race.elapsed<=1.05);
 if(!signal.hidden){
  const n=race.countdown===0?4:Math.min(3,Math.floor((3.6-race.countdown)/.9));
  const label=n===4?'Départ':'Départ dans '+Math.ceil(race.countdown)+' secondes';
  if(signal.dataset.lamps!==String(n))signal.dataset.lamps=n;
  if(signal.getAttribute('aria-label')!==label)signal.setAttribute('aria-label',label)
 }
 show($('finish-flag'),p.finish!==null)
}
