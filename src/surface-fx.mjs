// One atlas and two streamed batches for the whole field. No readbacks or
// texture uploads during a lap. All coordinates below are in track units.
import {trackArt,drawCutout} from './objects.mjs';
const TAU=Math.PI*2,white=0xffffff,capacity=2048;
const vs=`#version 300 es
layout(location=0) in vec3 pos;
layout(location=1) in vec2 uv;
layout(location=2) in vec4 tint;
uniform vec4 view;
out vec2 tex;
out vec4 color;
void main(){
 vec2 off=pos.xy-view.xy-vec2(0.,pos.z*.52);
 gl_Position=vec4(off*view.zw,.82-.015*pos.z,1.-pos.z/298.);
 tex=uv;color=tint;
}`;
const fs=`#version 300 es
precision mediump float;
in vec2 tex;
in vec4 color;
uniform sampler2D atlas;
uniform float gray;
out vec4 pixel;
void main(){
 vec4 p=texture(atlas,tex)*color;
 p.rgb=mix(p.rgb,vec3(dot(p.rgb,vec3(.2126,.7152,.0722))),gray);
 pixel=p;
}`;
function program(gl){
 const p=gl.createProgram();
 for(const [stage,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
  const s=gl.createShader(stage);gl.shaderSource(s,source);gl.compileShader(s);
  gl.attachShader(p,s);gl.deleteShader(s)
 }
 gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 return p
}
function atlas(gl){
 const sheet=document.createElement('canvas');sheet.width=1024;sheet.height=512;
 const c=sheet.getContext('2d'),frames=Object.create(null);
 let u=0,v=0,line=0;
 function add(key,w,h,fn){
  if(u+w+6>1024){u=0;v+=line;line=0}
  if(v+h+6>512)throw Error('Atlas plein');
  c.save();c.translate(u+3,v+3);c.fillStyle=c.strokeStyle='#fff';fn();c.restore();
  frames[key]=[(u+3.5)/1024,(v+3.5)/512,(u+w+2.5)/1024,(v+h+2.5)/512];
  u+=w+6;line=Math.max(line,h+6)
 }
 for(const id of Object.keys(trackArt))add(id,96,64,()=>drawCutout(c,id));
 add('solid',8,8,()=>c.fillRect(0,0,8,8));
 add('shadow',96,64,()=>{
  for(const [x,a] of [[1,.15],[5,.25],[9,.85]]){
   c.globalAlpha=a;c.beginPath();c.roundRect(x,x,96-2*x,64-2*x,18);c.fill()
  }
 });
 add('halo',96,96,()=>{
  const g=c.createRadialGradient(48,48,0,48,48,47);
  for(const [q,s] of [[0,'#fff'],[.28,'#ffffff9a'],[.7,'#ffffff26'],[1,'#ffffff00']])g.addColorStop(q,s);
  c.fillStyle=g;c.fillRect(0,0,96,96)
 });
 add('beam',144,96,()=>{
  const g=c.createLinearGradient(1,0,143,0);
  g.addColorStop(0,'#ffffe1');g.addColorStop(.2,'#fff4c06e');g.addColorStop(.7,'#ffed9915');g.addColorStop(1,'#fff9e300');
  c.fillStyle=g;c.beginPath();c.moveTo(0,44);c.lineTo(143,1);c.lineTo(143,95);c.lineTo(0,52);c.fill()
 });
 add('glint',40,40,()=>{
  c.beginPath();c.moveTo(20,0);c.lineTo(23,17);c.lineTo(40,20);c.lineTo(23,23);
  c.lineTo(20,40);c.lineTo(17,23);c.lineTo(0,20);c.lineTo(17,17);c.fill()
 });
 add('leader',40,30,()=>{
  c.beginPath();c.moveTo(4,4);c.lineTo(36,4);c.lineTo(20,25);c.closePath();
  c.strokeStyle='#21150b';c.lineWidth=4;c.stroke();c.fillStyle='#fff1bf';c.fill()
 });
 for(const [id,w] of [['ring',4],['wave',2]]){
  add(id,128,128,()=>{c.beginPath();c.arc(64,64,60,0,TAU);c.lineWidth=w;c.stroke()})
 }
 for(const letter of new Set('0123456789+- $%TURBOISNDEGLA')){
  add(letter,34,40,()=>{
   c.font='26px Rally, monospace';c.lineWidth=5;c.strokeStyle='#0a0a0d';
   c.textAlign='center';c.lineJoin='round';c.strokeText(letter,17,30);c.fillText(letter,17,30)
  })
 }
 const texture=gl.createTexture();
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sheet);
 gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 return {texture,frames}
}
const gains={boost:0xffc040,repair:0x76efad,pulse:0x75e9ff,hazard:0xe6a4ff,ammo:0xff8d61,cash:0xffffff,bigCash:0xffffff,bigRepair:0x76efad,token:0xffce50};
export function createSurfaceFX(gl,scene){
 const sh=program(gl),{texture,frames}=atlas(gl);
 const view=gl.getUniformLocation(sh,'view'),fade=gl.getUniformLocation(sh,'gray');
 const vao=gl.createVertexArray(),buf=gl.createBuffer(),elements=gl.createBuffer();
 gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);
 const verts=new Float32Array(capacity*4*9),idx=new Uint16Array(capacity*6);
 for(let i=0;i<capacity;i++){const n=i*4;idx.set([n,n+1,n+2,n,n+2,n+3],i*6)}
 gl.bufferData(gl.ARRAY_BUFFER,verts.byteLength,gl.STREAM_DRAW);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);
 for(const [i,n,off] of [[0,3,0],[1,2,12],[2,4,20]]){
  gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,36,off)
 }
 gl.useProgram(sh);gl.uniform1i(gl.getUniformLocation(sh,'atlas'),0);gl.bindVertexArray(null);
 let count=0,red,green,blue,opacity;
 function vertex(x,y,z,u,v){
  verts[count++]=x;verts[count++]=y;verts[count++]=z;verts[count++]=u;verts[count++]=v;
  verts[count++]=red;verts[count++]=green;verts[count++]=blue;verts[count++]=opacity
 }
 function sprite(key,x,y,w,h,angle=0,tint=white,a=1,z=.2){
  if(a<=0||count>=verts.length)return;
  const uv=frames[key];if(!uv)return;
  const co=angle===0?1:Math.cos(angle),si=angle===0?0:Math.sin(angle);
  const xx=co*w*.5,xy=si*w*.5,yx=-si*h*.5,yy=co*h*.5;
  opacity=a;red=((tint>>16)&255)*a/255;green=((tint>>8)&255)*a/255;blue=(tint&255)*a/255;
  vertex(x-xx-yx,y-xy-yy,z,uv[0],uv[1]);vertex(x+xx-yx,y+xy-yy,z,uv[2],uv[1]);
  vertex(x+xx+yx,y+xy+yy,z,uv[2],uv[3]);vertex(x-xx+yx,y-xy+yy,z,uv[0],uv[3])
 }
 function flush(cam,gray){
  if(!count)return;
  gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.useProgram(sh);gl.uniform4f(view,cam.x,cam.y,2*cam.k/cam.w,-2*cam.k/cam.h);
  gl.uniform1f(fade,gray);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  gl.bufferSubData(gl.ARRAY_BUFFER,0,verts,0,count);
  gl.drawElements(gl.TRIANGLES,count/6,gl.UNSIGNED_SHORT,0);count=0;
  gl.bindVertexArray(null);gl.disable(gl.BLEND);gl.depthMask(true)
 }
 function segment(ax,ay,bx,by,size,color,alpha,z){
  const u=bx-ax,v=by-ay;
  sprite('solid',(ax+bx)*.5,(ay+by)*.5,Math.sqrt(u*u+v*v)+1,size,Math.atan2(v,u),color,alpha,z)
 }
 const lights=[];
 for(const m of scene.objects)for(const b of m.lights)lights.push({...b,rgb:parseInt(b.color.slice(1,7),16)});
 // Fixed-capacity buffers keep tyre marks, smoke and dust bounded during long races.
 const trails=Array.from({length:700},()=>({t:-60})),dust=Array.from({length:120},()=>({t:-3}));
 const last=[];let skidIndex=0,dustIndex=0;
 function trail(a,t,sand){
  const old=last[a.id]??(last[a.id]={x:a.x,y:a.y,angle:a.angle});
  if((a.x-old.x)**2+(a.y-old.y)**2<14)return;
  const moving=a.vx*a.vx+a.vy*a.vy>3025,slip=a.skidding||a.slip>0||a.off||a.braking;
  const fx=Math.cos(a.angle),fy=Math.sin(a.angle);
  if(moving&&slip&&!a.wrecked){
   const ox=Math.cos(old.angle),oy=Math.sin(old.angle);
   for(let side=-7;side<9;side+=14){
    const mark=trails[skidIndex++%trails.length];
    mark.x=a.x-12*fx-side*fy;mark.y=a.y-12*fy+side*fx;
    mark.u=old.x-12*ox-side*oy;mark.v=old.y-12*oy+side*ox;mark.t=t;
   }
  }
  if(a.damage>60||moving&&(sand||slip)){
   const p=dust[dustIndex++%dust.length],offset=Math.sin(t*39+a.id)*7;
   p.t=t;p.x=a.x-17*fx+offset*fy;p.y=a.y-17*fy-offset*fx;p.smoke=a.damage>60
  }
  old.x=a.x;old.y=a.y;old.angle=a.angle
 }
 function pickup(p,t){
  const id=p.type||'token',spec=trackArt[id],{x,y}=p;
  const clock=t+(p.id??0)*.23,rock=Math.sin(clock*3.2);
  const z=id==='hazard'?1:3+1.2*Math.sin(clock*4);
  const w=spec.width;
  sprite('halo',x+2,y+(id==='bigCash'||id==='bigRepair'?11:8),spec.radius*2.9,9,0,0x0b0610,.75);
  sprite(id,x,y,id==='cash'||id==='bigCash'?w*(.94+.06*Math.cos(clock*4)):w,w*2/3,
    id==='repair'||id==='bigRepair'||id==='ammo'?rock*.075:0,white,1,z);
  if(id==='bigCash'||id==='bigRepair'){
   const shine=.45+.45*Math.cos(clock*6);
   sprite('glint',x-w*.19,y-5,9,11,0,0xffefc9,shine,z+.1);
   sprite('glint',x+w*.22,y+4,8,9,0,0xffffff,1-shine,z+.1)
  }
  if(spec.x){
   const a=Math.max(0,1-7*Math.abs(clock%1.7-.56));
   if(a>0)sprite('glint',x+(spec.x-48)*w/96,y+(spec.y-32)*w/96,7,9,0,0xffffd9,a,z+.1)
  }
 }
 function below(r,cars,cam,seen,dark,gray){
  const t=r.elapsed;
  for(const a of r.cars)trail(a,t,r.track.surface!=='asphalt');
  for(const m of trails)if(t-m.t<24&&seen(m,24))segment(m.x,m.y,m.u,m.v,2.35,0x150e10,.32*(1-(t-m.t)/24),.08);
  if(r.arcade){
   for(const p of r.hazards)if(p.active&&seen(p)){
    if(p.kind==='oil')sprite('slick',p.x,p.y,p.r*2.7,p.r*1.8,.57+p.x*.007);
    else{
     sprite('halo',p.x+2,p.y+6,27,10,0,0x18111a,.8);
     sprite('mines',p.x,p.y,33,22);
     sprite('halo',p.x,p.y-5,16,12,0,0xff3b12,.6+.4*Math.cos(9*t),.5)
    }
   }
   for(const p of r.pickups)if(p.active&&seen(p))pickup(p,t);
  }
  for(const p of r.contractTokens)if(p.active&&seen(p))pickup(p,t);
  for(const a of cars){
   const fx=Math.cos(a.angle),fy=Math.sin(a.angle);
   sprite('shadow',a.x+3,a.y+4,54,33,a.angle,0x0b070b,dark?.62:.73);
   sprite('shadow',a.x,a.y,48,27,a.angle,0x060309,.95);
   if(a.wrecked)continue;
   if(a.shield)sprite('ring',a.x,a.y,58,36,a.angle,0x86edfa,.84);
   for(let side=-6;side<7;side+=12){
    const x=a.x-side*fy,y=a.y+side*fx;
    if(dark)sprite('beam',x+65*fx,y+65*fy,94,61,a.angle,0xffefbd,.90,.3);
    if(a.boosting){
     const len=19+4*Math.sin(t*58);sprite('halo',x-23*fx,y-23*fy,37,22,a.angle,0x58caff,.77);
     sprite('beam',x-(19+len*.5)*fx,y-(19+len*.5)*fy,len,8,a.angle+Math.PI,0xb1ffff,1,2)
    }
   }
  }
  flush(cam,gray)
 }
 function above(r,cars,cam,seen,dark,gray){
  const t=r.elapsed;
  for(const b of lights)if(seen(b.v,100)&&(!b.flash||Math.sin(t*4.3+b.flash)>=0)){
   sprite('halo',b.v.x,b.v.y,b.size*2,b.size*2,0,b.rgb,.72,b.v.z+1);
   sprite('solid',b.v.x,b.v.y,3,3,0,b.flash?b.rgb:white,1,b.v.z+1.1)
  }
  for(const p of dust){
   const age=t-p.t;if(age>=.55||!seen(p))continue;
   const w=9+age*39;
   sprite('halo',p.x,p.y,w,w,0,p.smoke?0x191821:r.track.surface==='ice'?0xdaeeff:0xebcf9a,(p.smoke?.55:.3)*(1-age/.55),4+age*12)
  }
  for(const a of cars){
   if(a.wrecked){
    for(let i=0;i<6;i++){
     const age=(t*1.25+i*.157)%1,size=12+age*21;
     sprite('halo',a.x+Math.sin(i*12+t*3)*6,a.y,size,size,0,age<.35?0xff8e2e:0x191b20,.78,16+age*36)
    }
    continue
   }
   const fx=Math.cos(a.angle),fy=Math.sin(a.angle);
   for(let s=-6;s<7;s+=12){
    const x=a.x-s*fy,y=a.y+s*fx;
    if(dark)sprite('halo',x+20*fx,y+20*fy,20,20,0,0xffefb4,.72,8);
    if(a.braking||dark){
     const size=a.braking?22:12;
     sprite('halo',x-20*fx,y-20*fy,size,size,0,0xff2210,a.braking?.97:.60,8)
    }
   }
  }
  for(const wave of r.pulses){
   const age=(t-wave.t)/.45,d=24+age*146;
   sprite('wave',wave.x,wave.y,d,d,0,0x67e4ff,.8*(1-age),10)
  }
  for(const e of r.effects)if(seen(e,180)){
   const age=t-e.t,alpha=Math.max(0,1-age/(e.kind==='wreck'?1.6:.6));
   if(e.kind==='shot'){
    segment(e.x,e.y,e.ex,e.ey,1.8,0xffde79,Math.max(0,1-age/.15),10);
    sprite('halo',e.x,e.y,20,20,0,0xffc43d,Math.max(0,1-age/.15),11);continue
   }
   if(e.kind==='slip'){sprite('ring',e.x,e.y,20+age*48,20+age*48,0,0xcccfff,alpha,2);continue}
   if(e.kind==='wreck'||e.kind==='burst'){
    const d=30+age*74;sprite('halo',e.x,e.y,d,d,0,0xff9351,alpha,16);
    sprite('ring',e.x,e.y,d,d,0,0xffda85,alpha,17)
   }
   const n=e.kind==='spark'?5:10;
   for(let j=0;j<n;j++){
    const a=j*TAU/n+e.x*.039,d=7+age*(18+j%3*12);
    sprite('solid',e.x+Math.cos(a)*d,e.y+Math.sin(a)*d,3,1.8,a,0xffcf79,alpha,12)
   }
  }
  flush(cam,gray);
  gl.disable(gl.DEPTH_TEST);
  const p=r.player;
  if(!p.wrecked)sprite('leader',p.x,p.y-19-9*Math.abs(Math.sin(p.angle)),12,9);
  for(const e of r.events)if(seen(e.car,90)){
   const alpha=Math.min(1,(.95-(t-e.t))*4),dy=(t-e.t)*19;
   let x=e.car.x-(e.label.length-1)*3.4;
   for(const letter of e.label){
    sprite(letter==='−'?'-':letter,x,e.car.y-42-dy,14,16,0,gains[e.kind],alpha);x+=6.8
   }
  }
  flush(cam,0);gl.enable(gl.DEPTH_TEST)
 }
 return {below,above,dispose(){
  gl.deleteTexture(texture);gl.deleteVertexArray(vao);gl.deleteBuffer(elements);gl.deleteBuffer(buf);gl.deleteProgram(sh)
 }}
}
