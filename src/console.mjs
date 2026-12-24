import {drawShowroom} from './showroom.mjs';
import {drawItemIcon} from './objects.mjs';
import {formatTime} from './sim.mjs';

const $=id=>document.getElementById(id);
function tag(name,cls,txt){
 const node=document.createElement(name);
 if(cls)node.className=cls;
 if(txt!=null)node.textContent=txt;
 return node
}
// Image Gen atlas is confined to workshop and market. Track and guide
// graphics share the same cutouts, even when the subject also has shop art.
const equipment=['engine','tires','handling','armor','mines','spikes','rocket','sabotage',
 'cell','shield','kit','oil','ammo','wrench','finish','advance'];
let partSheet;
export function equipmentArt(id){
 const tile=equipment.indexOf(id);
 if(tile<0)return itemGraphic(id);
 const canvas=tag('canvas','object equipment');canvas.width=160;canvas.height=108;
 canvas.setAttribute('aria-hidden','true');
 if(!partSheet){partSheet=new Image();partSheet.src='./assets/atelier.webp'}
 const draw=()=>{
  const c=canvas.getContext('2d'),col=tile%4,row=Math.floor(tile/4);
  const x=[0,317,628,932,1254],y=[0,321,609,931,1254];
  const w=x[col+1]-x[col],h=y[row+1]-y[row],k=110/Math.max(w,h);
  c.imageSmoothingQuality='high';
  c.drawImage(partSheet,x[col],y[row],w,h,80-w*k/2,54-h*k/2,w*k,h*k)
 };
 if(partSheet.naturalWidth)draw();else partSheet.addEventListener('load',draw,{once:true});
 return canvas
}
export function itemGraphic(id){
 const canvas=tag('canvas','object');canvas.width=96;canvas.height=64;
 canvas.setAttribute('aria-hidden','true');drawItemIcon(canvas,id);
 return canvas
}
export function model(id,paint,width=148){
 const canvas=tag('canvas','model');
 canvas.width=width;canvas.height=Math.round(width*.52);
 canvas.setAttribute('aria-hidden','true');drawShowroom(canvas,id,paint);
 return canvas
}
let frame=0;
// The preview stops as soon as a race begins, even though the menu is underneath.
export function turntable(target,car,paint){
 cancelAnimationFrame(frame);
 if(!target)return;
 const canvas=$(target),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let origin=0,last=0;
 function spin(now){
  if(!origin)origin=now;
  if(now-last>=60&&!document.hidden){
   drawShowroom(canvas,car,paint(),(now-origin)*.00053);
   last=now
  }
  frame=requestAnimationFrame(spin)
 }
 drawShowroom(canvas,car,paint());
 if(!reduced)frame=requestAnimationFrame(spin)
}
export function buildGuides(){
 const objects=[
  ['boost','Turbo','+45 de réserve'],['ammo','Munitions','+24 tirs'],
  ['cash','Argent','+50 $ sur le podium'],['repair','Clé','Répare de 2 à 5 points'],
  ['hazard','Champignon','Ralentit et fait glisser'],
  ['bigCash','Gros lot','+150 $ sur le podium'],['bigRepair','Grande clé','Répare 25 points'],
  ['pulse','Onde','+1 charge'],['token','Balise','Contrat du sponsor'],
  ['mines','Mine','Inflige des dégâts'],['slick','Huile','Perte d’adhérence']
 ];
 for(const list of document.querySelectorAll('.guide')){
  for(const [id,title,detail] of objects){
   const row=tag('div',id.startsWith('big')?'rare':''),info=tag('div');info.append(tag('b','',title),tag('small','',detail));
   row.append(itemGraphic(id),info);list.append(row)
  }
 }
}
export function finishBoard(race,before,after,portrait,name,balance,groups={}){
 const ranking=$('round-ranks'),rows=$('result-rows'),net=$('net');
 const isLeague=!!before;
 ranking.replaceChildren();rows.replaceChildren();net.replaceChildren();
 $('report').open=false;ranking.hidden=!isLeague;
 ranking.parentNode.classList.toggle('free',!isLeague);
 const oldPoints=new Map(before?.map(d=>[d.id,d.points]));
 if(isLeague){
  ranking.append(tag('h3','strip','CLASSEMENT · POINTS'));
  for(const d of after){
   const line=tag('div','rankline'+(d.id==='you'?' own':''));
   const gain=d.points-oldPoints.get(d.id);
   line.append(tag('span','',d.rank),tag('b','',d.id==='you'?name:d.name),
               tag('b','',d.points),tag('span',gain?'gain tier-'+groups[d.id]:'',gain?'+'+gain:''));
   ranking.append(line)
  }
 }
 rows.append(tag('h3','strip',race.track.name.toUpperCase()));
 for(const entry of race.results){
  const car=race.cars.find(a=>a.id===entry.id);
  const row=tag('div','finisher striped'+(entry.id===0?' own':''));
  const info=tag('div');
  const id=entry.id===0?'you':entry.leagueId;
  const place=after?.find(d=>d.id===id);
  const time=entry.wrecked?'Hors course':race.endReason==='elimination'&&entry.id===0?'Élimination':entry.time==null?'Non terminé':formatTime(entry.time);
  info.append(tag('b','',entry.name),tag('span','',time),tag('small','',place?'Ligue #'+place.rank:car.spec.name));
  row.append(tag('strong','',entry.rank),portrait({id:id??'r'+(entry.id+8)}),info,model(car.spec.id,car.color));
  rows.append(row)
 }
 net.textContent=balance;
}
export function speedDial(value){
 const canvas=$('dial');
 if(canvas._speed===value)return;
 canvas._speed=value;
 const c=canvas.getContext('2d'),fraction=Math.min(1,value/400);
 c.clearRect(0,0,200,96);c.save();c.translate(100,94);
 for(let i=0;i<40;i++){
  const angle=Math.PI*(1.045+.91*i/40);
  c.beginPath();c.arc(0,0,84,angle,angle+.062);c.lineWidth=17;
  c.strokeStyle=i<=fraction*39?(i>33?'#ff4836':i>25?'#ffca45':'#4af493'):(i>33?'#882829':i>25?'#84612c':'#1b5449');c.stroke();
  if(i%5===0){
   c.save();c.rotate(angle);c.fillStyle='#fff1db';c.fillRect(64,-1,9,3);c.restore()
  }
 }
 c.save();c.rotate(Math.PI*(1.045+.91*fraction));
 c.fillStyle='#ff6d3a';c.beginPath();c.moveTo(0,-5);c.lineTo(92,0);c.lineTo(0,5);c.fill();c.restore();
 c.beginPath();c.arc(0,0,9,0,Math.PI*2);c.fillStyle='#deceb3';c.fill();c.restore()
}

