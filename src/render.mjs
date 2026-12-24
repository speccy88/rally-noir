import {nearest,positionAt} from './tracks.mjs';
import {CARS} from './sim.mjs';
import {scenery} from './scenery.mjs';
const TAU=Math.PI*2;
const art={cars:[],terrain:{},props:{}};
const imageFile=url=>new Promise(resolve=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>resolve(null);im.src=url;});
export async function preloadArt(){
 const cars=Promise.all(Array.from({length:6},(_,i)=>imageFile('./assets/car-'+i+'.webp')));
 const types=['canyon','asphalt','forest','sand','concrete','snow'];
 const terrain=Promise.all(types.map(name=>imageFile('./assets/terrain-'+name+'.webp')));
 const propNames=['boulder','rocks','scrub','pine','cargo','tires','snowpine','coastal'];
 const props=Promise.all(propNames.map(name=>imageFile('./assets/prop-'+name+'.webp')));
 art.cars=await cars;art.terrain=Object.fromEntries(types.map((n,i)=>[n,null]));const imgs=await terrain;types.forEach((n,i)=>art.terrain[n]=imgs[i]);
 const propImages=await props;propNames.forEach((n,i)=>art.props[n]=propImages[i]);
 return art;
}
const groundTex={cinder:'canyon',harbor:'concrete',pine:'forest',salt:'sand',night:'concrete',ring:'concrete',ice:'snow'};
const roadTex={cinder:'sand',harbor:'asphalt',pine:'sand',salt:'sand',night:'asphalt',ring:'asphalt',ice:'snow'};
const tileCache=new WeakMap();
// Mirror every edge into a continuous 2x2 tile. The repeated boundaries have
// the same matching source pixels even when the original art is non-seamless.
function mirroredTile(img){
 let tile=tileCache.get(img);if(tile)return tile;
 tile=document.createElement('canvas');tile.width=img.width*2;tile.height=img.height*2;const t=tile.getContext('2d',{alpha:false});
 for(let y=0;y<2;y++)for(let x=0;x<2;x++){t.save();t.translate((x?2:0)*img.width,(y?2:0)*img.height);t.scale(x?-1:1,y?-1:1);t.drawImage(img,8,8,img.width-16,img.height-16,0,0,img.width,img.height);t.restore()}
 // The source images contain a narrow dark frame. Crop it above, then
 // disturb both mirror axes with a periodic offset to break up straight seams.
 const {width:w,height:h}=tile,src=t.getImageData(0,0,w,h),dst=t.createImageData(w,h);
 const a=new Uint32Array(src.data.buffer),b=new Uint32Array(dst.data.buffer);
 const offset=(u,n)=>Math.round(Math.sin(u*TAU/n*5)*10+Math.cos(u*TAU/n*2)*14);
 const dx=Array.from({length:h},(_,y)=>offset(y,h)),dy=Array.from({length:w},(_,x)=>offset(x,w));
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)b[y*w+x]=a[((y+h+dy[x])%h)*w+(x+w+dx[y])%w];
 t.putImageData(dst,0,0);
 tileCache.set(img,tile);return tile;
}
function texture(c,img,scale=.65){if(!img)return null;const pattern=c.createPattern(mirroredTile(img),'repeat');if(pattern?.setTransform&&typeof DOMMatrix!=='undefined')pattern.setTransform(new DOMMatrix().scale(scale));return pattern;}
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296};
const path=(c,track)=>{c.beginPath();track.pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath()};
function rounded(c,x,y,w,h,r){c.beginPath();c.roundRect(x,y,w,h,r);}

