import {createRelief,drawRelief} from './relief.mjs';
import {drawPickup,drawHazard} from './objects.mjs';
import {nearest,positionAt} from './tracks.mjs';
import {createChassis,drawCpuCar} from './chassis.mjs';
import {createTrackGPU} from './track-gpu.mjs';
import {createSurfaceFX} from './surface-fx.mjs';
import {scenery} from './scenery.mjs';
const TAU=Math.PI*2;
const art={terrain:{},props:{}};
const imageFile=url=>new Promise(resolve=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>resolve(null);im.src=url;});
export async function preloadArt(){
 const types=['canyon','asphalt','forest','sand','concrete','snow'];
 const terrain=Promise.all(types.map(name=>imageFile('./assets/terrain-'+name+'.webp')));
 const propNames=['boulder','rocks','scrub','pine','cargo','tires','snowpine','coastal'];
 const props=Promise.all(propNames.map(name=>imageFile('./assets/prop-'+name+'.webp')));
 art.terrain=Object.fromEntries(types.map((n,i)=>[n,null]));const imgs=await terrain;types.forEach((n,i)=>art.terrain[n]=imgs[i]);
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
export function background(track,count,software=false){
 const canvas=document.createElement('canvas');
 canvas.width=(track.worldWidth+PAD*2)*DETAIL;canvas.height=(track.worldHeight+PAD*2)*DETAIL;
 const c=canvas.getContext('2d',{alpha:false,willReadFrequently:software}),rnd=rng(track.id.split('').reduce((s,x)=>s+x.charCodeAt(0),11));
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
function combatEffect(c,e,elapsed){
 const age=elapsed-e.t;
 if(e.kind==='shot'){const alpha=Math.max(0,1-age/.15);c.strokeStyle='rgba(255,221,119,'+alpha*.92+')';c.lineWidth=2.2;c.beginPath();c.moveTo(e.x,e.y);c.lineTo(e.ex,e.ey);c.stroke();c.fillStyle='rgba(255,188,64,'+alpha+')';c.beginPath();c.arc(e.x,e.y,5,0,TAU);c.fill();return}
 const duration=e.kind==='wreck'?1.6:.6,alpha=Math.max(0,1-age/duration);
 if(e.kind==='slip'){c.strokeStyle='rgba(192,195,255,'+alpha+')';c.lineWidth=1.5;c.beginPath();c.arc(e.x,e.y,10+age*24,0,TAU);c.stroke();return}
 if(e.kind==='wreck'||e.kind==='burst'){c.fillStyle='rgba(255,150,55,'+alpha*.42+')';c.beginPath();c.arc(e.x,e.y,12+age*32,0,TAU);c.fill();c.strokeStyle='rgba(255,214,125,'+alpha+')';c.lineWidth=3;c.beginPath();c.arc(e.x,e.y,8+age*45,0,TAU);c.stroke()}
 const n=e.kind==='spark'?5:12;for(let i=0;i<n;i++){const a=i*TAU/n+e.x*.039,r=7+age*(18+i%3*12);c.fillStyle='rgba(255,202,111,'+alpha+')';c.fillRect(e.x+Math.cos(a)*r,e.y+Math.sin(a)*r,2.2,2.2)}
}
function halo(c,x,y,r,color){
 const g=c.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
 c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
}
function carDraw(c,car,player,dark,t,camera){
 const f=Math.cos(car.angle),g=Math.sin(car.angle);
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
 if(car.shield){
  c.strokeStyle='#77c9dcaa';c.lineWidth=1.6;c.beginPath();c.ellipse(0,0,28,17,0,0,TAU);c.stroke()
 }
 c.restore();drawCpuCar(c,car,camera,t,dark);
 c.save();c.translate(car.x,car.y);c.rotate(car.angle);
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
  c.save();c.translate(car.x,car.y-21-8*Math.abs(g));c.beginPath();c.moveTo(-5,0);c.lineTo(5,0);c.lineTo(0,6);c.closePath();c.lineWidth=1.4;c.strokeStyle='#201c18';c.stroke();c.fillStyle='#fff0b5';c.fill();c.restore()
 }
}
const pickupColors={boost:'#ffc040',repair:'#76efad',pulse:'#75e9ff',hazard:'#e6a4ff',ammo:'#ff8d61',cash:'#fffdef',bigCash:'#fffdef',bigRepair:'#76efad',token:'#ffce50'};
export function followCamera(previous,p,dt){
 // Ground velocity avoids a jump on a spin. Damping is independent of render rate.
 const factor=Math.min(.206,48/Math.max(1,Math.hypot(p.vx,p.vy)));
 const blend=1-Math.exp(-dt*7.8);
 const u=previous.u+(p.vx*factor-previous.u)*blend,v=previous.v+(p.vy*factor-previous.v)*blend;
 return {x:p.x+u,y:p.y+v,u,v}
}
// Read the large, immutable map once in the software path. Write only the
// visible window to the device, never a full-circuit canvas per frame.
function mapPixels(source){
 const {width,height}=source;
 const pixelData=source.getContext('2d').getImageData(0,0,width,height);
 source.width=source.height=1;
 return {width,height,pix:new Uint32Array(pixelData.data.buffer)}
}
function paintTerrain(c,m,x,y,w,h,k){
 const left=(x+PAD)*DETAIL,top=(y+PAD)*DETAIL,s=DETAIL/k;
 if(!m.window||w!==m.window.width||h!==m.window.height){
  m.window=c.createImageData(w,h);
  m.dest=new Uint32Array(m.window.data.buffer);
  m.cols=new Int32Array(w)
 }
 const {width,height,pix,dest,cols}=m;
 // Reflect the outer margin instead of stretching the last pixel on wide displays.
 const mirror=(v,n)=>{if(v>=0&&v<n)return v;const a=Math.abs(v)%(2*n);return a<n?a:2*n-a-1};
 for(let i=0;i<w;i++)cols[i]=mirror((left+(i+.5)*s)|0,width);
 for(let j=0,q=0;j<h;j++){
  const row=width*mirror((top+(j+.5)*s)|0,height);
  for(let i=0;i<w;i++)dest[q++]=pix[row+cols[i]]
 }
 c.putImageData(m.window,0,0)
}
export class Renderer{
 constructor(canvas,minimap){
  this.canvas=canvas;this.map=minimap;this.camera={u:0,v:0};this.dust=[];this.lastMarks=new Map();
  this.then=0;this.mapTime=-1;this.quality=1;this.cars=[];
  const options={alpha:false,antialias:false,depth:true,stencil:false,preserveDrawingBuffer:false};
  if(typeof WebGL2RenderingContext!=='undefined'){
   try{this.gl=canvas.getContext('webgl2',options)}catch{}
  }
  if(this.gl){
   this.lost=e=>{e.preventDefault();this.invalid=true};
   canvas.addEventListener('webglcontextlost',this.lost)
  }else this.ctx=canvas.getContext('2d',{alpha:false});
  this.resize()
 }
 get backend(){return this.gl?'WebGL 2':'3D logicielle'}
 resize(quality=this.quality){
  const {width,height}=this.canvas.getBoundingClientRect();
  if(width<1||height<1)return;
  this.quality=quality;
  const retro=this.canvas.dataset?.pixels==='on';
  const ratio=Math.min(window.devicePixelRatio||1,2);
  const budget=this.gl?(retro?640000:1650000):(retro?360000:860000);
  const d=Math.min(ratio,Math.sqrt(budget/(width*height)),(retro?1280:2200)/width,(retro?1000:2000)/height);
  const w=Math.round(width*d*quality),h=Math.round(height*d*quality);
  if(w!==this.w||h!==this.h){
   this.w=this.canvas.width=w;this.h=this.canvas.height=h;
   this.launch=null;this.readyGrid=null
  }
  this.showMap=!!this.map&&this.map.offsetWidth!==0;
 }
 init(race){
  const track=race.track,terrain=background(track,race.cars.length,!this.gl);
  this.relief=createRelief(track);
  if(this.gl){
   const gl=this.gl;
   this.trackGPU=createTrackGPU(gl,terrain,this.relief,track,PAD,DETAIL);
   this.fx=createSurfaceFX(gl,this.relief);
   this.models=createChassis(gl);
   gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);
   gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.clearColor(.09,.08,.09,1);
   // The background is resident in GPU memory from here on.
   terrain.width=terrain.height=1
  }else{
   this.terrain=mapPixels(terrain);this.skids=[]
  }
  this.ready=true
 }
 release(){
  if(this.lost)this.canvas.removeEventListener('webglcontextlost',this.lost);
  for(const p of [this.trackGPU,this.fx,this.models])p?.dispose();
  this.trackGPU=this.fx=this.models=null
 }
 dispose(){
  this.release();
  this.terrain=null;
  for(const x of [this.readyGrid,this.launch])if(x)x.width=x.height=1;
  this.ready=false
 }
 recover(){
  // A canvas cannot change context type. Replace just the drawing surface,
  // keeping the running simulation, input bindings and the player's progress.
  const old=this.canvas;
  this.release();this.gl=null;this.ready=false;this.w=0;
  this.canvas=old.cloneNode(false);old.replaceWith(this.canvas);
  this.ctx=this.canvas.getContext('2d',{alpha:false});
  this.resize()
 }
 draw(race){
  if(!this.w)return;
  try{
   if(this.gl&&this.invalid)this.recover();
   if(!this.ready)this.init(race);
   if(!this.gl)return this.software(race);
   const gl=this.gl,p=race.player,t=race.elapsed;
   const dark=nightTrack(race.track)||race.track.id==='harbor';
   const cam=this.camera=followCamera(this.camera,p,t-this.then);
   this.then=t;cam.k=Math.min(this.w/350,this.h/328);cam.w=this.w;cam.h=this.h;
   const hw=.5*this.w/cam.k,hh=.5*this.h/cam.k;
   const seen=(a,r=50)=>Math.abs(a.x-cam.x)<hw+r&&Math.abs(a.y-cam.y)<hh+r;
   const gray=Math.max(0,Math.min(1,(race.countdown-1.2)/1.35));
   const cars=this.cars;cars.length=0;
   for(const car of race.cars)if(seen(car,120))cars.push(car);
   gl.viewport(0,0,this.w,this.h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   this.trackGPU.draw(cam,t,gray,p);
   this.fx.below(race,cars,cam,seen,dark,gray);
   this.models.draw(cars,cam,t,dark,gray);
   this.fx.above(race,cars,cam,seen,dark,gray);
   this.drawMap(race)
  }catch(error){
   if(!this.gl)throw error;
   console.warn('Rendu 3D logiciel activé',error);
   this.recover();this.init(race);this.software(race)
  }
 }
 tracks(race){
  const marks=this.skids;
  for(const car of race.cars){
   const old=this.lastMarks.get(car.id),speed=Math.hypot(car.vx,car.vy);
   if(old&&Math.hypot(old.x-car.x,old.y-car.y)<3)continue;
   if(old&&speed>55&&!car.wrecked&&(car.skidding||car.off||car.slip>0||car.braking)){
    if(marks.length>=240)marks.shift();
    const f=Math.cos(car.angle),g=Math.sin(car.angle),a=Math.cos(old.angle),b=Math.sin(old.angle);
    marks.push({x:car.x-f*12,y:car.y-g*12,f,g,ox:old.x-a*12,oy:old.y-b*12,a,b,off:car.off})
   }
   this.lastMarks.set(car.id,{x:car.x,y:car.y,angle:car.angle});
   const smoke=car.damage>60;
   if((smoke||speed>55&&(race.track.surface!=='asphalt'||car.off||car.skidding))&&this.dust.length<135){
    const a=car.angle,r=Math.sin(race.frame*.61+car.id)*6;
    this.dust.push({x:car.x-Math.cos(a)*17+Math.sin(a)*r,y:car.y-Math.sin(a)*17-Math.cos(a)*r,t:race.elapsed,smoke})
   }
  }
 }
 software(race){
  const c=this.ctx,w=this.w,h=this.h,p=race.player,t=race.elapsed,track=race.track,dark=nightTrack(track)||track.id==='harbor';
  // The cars remain fixed until the green signal. Keep the coloured grid
  // once per start and size, then composite the short monochrome fade.
  if(race.countdown>0&&this.readyGrid){
   c.setTransform(1,0,0,1,0,0);c.drawImage(this.readyGrid,0,0);
   if(race.countdown>1.2&&this.launch){
    c.globalAlpha=Math.min(1,(race.countdown-1.2)/1.35);c.drawImage(this.launch,0,0,w,h);c.globalAlpha=1
   }
   const k=Math.min(w/350,h/328);c.setTransform(k,0,0,k,w/2-p.x*k,h/2-p.y*k);
   carDraw(c,p,true,dark,t,this.camera);c.setTransform(1,0,0,1,0,0);
   this.vignette(dark);return
  }
  if(!race.countdown)this.readyGrid=null;
  const k=Math.min(w/350,h/328);
  this.camera=followCamera(this.camera,p,t-this.then);this.then=t;
  const x=this.camera.x-w/(2*k),y=this.camera.y-h/(2*k);
  const seen=(a,r=50)=>a.x>x-r&&a.x<x+w/k+r&&a.y>y-r&&a.y<y+h/k+r;
  c.setTransform(k,0,0,k,-x*k,-y*k);

  this.tracks(race);
  c.save();
  // Clip to the camera before sampling, especially on software or mobile GPUs.
  paintTerrain(c,this.terrain,x,y,w,h,k);
  c.lineCap='round';c.lineWidth=2.3;
  for(const mark of this.skids){
   if(!seen(mark,25))continue;
   const {x,y,f,g,ox,oy,a,b,off}=mark;
   c.strokeStyle=off?'#55381d47':'#120f1263';c.beginPath();
   c.moveTo(ox+7*b,oy-7*a);c.lineTo(x+7*g,y-7*f);
   c.moveTo(ox-7*b,oy+7*a);c.lineTo(x-7*g,y+7*f);c.stroke()
  }
  if(race.arcade){
   for(const q of race.hazards)if(seen(q))drawHazard(c,q,t);
   for(const q of race.pickups)if(q.active&&seen(q))drawPickup(c,q,t);
   for(const wave of race.pulses){const age=(t-wave.t)/.45;c.strokeStyle='rgba(112,221,255,'+(1-age)*.8+')';c.lineWidth=4*(1-age)+1;c.beginPath();c.arc(wave.x,wave.y,12+age*73,0,TAU);c.stroke()}
  }
  for(const token of race.contractTokens)if(token.active&&seen(token))drawPickup(c,token,t);
  for(const car of race.cars)if(car!==p&&seen(car,120))carDraw(c,car,false,dark,t,this.camera);
  if(race.countdown>0)drawRelief(c,this.relief,this.camera,seen,t,p);
  c.restore();
  if(race.countdown>0){
   this.readyGrid=document.createElement('canvas');this.readyGrid.width=w;this.readyGrid.height=h;
   this.readyGrid.getContext('2d',{alpha:false}).drawImage(this.canvas,0,0)
  }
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
  carDraw(c,p,true,dark,t,this.camera);
  this.dust=this.dust.filter(d=>t-d.t<.55);
  for(const d of this.dust){
   if(!seen(d))continue;
   const age=(t-d.t)/.55,r=5+age*15;
   c.globalAlpha=(1-age)*(d.smoke?.37:.16);
   halo(c,d.x,d.y-age*8,r,d.smoke?'#24252aff':track.surface==='ice'?'#f0faffff':'#ebcf9aff')
  }
  c.globalAlpha=1;
  for(const e of race.effects)combatEffect(c,e,t);
  if(race.countdown<=0)drawRelief(c,this.relief,this.camera,seen,t,p);
  for(const e of race.events){
   const age=t-e.t;c.save();c.globalAlpha=Math.min(1,(.95-age)*4);c.textAlign='center';
   c.font='11px Rally, monospace';c.lineWidth=2.6;c.strokeStyle='#101515';c.fillStyle=pickupColors[e.kind];
   c.strokeText(e.label,e.car.x,e.car.y-39-22*age);c.fillText(e.label,e.car.x,e.car.y-39-22*age);c.restore()
  }
  c.setTransform(1,0,0,1,0,0);
  this.vignette(dark);this.drawMap(race)
 }
 vignette(dark){
  const c=this.ctx,w=this.w,h=this.h;
  const fade=c.createRadialGradient(w/2,h/2,Math.min(w,h)*.24,w/2,h/2,Math.max(w,h)*.66);
  fade.addColorStop(0,'#080a0e00');fade.addColorStop(1,dark?'#0609128c':'#1110174a');c.fillStyle=fade;c.fillRect(0,0,w,h);
 }
 drawMap(race){
  if(!this.showMap||race.elapsed-this.mapTime<.065)return;
  this.mapTime=race.elapsed;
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