// Every presentation of the field uses this palette in race identity order.
// Exclude colours too close to the selected paint.
export function gridColors(paint){
 const rgb=color=>color.match(/[a-f0-9]{2}/gi).map(n=>parseInt(n,16));
 const own=rgb(paint);
 const palette=['#42c9f6','#ffc039','#86df74','#e676fe','#d7e6ec','#f15850','#d66c19','#7156ed'];
 const available=palette.filter(color=>Math.hypot(...rgb(color).map((v,i)=>v-own[i]))>90);
 return [paint,...available]
}

// Perspective miniature made from the same centreline as the simulation.
export function courseModel(canvas,track,start,next){
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 c.clearRect(0,0,w,h);
 const at=(x,y,z=0)=>[w/2+(x-900)*(.28+.000078*y),46+y*.236-z];
 function poly(points,fill){
  c.beginPath();for(const p of points)c.lineTo(...p);c.closePath();c.fillStyle=fill;c.fill()
 }
 function deck(z,fill){poly([[0,0],[1800,0],[1800,1000],[0,1000]].map(a=>at(...a,z)),fill)}
 deck(-45,'#00080e');deck(-39,'#68615e');deck(-36,'#afa394');deck(-32,'#e7d8b5');
 deck(-28,'#716352');deck(-5,'#c2a575');deck(-3,'#ffeecc');
 const top=c.createLinearGradient(0,30,0,325);top.addColorStop(0,'#887c74');top.addColorStop(1,'#e4d4ac');
 deck(0,top);
 const route=new Path2D();
 track.pts.forEach(([x,y],i)=>route[i?'lineTo':'moveTo'](...at(x,y)));route.closePath();
 function stroke(d,width,fill){
  c.save();c.translate(0,d);c.lineCap='round';c.lineJoin='round';c.lineWidth=width;c.strokeStyle=fill;c.stroke(route);c.restore()
 }
 stroke(3,39,'#554d46');stroke(0,40,'#ece2c5');stroke(-3,39,'#544d4f');stroke(-6,38,'#201b20');
 stroke(-9,36,'#fff1c9');stroke(-9,32,'#403a39');
 c.setLineDash([10,9]);stroke(-9,1.6,'#eece8c');c.setLineDash([]);
 const [x,y]=at(start.x,start.y,9),[xx,yy]=at(next.x,next.y,9);
 c.save();c.translate(x,y);c.rotate(Math.atan2(yy-y,xx-x));
 for(let i=0;i<2;i++)for(let j=-4;j<4;j++){
  c.fillStyle=(i+j)&1?'#0c1016':'#fff7dd';c.fillRect(i*4-4,j*4,4,4)
 }
 poly([[12,-4],[24,-4],[24,-10],[36,0],[24,10],[24,4],[12,4]],'#ffb32a');c.restore();
 c.textAlign='center';c.font='22px Rally,monospace';c.fillStyle='#fff3cf';c.fillText(track.name.toUpperCase(),w/2,306);
 c.fillStyle='#3d322d';c.fillText(track.name.toUpperCase(),w/2,304);
}