const PAD=260,DETAIL=1.5;
const nightTrack=t=>t.id==='night'||t.id==='ring';
function background(track,count){
 const canvas=document.createElement('canvas');
 canvas.width=(track.worldWidth+PAD*2)*DETAIL;canvas.height=(track.worldHeight+PAD*2)*DETAIL;
 const c=canvas.getContext('2d',{alpha:false}),rnd=rng(track.id.split('').reduce((s,x)=>s+x.charCodeAt(0),11));
 c.scale(DETAIL,DETAIL);c.translate(PAD,PAD);
 function cover(color,alpha=1){c.globalAlpha=alpha;c.fillStyle=color;c.fillRect(-PAD,-PAD,canvas.width,canvas.height);c.globalAlpha=1}
 cover(track.ground);
 const gt=texture(c,art.terrain[groundTex[track.id]],.75);
 if(gt)cover(gt,.84);
 if(nightTrack(track))cover('#101329',.64);
 if(track.id==='harbor')cover('#162829',.32);
 c.lineCap='round';c.lineJoin='round';
 path(c,track);
 function strip(w,color,alpha=1){c.globalAlpha=alpha;c.strokeStyle=color;c.lineWidth=w;c.stroke();c.globalAlpha=1}
 strip(track.width+38,'#171b1d',.70);
 strip(track.width+31,track.edge,.59);
 strip(track.width+26,gt??track.ground,.6);
 strip(track.width+6,'#2b2828',.72);
 strip(track.width+3,track.edge,.9);
 strip(track.width,track.road);
 const rt=texture(c,art.terrain[roadTex[track.id]],.38);
 if(rt)strip(track.width,rt,.71);
 if(nightTrack(track))strip(track.width,'#14192f',.48);
 else if(track.id==='cinder')strip(track.width,'#6d3720',.29);
 else if(track.id==='pine')strip(track.width,'#473830',.30);
 // Wheel paths and aggregate follow the road profile.
 for(const f of [.98,.94,.91,.87,.83,.71,.65,.55,.43,.38,.31,.17])
  strip(track.width*f,f>.82?'#ffeac9':'#231f1b',.031);
 for(let i=0;i<8000;i++){
  const p=positionAt(track,rnd()*track.length,(rnd()-.5)*(track.width+20));
  c.fillStyle=rnd()>.58?'#ffebb02c':'#170e0e21';c.fillRect(p.x,p.y,.6+rnd()*1.9,.5+rnd());
 }
 scenery(c,track,rnd,art);
 const st=positionAt(track,0),a=track.width/18;
 c.save();c.translate(st.x,st.y);c.rotate(st.angle);
 c.fillStyle='#e5e3d1';c.fillRect(-a-1,-9*a,a*2+2,18*a);
 for(let i=0;i<2;i++)for(let j=0;j<18;j++)if((i+j)%2){c.fillStyle='#171c1d';c.fillRect((i-1)*a,(j-9)*a,a+.25,a+.25)}
 c.restore();
 for(let i=0;i<count;i++){
  const g=positionAt(track,-38-Math.floor(i/2)*51,(i%2?1:-1)*track.width*.19);
  c.save();c.translate(g.x,g.y);c.rotate(g.angle);c.lineWidth=2.3;c.strokeStyle='#fff8dbbb';
  c.beginPath();c.moveTo(-14,-16);c.lineTo(22,-16);c.lineTo(22,16);c.lineTo(-14,16);c.stroke();c.restore()
 }
 return canvas
}
function carEquipment(c,car){
 if(!car.armed)return;
 // Stylized arcade accessories, drawn directly over the original vehicle art.
 c.save();c.fillStyle='#151c22';c.strokeStyle='#7d8784';c.lineWidth=.8;
 if(car.spikes>1){rounded(c,14,-12,7,24,2);c.fill();c.stroke();
 for(const y of [-9,-3,3,9]){c.beginPath();c.moveTo(18,y-2.6);c.lineTo(car.spikes>1?30:25,y);c.lineTo(18,y+2.6);c.closePath();c.fillStyle=car.spikes>1?'#f6c068':'#c7d0c6';c.fill();c.strokeStyle='#514f44';c.stroke()}
 }
 for(const y of [-10,7]){c.fillStyle='#202629';rounded(c,2,y,15,3,1);c.fill();c.strokeStyle='#a3a99a';c.stroke();c.fillStyle='#c6bca4';c.fillRect(4,y+1,11,1);c.fillStyle='#090d0e';c.fillRect(15,y+.5,2,3)}
 if(car.shield){c.strokeStyle='#77c9dcaa';c.lineWidth=1.6;rounded(c,-22,-15,49,30,7);c.stroke()}
 if(car.wrecked){c.fillStyle='rgba(8,10,12,.66)';rounded(c,-20,-12,43,24,7);c.fill();c.strokeStyle='#c87643';c.stroke()}
 c.restore();
}
function hazardDraw(c,q,elapsed){
 c.save();c.translate(q.x,q.y);
 if(q.kind==='oil'){
  c.rotate(.57+q.x*.007);
  const outline=()=>{const pts=Array.from({length:14},(_,i)=>{const a=i*TAU/14,rr=q.r*(.82+.13*Math.sin(i*2.9+q.x*.021)+.10*Math.cos(i*1.7+q.y*.013));return [Math.cos(a)*rr*1.13,Math.sin(a)*rr*.69]});const last=pts.at(-1),first=pts[0];c.beginPath();c.moveTo((last[0]+first[0])/2,(last[1]+first[1])/2);for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];c.quadraticCurveTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2)}c.closePath()};
  outline();c.fillStyle='#171a1fc9';c.fill();c.save();c.clip();const shine=c.createLinearGradient(-q.r,-q.r/2,q.r,q.r/2);shine.addColorStop(0,'#1f2431');shine.addColorStop(.23,'#384a595e');shine.addColorStop(.35,'#9585b24f');shine.addColorStop(.48,'#161a20');shine.addColorStop(.70,'#55758767');shine.addColorStop(1,'#14191c');c.fillStyle=shine;c.fillRect(-q.r*1.5,-q.r,q.r*3,q.r*2);c.strokeStyle='#c0d9de69';c.lineWidth=1.3;c.beginPath();c.moveTo(-q.r*.68,-q.r*.19);c.bezierCurveTo(-q.r*.37,-q.r*.42,q.r*.08,-q.r*.32,q.r*.32,-q.r*.21);c.stroke();c.restore();
  for(let i=0;i<3;i++){c.fillStyle='#1b2027b0';c.beginPath();c.ellipse((i-1)*q.r*.8,q.r*.7+i%2*2,2.6+i*.5,1.7,0,0,TAU);c.fill()}
 }else{
  c.fillStyle='#151d23';c.strokeStyle='#ffce62';c.lineWidth=2;c.beginPath();c.arc(0,0,q.r*.66,0,TAU);c.fill();c.stroke();
  c.fillStyle=Math.sin(elapsed*8)>0?'#ff765d':'#eab75a';c.beginPath();c.arc(0,0,3.8,0,TAU);c.fill();for(let j=0;j<4;j++){const a=j*TAU/4;c.fillStyle='#d9cfad';c.fillRect(Math.cos(a)*8-1,Math.sin(a)*8-1,2,2)}
 }c.restore()
}
function combatEffect(c,e,elapsed){
 const age=elapsed-e.t;
 if(e.kind==='shot'){const alpha=Math.max(0,1-age/.15);c.strokeStyle='rgba(255,221,119,'+alpha*.92+')';c.lineWidth=2.2;c.beginPath();c.moveTo(e.x,e.y);c.lineTo(e.ex,e.ey);c.stroke();c.fillStyle='rgba(255,188,64,'+alpha+')';c.beginPath();c.arc(e.x,e.y,5,0,TAU);c.fill();return}
 const duration=e.kind==='wreck'?1.6:.6,alpha=Math.max(0,1-age/duration);
 if(e.kind==='slip'){c.strokeStyle='rgba(192,195,255,'+alpha+')';c.lineWidth=1.5;c.beginPath();c.arc(e.x,e.y,10+age*24,0,TAU);c.stroke();return}
 if(e.kind==='wreck'||e.kind==='burst'){c.fillStyle='rgba(255,150,55,'+alpha*.42+')';c.beginPath();c.arc(e.x,e.y,12+age*32,0,TAU);c.fill();c.strokeStyle='rgba(255,214,125,'+alpha+')';c.lineWidth=3;c.beginPath();c.arc(e.x,e.y,8+age*45,0,TAU);c.stroke()}
 const n=e.kind==='spark'?5:12;for(let i=0;i<n;i++){const a=i*TAU/n+e.x*.039,r=7+age*(18+i%3*12);c.fillStyle='rgba(255,202,111,'+alpha+')';c.fillRect(e.x+Math.cos(a)*r,e.y+Math.sin(a)*r,2.2,2.2)}
}
// Tint the paint only. Keep the original glass, rubber, numbers, dirt and highlights.
const paintCache=new Map();
export function livery(car){
 const source=art.cars[Math.max(0,CARS.findIndex(x=>x.id===car.spec.id))];
 if(!source)return null;
 const key=car.spec.id+car.color+car.id;
 if(paintCache.has(key))return paintCache.get(key);
 const canvas=document.createElement('canvas');canvas.width=source.width;canvas.height=source.height;
 const c=canvas.getContext('2d');c.drawImage(source,0,0);
 const pixels=c.getImageData(0,0,source.width,source.height),p=pixels.data;
 const rgb=car.color.match(/[a-f0-9]{2}/gi).map(n=>parseInt(n,16));
 for(let i=0;i<p.length;i+=4){
  if(p[i+3]<24)continue;
  const hi=Math.max(p[i],p[i+1],p[i+2]),lo=Math.min(p[i],p[i+1],p[i+2]);
  if(hi-lo<16||hi<39)continue;
  const mix=Math.min(1,(hi-lo-16)/38)*Math.min(1,(hi-39)/43);
  for(let j=0;j<3;j++)p[i+j]=p[i+j]*(1-mix)+mix*(lo+(hi-lo)*rgb[j]/240);
 }
 c.putImageData(pixels,0,0);
 if(car.spec.id==='marten'&&car.id>0){
  const w=canvas.width,h=canvas.height;
  c.fillStyle='#19252be8';c.fillRect(w*.32,h*.153,w*.36,h*.145);
  c.font='italic 900 '+Math.round(w*.222)+'px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff3dc';
  c.fillText(String(20+car.id),w/2,h*.229);
 }
 if(paintCache.size>44)paintCache.clear();
 paintCache.set(key,canvas);return canvas
}
function halo(c,x,y,r,color){
 const g=c.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
 c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
}
function carDraw(c,car,player,dark,t){
 const sprite=livery(car),f=Math.cos(car.angle),g=Math.sin(car.angle);
 c.save();c.translate(car.x,car.y);c.rotate(car.angle);
 if(!car.wrecked){
  c.save();c.globalCompositeOperation='lighter';
  if(dark){
   for(const side of [-1,1]){
    const y=side*6;
    const beam=c.createRadialGradient(20,y,0,30,y,95);
    beam.addColorStop(0,'#ffe5ac83');beam.addColorStop(.28,'#ffdc851d');beam.addColorStop(1,'#ffdf9000');
    c.fillStyle=beam;c.beginPath();c.moveTo(17,y-2);c.lineTo(119,y-34);c.lineTo(119,y+34);c.lineTo(17,y+2);c.fill();
   }
  }
  if(car.boosting){
   for(const y of [-6,6]){const len=18+Math.sin(t*65)*4;halo(c,-23,y,len,'#58ccffac');
    c.fillStyle='#ccf7ff';c.beginPath();c.moveTo(-18,y-2);c.lineTo(-18-len,y);c.lineTo(-18,y+2);c.fill()}
  }
  c.restore();
 }
 c.save();c.translate(2*f+3*g,3*f-2*g);c.fillStyle='#0b0b0da8';rounded(c,-20,-10,42,21,7);c.fill();c.restore();
 if(sprite){
  c.save();c.rotate(Math.PI/2);const w=42*sprite.width/sprite.height;
  c.drawImage(sprite,-w/2,-21,w,42);c.restore()
 }else{c.fillStyle=car.color;rounded(c,-19,-10,38,20,5);c.fill();c.fillStyle='#1a292f';c.fillRect(-6,-8,12,16)}
 carEquipment(c,car);
 if(!car.wrecked){
  for(const y of [-6,6]){
   if(dark)halo(c,19,y,10,'#ffe6a8b5');
   c.fillStyle='#fff5d7';c.fillRect(18,y-1.35,1.6,2.7);
   if(car.braking||dark)halo(c,-20,y,car.braking?14:6,car.braking?'#ff2416ea':'#ff382a80');
   c.fillStyle=car.braking?'#ffefe0':'#ec4130';c.fillRect(-19.8,y-1.8,1.5,3.6);
  }
 }
 c.restore();
 if(car.wrecked){
  for(let i=0;i<6;i++){
   const age=(t*1.25+i*.157)%1,r=7+age*10;
   halo(c,car.x+Math.sin(i*12+t*3)*6,car.y-6-age*27,r,age<.35?'#ff9c2ed0':'#191b20ab')
  }
 }
 if(player&&!car.wrecked){
  c.save();c.translate(car.x,car.y-27);c.beginPath();c.moveTo(-5,0);c.lineTo(5,0);c.lineTo(0,6);c.closePath();c.lineWidth=1.4;c.strokeStyle='#201c18';c.stroke();c.fillStyle='#fff0b5';c.fill();c.restore()
 }
}
const pickupColors={boost:'#ffc040',repair:'#76efad',pulse:'#75e9ff',hazard:'#e6a4ff',ammo:'#ff8d61',cash:'#ffe287',token:'#ffce50'};
function pickup(c,p,t){
 const type=p.type??'token',color=pickupColors[type];
 c.save();c.translate(p.x,p.y);halo(c,0,0,18+2*Math.cos(t*4+p.x),color+'68');
 c.lineWidth=1.2;c.fillStyle='#0d1719df';c.strokeStyle=color;rounded(c,-9,-9,18,18,5);c.fill();c.stroke();
 c.fillStyle=color;c.lineCap='round';
 if(type==='repair'){
  c.rotate(.76);c.lineWidth=3.2;c.beginPath();c.moveTo(0,4.7);c.lineTo(0,-1);c.stroke();
  c.beginPath();c.arc(0,-2.6,2.8,-.65,Math.PI+.65);c.lineWidth=2.3;c.stroke()
 }else if(type==='ammo'){
  for(const x of [-4,0,4]){c.fillRect(x-1.3,-3,2.6,8);c.beginPath();c.arc(x,-3,1.3,0,TAU);c.fill()}
 }else if(type==='boost'){
  c.lineWidth=2.1;for(const x of [-5,0]){c.beginPath();c.moveTo(x,-4);c.lineTo(x+4,0);c.lineTo(x,4);c.stroke()}
 }else if(type==='pulse'){
  c.lineWidth=1.6;for(const r of [2,5.5]){c.beginPath();c.arc(0,0,r,0,TAU);c.stroke()}
 }else {c.textAlign='center';c.textBaseline='middle';c.font='bold 14px sans-serif';c.fillText({hazard:'!',cash:'$',token:'◆'}[type],0,.6)}
 c.restore()
}
// Elevated service catwalks briefly occlude the cars. No collision surface at road level.
function catwalk(c,track,car,seen){
 if(track.id!=='harbor'&&track.id!=='night')return;
 const pt=positionAt(track,track.length*(track.id==='harbor'?.617:.78));
 if(!seen(pt,160))return;
 const r=track.width/2+31;
 c.save();c.translate(pt.x,pt.y);c.rotate(pt.angle);
 const f=Math.cos(pt.angle),g=Math.sin(pt.angle);
 const d=Math.abs((car.x-pt.x)*f+(car.y-pt.y)*g);
 c.fillStyle='#020a134e';c.fillRect(-9,-r+9,31,2*r);
 for(const y of [-r,r]){c.fillStyle='#282f32';c.fillRect(-21,y-10,42,20);c.fillStyle='#8d9695';c.fillRect(-20,y-10,38,16)}
 c.globalAlpha=.55+.45*Math.min(1,d/28);
 c.fillStyle='#26343b';c.fillRect(-14,-r,28,r*2);
 for(let y=-r;y<r-5;y+=4){c.fillStyle='#536269';c.fillRect(-11,y,22,2.8)}
 c.strokeStyle='#879b9c';c.lineWidth=1.4;
 for(const side of [-1,1]){
  c.fillStyle='#1a2024';c.fillRect(side*11-2,-r,4,r*2);
  c.fillStyle='#e9ab4e';c.fillRect(side*11-1,-r,1.8,r*2);
  for(let y=-r+4;y<r-2;y+=17){c.fillStyle='#e7ecde';c.fillRect(side*11-2,y,4,1.7)}
  halo(c,side*12,side*(r-26),21,'#ffbb4aba')
 }
 c.restore()
}
export function followCamera(previous,p,dt){
 // Ground velocity avoids a jump on a spin. Damping is independent of render rate.
 const factor=Math.min(.206,48/Math.max(1,Math.hypot(p.vx,p.vy)));
 const blend=1-Math.exp(-dt*7.8);
 const u=previous.u+(p.vx*factor-previous.u)*blend,v=previous.v+(p.vy*factor-previous.v)*blend;
 return {x:p.x+u,y:p.y+v,u,v}
}
export class Renderer{
 constructor(canvas,minimap){
  this.canvas=canvas;this.map=minimap;this.ctx=canvas.getContext('2d',{alpha:false});
  this.camera={u:0,v:0};this.dust=[];this.lastMarks=new Map();this.then=0;this.resize()
 }
 resize(){
  const {width,height}=this.canvas.getBoundingClientRect(),d=Math.min(window.devicePixelRatio||1,2,2300/Math.max(1,width));
  this.w=this.canvas.width=Math.round(width*d);this.h=this.canvas.height=Math.round(height*d);this.launch=null;
 }
 tracks(race){
  const marks=this.ink.getContext('2d');
  for(const car of race.cars){
   const old=this.lastMarks.get(car.id),speed=Math.hypot(car.vx,car.vy);
   if(old&&Math.hypot(old.x-car.x,old.y-car.y)<3)continue;
   if(old&&speed>55&&!car.wrecked&&(car.skidding||car.off||car.slip>0||car.braking)){
    marks.strokeStyle=car.off?'#55381d47':'#120f1263';marks.lineWidth=2.3;marks.beginPath();
    for(const side of [-7,7])for(const a of [old,car]){
     const f=Math.cos(a.angle),g=Math.sin(a.angle);
     marks[a===old?'moveTo':'lineTo'](a.x-f*12-side*g,a.y-g*12+side*f)
    }
    marks.stroke()
   }
   this.lastMarks.set(car.id,{x:car.x,y:car.y,angle:car.angle});
   const smoke=car.damage>60;
   if((smoke||speed>55&&(race.track.surface!=='asphalt'||car.off||car.skidding))&&this.dust.length<135){
    const a=car.angle,r=Math.sin(race.frame*.61+car.id)*6;
    this.dust.push({x:car.x-Math.cos(a)*17+Math.sin(a)*r,y:car.y-Math.sin(a)*17-Math.cos(a)*r,t:race.elapsed,smoke})
   }
  }
 }
 draw(race){
  const c=this.ctx,w=this.w,h=this.h,p=race.player,t=race.elapsed,track=race.track,dark=nightTrack(track)||track.id==='harbor';
  if(!this.terrain){
   this.terrain=background(track,race.cars.length);
   this.ink=document.createElement('canvas');this.ink.width=track.worldWidth;this.ink.height=track.worldHeight;
   this.ink.getContext('2d').lineCap='round';
  }
  const k=Math.min(w/350,h/328);
  this.camera=followCamera(this.camera,p,t-this.then);this.then=t;
  const x=this.camera.x-w/(2*k),y=this.camera.y-h/(2*k);
  const seen=(a,r=50)=>a.x>x-r&&a.x<x+w/k+r&&a.y>y-r&&a.y<y+h/k+r;
  c.setTransform(k,0,0,k,-x*k,-y*k);
  c.fillStyle=track.ground;c.fillRect(x-1,y-1,w/k+2,h/k+2);
  if(x < -PAD||y < -PAD||x+w/k>track.worldWidth+PAD||y+h/k>track.worldHeight+PAD){
   c.fillStyle=texture(c,art.terrain[groundTex[track.id]],.75)??track.ground;c.fillRect(x-1,y-1,w/k+2,h/k+2)
  }
  this.tracks(race);
  c.save();
  // Clip to the camera before sampling, especially on software or mobile GPUs.
  const sx=(x+PAD)*DETAIL,sy=(y+PAD)*DETAIL,sw=DETAIL*w/k,sh=DETAIL*h/k;
  c.drawImage(this.terrain,sx,sy,sw,sh,x,y,w/k,h/k);
  c.drawImage(this.ink,x,y,w/k,h/k,x,y,w/k,h/k);
  if(race.arcade){
   for(const q of race.hazards)if(seen(q))hazardDraw(c,q,t);
   for(const q of race.pickups)if(q.active&&seen(q))pickup(c,q,t);
   for(const wave of race.pulses){const age=(t-wave.t)/.45;c.strokeStyle='rgba(112,221,255,'+(1-age)*.8+')';c.lineWidth=4*(1-age)+1;c.beginPath();c.arc(wave.x,wave.y,12+age*73,0,TAU);c.stroke()}
  }
  for(const token of race.contractTokens)if(token.active&&seen(token))pickup(c,token,t);
  for(const car of race.cars)if(car!==p&&seen(car,120))carDraw(c,car,false,dark,t);
  c.restore();
  // The grid does not move until green. Compute its luminance only once,
  // at screen resolution, excluding the player's paint.
  if(race.countdown>1.2){
   if(!this.launch){
    const grid=document.createElement('canvas');grid.width=Math.min(w,1240);grid.height=Math.round(grid.width*h/w);
    const ctx=grid.getContext('2d',{alpha:false,willReadFrequently:true});
    ctx.drawImage(this.canvas,0,0,grid.width,grid.height);
    const buffer=ctx.getImageData(0,0,grid.width,grid.height),data=buffer.data;
    for(let i=0;i<data.length;i+=4){
     const value=(54*data[i]+183*data[i+1]+19*data[i+2])>>8;
     data[i]=data[i+1]=data[i+2]=value
    }
    ctx.putImageData(buffer,0,0);this.launch=grid
   }
   c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=Math.min(1,(race.countdown-1.2)/1.35);c.drawImage(this.launch,0,0,w,h);c.restore()
  }else this.launch=null;
  carDraw(c,p,true,dark,t);
  this.dust=this.dust.filter(d=>t-d.t<.55);
  for(const d of this.dust){
   if(!seen(d))continue;
   const age=(t-d.t)/.55,r=5+age*15;
   c.globalAlpha=(1-age)*(d.smoke?.37:.16);
   halo(c,d.x,d.y-age*8,r,d.smoke?'#24252aff':track.surface==='ice'?'#f0faffff':'#ebcf9aff')
  }
  c.globalAlpha=1;
  for(const e of race.effects)combatEffect(c,e,t);
  catwalk(c,track,p,seen);
  for(const e of race.events){
   const age=t-e.t;c.save();c.globalAlpha=Math.min(1,(.95-age)*4);c.textAlign='center';
   c.font='bold 11px sans-serif';c.lineWidth=2.6;c.strokeStyle='#101515';c.fillStyle=pickupColors[e.kind];
   c.strokeText(e.label,e.car.x,e.car.y-32-22*age);c.fillText(e.label,e.car.x,e.car.y-32-22*age);c.restore()
  }
  c.setTransform(1,0,0,1,0,0);
  const fade=c.createRadialGradient(w/2,h/2,Math.min(w,h)*.24,w/2,h/2,Math.max(w,h)*.66);
  fade.addColorStop(0,'#080a0e00');fade.addColorStop(1,dark?'#0609128c':'#1110174a');c.fillStyle=fade;c.fillRect(0,0,w,h);
  this.drawMap(race)
 }
 drawMap(race){
  if(!this.map)return;
  const c=this.map.getContext('2d'),w=this.map.width,h=this.map.height,k=Math.min(w/1800,h/1000)*.97;
  c.clearRect(0,0,w,h);c.save();c.translate((w-1800*k)/2,(h-1000*k)/2);c.scale(k,k);
  path(c,race.track);c.strokeStyle='#839799';c.lineWidth=43;c.stroke();
  for(const token of race.contractTokens)if(token.active){c.fillStyle='#ffba26';c.fillRect(token.x-22,token.y-22,44,44)}
  for(const a of [...race.cars].reverse()){
   c.fillStyle=a.wrecked?'#7e8386':a.color;c.strokeStyle=a===race.player?'#fff6db':'#192023';c.lineWidth=17;
   c.beginPath();c.arc(a.x,a.y,a===race.player?60:43,0,TAU);c.fill();c.stroke()
  }
  c.restore()
 }
}
