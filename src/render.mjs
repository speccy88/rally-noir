import {nearest,positionAt} from './tracks.mjs';
import {speedKph,CARS} from './sim.mjs';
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
const groundTex={cinder:'canyon',harbor:'concrete',pine:'forest',salt:'sand',night:'concrete',ice:'snow'};
const roadTex={cinder:'sand',harbor:'asphalt',pine:'sand',salt:'sand',night:'asphalt',ice:'snow'};
const tileCache=new WeakMap();
// Mirror every edge into a continuous 2x2 tile. The repeated boundaries have
// the same matching source pixels even when the original art is non-seamless.
function mirroredTile(img){
 let tile=tileCache.get(img);if(tile)return tile;
 tile=document.createElement('canvas');tile.width=img.width*2;tile.height=img.height*2;const t=tile.getContext('2d');
 for(let y=0;y<2;y++)for(let x=0;x<2;x++){t.save();t.translate((x?2:0)*img.width,(y?2:0)*img.height);t.scale(x?-1:1,y?-1:1);t.drawImage(img,0,0);t.restore()}
 tileCache.set(img,tile);return tile;
}
function texture(c,img,scale=.65){if(!img)return null;const pattern=c.createPattern(mirroredTile(img),'repeat');if(pattern?.setTransform&&typeof DOMMatrix!=='undefined')pattern.setTransform(new DOMMatrix().scale(scale));return pattern;}
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296};
const path=(c,track)=>{c.beginPath();track.pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath()};
function rounded(c,x,y,w,h,r){c.beginPath();c.roundRect(x,y,w,h,r);}
function background(track){
 const canvas=document.createElement('canvas');canvas.width=track.worldWidth;canvas.height=track.worldHeight;const c=canvas.getContext('2d'),rnd=rng(track.id.split('').reduce((s,x)=>s+x.charCodeAt(0),11));
 c.fillStyle=track.ground;c.fillRect(0,0,canvas.width,canvas.height);
 const gt=texture(c,art.terrain[groundTex[track.id]],.75);
 if(gt){c.save();c.globalAlpha=.86;c.fillStyle=gt;c.fillRect(0,0,canvas.width,canvas.height);c.restore()}
 if(track.id==='night'){c.fillStyle='rgba(21,23,52,.48)';c.fillRect(0,0,1800,1000)}

 // Deterministic fine-grained terrain and topographic accents, not copied imagery.
 for(let i=0;i<11500;i++){const x=rnd()*1800,y=rnd()*1000,sz=1+rnd()*3;c.fillStyle=rnd()>.5?'rgba(255,255,255,.035)':'rgba(0,0,0,.06)';c.fillRect(x,y,sz,sz)}
 for(let i=0;i<48;i++){const x=rnd()*1800,y=rnd()*1000,r=25+rnd()*80;c.strokeStyle='rgba(255,255,255,.045)';c.lineWidth=1;for(let j=0;j<3;j++){c.beginPath();c.ellipse(x,y,r+j*11,(r+j*11)*.56,rnd()*TAU,0,TAU);c.stroke()}}
 c.lineCap='round';c.lineJoin='round';
 path(c,track);c.strokeStyle='#18201d';c.lineWidth=track.width+35;c.stroke();
 path(c,track);c.strokeStyle=track.id==='cinder'?'#9a6549':track.id==='ice'?'#799ca9':track.edge;c.lineWidth=track.width+23;c.stroke();
 path(c,track);c.strokeStyle=track.edge;c.lineWidth=track.width+10;c.stroke();
 path(c,track);c.strokeStyle=track.road;c.lineWidth=track.width;c.stroke();
 const rt=texture(c,art.terrain[roadTex[track.id]],.56);
 if(rt){c.save();c.globalAlpha=.82;path(c,track);c.strokeStyle=rt;c.lineWidth=track.width;c.stroke();c.restore()}

 path(c,track);c.strokeStyle='rgba(255,255,255,.07)';c.lineWidth=track.width*.67;c.stroke();
 path(c,track);c.strokeStyle='rgba(20,22,19,.12)';c.lineWidth=track.width*.38;c.stroke();
 if(track.surface==='asphalt'){path(c,track);c.strokeStyle='rgba(236,234,210,.30)';c.lineWidth=1.5;c.setLineDash([13,18]);c.stroke();c.setLineDash([])}
 // Curbs, rail, and environmental objects. Avoid the drivable lane.
 for(let s=0;s<track.length;s+=34){for(const side of [-1,1]){const p=positionAt(track,s,side*(track.width/2+7));c.save();c.translate(p.x,p.y);c.rotate(p.angle);c.fillStyle=(Math.floor(s/34)%2?'#d6d3ba':'#ad5954');c.fillRect(-9,-2,18,4);c.restore()}}
 for(let i=0;i<220;i++){const x=20+rnd()*1760,y=20+rnd()*960,q=nearest(track,x,y),r=5+rnd()*13;if(q.distance<track.width*.5+20+r)continue;
 c.fillStyle='rgba(0,0,0,.22)';c.beginPath();c.ellipse(x+6,y+7,r*1.3,r*.55,.3,0,TAU);c.fill();
 if(track.id==='pine'||track.id==='ice'){c.fillStyle=track.id==='ice'?'#8eaead':'#45614a';c.beginPath();c.moveTo(x,y-r*1.4);c.lineTo(x-r,y+r*.5);c.lineTo(x+r,y+r*.5);c.fill();c.fillStyle='rgba(235,247,235,.17)';c.beginPath();c.moveTo(x,y-r*1.4);c.lineTo(x-r*.4,y+r*.25);c.lineTo(x+r*.1,y);c.fill()}
 else if(track.id==='harbor'||track.id==='night'){c.save();c.translate(x,y);c.rotate(rnd()*TAU);c.fillStyle=track.id==='night'?'#3f435b':'#677477';c.fillRect(-r,-r*.44,r*2,r*.88);c.strokeStyle='rgba(255,255,255,.19)';c.strokeRect(-r,-r*.44,r*2,r*.88);c.restore()}
 else {c.fillStyle=track.id==='salt'?'#c6c9af':'#8f7756';c.beginPath();for(let j=0;j<6;j++){const a=j*TAU/6,rr=r*(.65+rnd()*.4);j?c.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr*.72):c.moveTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr*.72)}c.closePath();c.fill()}
 }
 // Large original scenic props sit beyond the entire drivable shoulder and
 // invisible outer collision barrier. This avoids false collision affordances.
 const kinds={cinder:['boulder','boulder','rocks','scrub'],harbor:['cargo','cargo','tires','rocks'],pine:['pine','pine','scrub','rocks'],salt:['rocks','scrub','boulder'],night:['coastal','rocks','scrub','tires'],ice:['snowpine','snowpine','rocks']}[track.id];
 const placed=[];
 for(let attempt=0;attempt<500&&placed.length<115;attempt++){
  const x=rnd()*1800,y=rnd()*1000,kind=kinds[Math.floor(rnd()*kinds.length)],im=art.props[kind];if(!im)continue;
  const size=(kind==='boulder'?76:kind==='cargo'?66:kind.includes('pine')?65:kind==='coastal'?55:34)*(0.65+rnd()*.9),radius=size*.65;
  if(nearest(track,x,y).distance<track.width*.5+92+radius+6||placed.some(p=>Math.hypot(p.x-x,p.y-y)<(radius+p.radius)*.72))continue;
  placed.push({x,y,radius});const iw=size*im.width/im.height,rotation=(rnd()-.5)*.6;
  c.save();c.translate(x,y);c.rotate(rotation);c.fillStyle='rgba(0,0,0,.24)';c.beginPath();c.ellipse(size*.13,size*.25,iw*.48,size*.25,0,0,TAU);c.fill();c.drawImage(im,-iw/2,-size/2,iw,size);c.restore();
 }
 const st=positionAt(track,0);c.save();c.translate(st.x,st.y);c.rotate(st.angle);for(let i=0;i<2;i++)for(let j=0;j<10;j++){c.fillStyle=(i+j)%2?'#202220':'#eae4cc';c.fillRect(-7+i*7,-track.width*.48+j*track.width*.096,7,track.width*.096)}c.restore();
 return canvas;
}
function carDraw(c,car,player){
 c.save();c.translate(car.x,car.y);c.rotate(car.angle);
 const sprite=art.cars[Math.max(0,CARS.findIndex(x=>x.id===car.spec.id))];
 if(sprite){
  c.fillStyle='rgba(8,12,15,.4)';c.beginPath();c.ellipse(3,4,19,9,0,0,TAU);c.fill();
  c.save();c.rotate(Math.PI/2);const height=42,width=height*sprite.width/sprite.height;c.drawImage(sprite,-width/2,-height/2,width,height);c.restore();
  if(player){c.strokeStyle='#fff6cf';c.lineWidth=1.3;rounded(c,-23,-13,46,26,5);c.stroke()}
  c.restore();return;
 }

 c.fillStyle='rgba(0,0,0,.35)';rounded(c,-17,-7,37,19,5);c.fill();
 c.fillStyle='#131916';for(const x of [-10,8])for(const y of [-10,6]){rounded(c,x,y,9,5,2);c.fill()}
 const g=c.createLinearGradient(-14,-9,15,10);g.addColorStop(0,'#252d2c');g.addColorStop(.22,car.color);g.addColorStop(.72,car.color);g.addColorStop(1,'#f2d7a3');
 c.fillStyle=g;rounded(c,-15,-8,32,16,4);c.fill();c.strokeStyle='rgba(255,255,255,.45)';c.lineWidth=.7;c.stroke();
 c.fillStyle='#14272b';rounded(c,-5,-6,9,12,2);c.fill();c.fillStyle='#739690';c.fillRect(2,-5,3,10);
 c.fillStyle='#2e3a36';c.fillRect(-10,-6,3,12);
 c.fillStyle='#fff2bc';c.fillRect(14,-6,2,4);c.fillRect(14,2,2,4);c.fillStyle='#ff635d';c.fillRect(-14,-6,2,4);c.fillRect(-14,2,2,4);
 if(player){c.strokeStyle='#fff2bf';c.lineWidth=1.3;rounded(c,-19,-12,40,24,6);c.stroke()}
 c.restore();
}
export class Renderer{
 constructor(canvas,minimap){this.canvas=canvas;this.map=minimap;this.ctx=canvas.getContext('2d');this.lastTrack=null;this.camera=null;this.trails=[];this.dust=[];this.lastMarks=new Map();this.resize();}
 resize(){const r=this.canvas.getBoundingClientRect(),d=Math.min(window.devicePixelRatio||1,1.8);this.w=Math.max(320,Math.round(r.width*d));this.h=Math.max(200,Math.round(r.height*d));if(this.canvas.width!==this.w||this.canvas.height!==this.h){this.canvas.width=this.w;this.canvas.height=this.h}this.ratio=d}
 draw(race,{overview=false}={}){
  if(this.lastTrack!==race.track){this.lastTrack=race.track;this.terrain=background(race.track);this.camera=null;this.trails=[];this.dust=[];this.lastMarks.clear()}
  const c=this.ctx,w=this.w,h=this.h,p=race.player;
  const z=overview?Math.min(w/1800,h/1000)*.96:Math.min(w/(w<h?485:750),h/(w<h?735:465))*(1.1-Math.min(.18,speedKph(p)/1600));
  const tx=overview?900:p.x+Math.cos(p.angle)*135,ty=overview?500:p.y+Math.sin(p.angle)*135;
  if(!this.camera)this.camera={x:tx,y:ty,z};else{this.camera.x+=(tx-this.camera.x)*.12;this.camera.y+=(ty-this.camera.y)*.12;this.camera.z+=(z-this.camera.z)*.08}
  const k=this.camera.z,halfW=w/(2*k),halfH=h/(2*k);
  // Clamp actual smoothed camera to the world bounds; extreme aspect ratios
  // or overview may still reveal margins, so draw the continuous terrain
  // tile across the entire visible world before the authored background.
  const clampAxis=(value,half,size)=>half*2>=size?size/2:Math.min(size-half,Math.max(half,value));
  this.camera.x=clampAxis(this.camera.x,halfW,race.track.worldWidth);
  this.camera.y=clampAxis(this.camera.y,halfH,race.track.worldHeight);
  c.setTransform(1,0,0,1,0,0);c.fillStyle=race.track.ground;c.fillRect(0,0,w,h);
  c.setTransform(k,0,0,k,w/2-this.camera.x*k,h/2-this.camera.y*k);
  const margin=texture(c,art.terrain[groundTex[race.track.id]],.75);
  if(margin){c.fillStyle=margin;c.fillRect(this.camera.x-halfW-2,this.camera.y-halfH-2,2*halfW+4,2*halfH+4)}
  c.drawImage(this.terrain,0,0);
  for(const car of race.cars){const old=this.lastMarks.get(car.id),speed=Math.hypot(car.vx,car.vy);if(old&&speed>100&&(Math.abs(car.steerVisual)>.63||car.off)&&Math.hypot(old.x-car.x,old.y-car.y)>8){this.trails.push({a:old,b:{x:car.x,y:car.y},t:race.elapsed});if(this.trails.length>900)this.trails.shift();this.lastMarks.set(car.id,{x:car.x,y:car.y})}else if(!old||Math.hypot(old.x-car.x,old.y-car.y)>8)this.lastMarks.set(car.id,{x:car.x,y:car.y})}
  for(const m of this.trails){c.strokeStyle='rgba(28,31,26,'+Math.max(.05,.25-(race.elapsed-m.t)*.012)+')';c.lineWidth=3;c.beginPath();c.moveTo(m.a.x,m.a.y);c.lineTo(m.b.x,m.b.y);c.stroke()}
  // Dust is based on observed motion and surface; bounded, visual-only particles.
  if(race.countdown===0&&!race.ended&&race.frame%2===0&&race.frame!==this.dustFrame){
   this.dustFrame=race.frame;
   for(const car of race.cars){const speed=Math.hypot(car.vx,car.vy);if(speed>45&&(race.track.surface!=='asphalt'||car.off||Math.abs(car.steerVisual)>.7)){
    const f=Math.cos(car.angle),g=Math.sin(car.angle),scatter=(Math.sin(race.frame*.73+car.id)*6);
    this.dust.push({x:car.x-f*18-g*scatter,y:car.y-g*18+f*scatter,t:race.elapsed,r:5+speed*.02});}}
   if(this.dust.length>180)this.dust.splice(0,this.dust.length-180);
  }
  this.dust=this.dust.filter(d=>race.elapsed-d.t<.75);
  for(const d of this.dust){const age=race.elapsed-d.t,r=d.r+age*21;c.fillStyle=race.track.surface==='ice'?'rgba(225,240,244,'+(1-age/.75)*.22+')':'rgba(231,196,145,'+(1-age/.75)*.20+')';c.beginPath();c.arc(d.x,d.y,r,0,TAU);c.fill();}
  if(race.arcade){for(const q of race.pickups){if(!q.active)continue;const palette={boost:'#ffc040',repair:'#55e4a1',pulse:'#54d7ff',hazard:'#b694ed'};c.fillStyle=palette[q.type]+'80';c.strokeStyle=palette[q.type];c.lineWidth=2;c.beginPath();c.arc(q.x,q.y,q.type==='hazard'?16:9,0,TAU);c.fill();c.stroke();c.fillStyle='#101820';c.font='bold 12px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText({boost:'T',repair:'+',pulse:'E',hazard:'!'}[q.type],q.x,q.y)}
   for(const wave of race.pulses){const age=(race.elapsed-wave.t)/.45;c.strokeStyle='rgba(112,221,255,'+(1-age)*.8+')';c.lineWidth=4*(1-age)+1;c.beginPath();c.arc(wave.x,wave.y,12+age*73,0,TAU);c.stroke()}}
  for(const token of race.contractTokens??[]){if(!token.active)continue;c.save();c.translate(token.x,token.y);c.rotate(Math.PI/4);c.fillStyle='#ffd44c';c.strokeStyle='#fff3d7';c.lineWidth=2;c.fillRect(-10,-10,20,20);c.strokeRect(-10,-10,20,20);c.restore();c.fillStyle='#1a2a2d';c.font='bold 12px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('C',token.x,token.y);}
  for(const car of race.cars)carDraw(c,car,car===p);
  c.setTransform(1,0,0,1,0,0);const fade=c.createRadialGradient(w/2,h/2,Math.min(w,h)*.25,w/2,h/2,Math.max(w,h)*.7);fade.addColorStop(0,'rgba(0,0,0,0)');fade.addColorStop(1,'rgba(0,0,0,.30)');c.fillStyle=fade;c.fillRect(0,0,w,h);
  this.drawMap(race);
 }
 drawMap(race){if(!this.map)return;const c=this.map.getContext('2d'),w=this.map.width,h=this.map.height,k=Math.min(w/1800,h/1000)*.95;c.clearRect(0,0,w,h);c.save();c.translate((w-1800*k)/2,(h-1000*k)/2);c.scale(k,k);path(c,race.track);c.strokeStyle='rgba(230,230,220,.65)';c.lineWidth=35;c.stroke();for(const token of race.contractTokens??[]){if(token.active){c.fillStyle='#ffba26';c.fillRect(token.x-20,token.y-20,40,40)}}for(const p of race.cars){c.fillStyle=p===race.player?'#ffd574':'#e3e4dc';c.beginPath();c.arc(p.x,p.y,p===race.player?35:23,0,TAU);c.fill()}c.restore()}
}
