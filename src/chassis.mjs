// One model, five rigid transforms: the sprung body, two rear wheels, then
// two steering wheels. The simulator owns the centre, heading and velocity.
// Nothing in the renderer feeds back into collisions or timing.
import {raceMesh,fillTriangle} from './showroom.mjs';

const states=new WeakMap(),prepared=new Map();
const limit=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const TAU=Math.PI*2,EYE=298,INCLINE=.52;
const windows=new Set([0x132330,0x192735,0x213947,0x41616e,0x66818b,0x233645,0x35495b,0x536476,0x324b5d,0x59738a,0x658494]);
function finish(m){
 if(m===-1)return 1; // paint
 if(m===-2)return 2; // paint below the belt line
 if(windows.has(m))return 3;
 if(m===0xffedbd||m===0xffffed)return 4;
 if(m===0xff4544)return 5;
 if(m===0xd5dada||m===0xe2e6e7||m===0x434153||m===0xfff2ce||m===0x92a0b2)return 6;
 return 0
}
function geometry(id){
 if(prepared.has(id))return prepared.get(id);
 const m=raceMesh(id),joints=new Uint8Array(m.verts.length);
 const xScale=20.24/m.L,yScale=9.72/m.W,zScale=9.86;
 const parts=m.faces.map(f=>{
  joints[f.i]=joints[f.j]=joints[f.k]=f.joint;
  // Pre-correct for the fixed model scale, so multiplying by the part
  // transform gives the inverse transpose normal without a shader inverse.
  const x=f.n[0]/(xScale*xScale),y=f.n[1]/(yScale*yScale),z=f.n[2]/(zScale*zScale);
  const inv=1/(Math.hypot(x,y,z)||1);
  return {...f,n:[x*inv,y*inv,z*inv],type:finish(f.m)}
 });
 const data={...m,joints,parts,xScale,yScale,zScale};
 prepared.set(id,data);return data
}

// The view and fallback share these row-major 3x4 affine transforms.
// Body pitch follows longitudinal load transfer. Roll follows lateral load.
// Tyres are positioned independently, so their contact points stay grounded.
function pose(car,m,t){
 let s=states.get(car);
 if(!s||s.last>t){
  s={last:t,steer:0,roll:0,pitch:0,spin:0,velocity:0,
     rows:new Float32Array(5*12),paint:null,rgb:0};
  states.set(car,s)
 }
 const dt=limit(t-s.last,0,.12);s.last=t;
 const ca=Math.cos(car.angle),sa=Math.sin(car.angle);
 const v=car.wrecked?0:car.vx*ca+car.vy*sa;
 const load=limit(Math.abs(v)/210,0,1);
 const acc=dt?limit((v-s.velocity)/dt,-460,360):0;
 s.velocity=v;
 const steer=car.wrecked?0:car.steerVisual||0;
 s.steer+=(steer*(.48-.23*load)-s.steer)*(1-Math.exp(-18*dt));
 s.spin=(s.spin+v*dt/(m.R*m.zScale))%TAU;
 const bumps=load*(car.off?.042:car.skidding?.012:.003);
 const phase=t*36+car.id*2;
 const lean=load*steer*(car.skidding?.09:.068);
 const pitch=car.braking?-.073:car.boosting?.049:acc*.000123;
 s.roll+=(lean-s.roll)*(1-Math.exp(-10*dt));
 s.pitch+=(pitch-s.pitch)*(1-Math.exp(-11*dt));
 const cp=Math.cos(s.pitch),sp=Math.sin(s.pitch);
 const roll=s.roll+bumps*Math.sin(phase),cr=Math.cos(roll),sr=Math.sin(roll);
 const ux=m.xScale,uy=m.yScale,uz=m.zScale;
 const a=s.rows;
 // Rz(yaw) * Ry(-pitch) * Rx(roll), pivot roughly at axle height.
 a[0]=ux*ca*cp;a[1]=uy*(-ca*sp*sr-sa*cr);a[2]=uz*(-ca*sp*cr+sa*sr);a[3]=-.36*a[2];
 a[4]=ux*sa*cp;a[5]=uy*(-sa*sp*sr+ca*cr);a[6]=uz*(-sa*sp*cr-ca*sr);a[7]=-.36*a[6];
 a[8]=ux*sp;a[9]=uy*cp*sr;a[10]=uz*cp*cr;a[11]=.36*(uz-a[10])+uz*bumps*Math.sin(phase*.67);
 const cw=Math.cos(s.spin),sw=Math.sin(s.spin);
 for(let j=1;j<=4;j++){
  const f=j*12,front=j>=3;
  const x=front?m.A:-m.A,y=(j%2?-1:1)*m.W*.89,z=m.R;
  const c=front?Math.cos(car.angle+s.steer):ca,b=front?Math.sin(car.angle+s.steer):sa;
  a[f]=ux*c*cw;a[f+1]=-uy*b;a[f+2]=uz*c*sw;
  a[f+4]=ux*b*cw;a[f+5]=uy*c;a[f+6]=uz*b*sw;
  a[f+8]=-ux*sw;a[f+9]=0;a[f+10]=uz*cw;
  a[f+3]=ca*x*ux-sa*y*uy-a[f]*x-a[f+1]*y-a[f+2]*z;
  a[f+7]=sa*x*ux+ca*y*uy-a[f+4]*x-a[f+5]*y-a[f+6]*z;
  a[f+11]=uz*z-a[f+8]*x-a[f+10]*z
 }
 if(s.paint!==car.color||!s.paint){
  s.paint=car.color;
  s.rgb=/^#[a-f0-9]{6}$/i.test(car.color)?parseInt(car.color.slice(1),16):m.base
 }
 s.damage=car.wrecked?1:limit((car.damage||0)/100,0,1);
 s.end=car.armed?(car.spikes>1?m.parts.length:m.armEnd):m.hullEnd;
 return s
}

const vs=`#version 300 es
precision highp float;
layout(location=0) in vec4 vertex;
layout(location=1) in vec4 normalType;
layout(location=2) in vec3 tint;
uniform vec4 rows[15];
uniform vec4 view;
uniform vec4 paint;
uniform vec4 origin;
out vec3 normal;
out vec3 world;
out vec3 local;
flat out vec3 pigment;
flat out float kind;
void main(){
 int k=int(vertex.w)*3;
 vec3 model=vertex.xyz;
 // Compress the front sheet metal only. Wheelbases remain unchanged.
 model.x-=max(0.,model.x-1.55)*paint.a*paint.a*.42*float(k==0);
 vec4 q=vec4(model,1.);
 vec3 p=vec3(dot(rows[k],q),dot(rows[k+1],q),dot(rows[k+2],q));
 normal=vec3(dot(rows[k].xyz,normalType.xyz),dot(rows[k+1].xyz,normalType.xyz),dot(rows[k+2].xyz,normalType.xyz))*(.1/127.);
 kind=normalType.w;
 pigment=kind==1.||kind==2.?paint.rgb:tint;
 world=p+vec3(origin.xy,0.);local=vertex.xyz;
 vec2 offset=world.xy-view.xy-vec2(0.,${INCLINE}*p.z);
 gl_Position=vec4(offset*view.zw,.82-.015*p.z,1.-p.z/${EYE}.);
}`;

const fs=`#version 300 es
precision highp float;
in vec3 normal;
in vec3 world;
in vec3 local;
flat in vec3 pigment;
flat in float kind;
uniform vec4 view;
uniform vec4 paint;
uniform vec4 origin;
uniform vec4 state;
out vec4 outputColor;
void main(){
 vec3 eye=normalize(vec3(view.xy-world.xy+vec2(0.,${EYE*INCLINE}),${EYE}.-world.z));
 vec3 n=normal*inversesqrt(max(.0001,dot(normal,normal)));
 if(dot(n,eye)<0.)n=-n;
 float key=max(0.,dot(n,vec3(-.42,-.48,.77)));
 float light=.44+.66*key+.086*n.z;
 float night=state.x;
 vec3 colour=pigment*light*mix(vec3(1.),vec3(.84,.9,.99),night);
 if(kind==2.)colour*=.65;
 float damage=paint.a;
 if(kind!=0.){
  vec3 gloss=reflect(-eye,n);
  float spec=pow(max(0.,dot(gloss,vec3(-.42,-.48,.77))),24.);
  float band=dot(world.xy,vec2(.019,.012))+gloss.x*2.2+gloss.y;
  // A cool reflected sky crosses the glazing as the vehicle turns.
  float strip=pow(.5+.5*sin(band+local.x*.38+local.y*.71),12.);
  if(kind==3.){
   colour=colour*.77+vec3(.30,.44,.53)*(.06+strip*.63+spec*.85);
  }else{
   colour+=vec3(1.,.97,.90)*(spec*.33+strip*.128+.01)*mix(1.,.24,damage);
  }
  if(kind==4.)colour=vec3(1.,.92,.71)+night*.2;
  if(kind==5.)colour=mix(vec3(.76,.045,.02),vec3(1.,.46,.23),state.y);
 }
 if(damage>.2){
  float chip=fract(dot(floor(local.xy*19.),vec2(.501,.639)));
  float loss=damage*damage;
  colour*=1.-.38*loss;
  if(local.x>.58&&chip<loss*.47)colour*=.48;
 }
 if(state.z>.5)colour=colour*.29+vec3(.043,.031,.028);
 colour=mix(colour,vec3(dot(colour,vec3(.2126,.7152,.0722))),state.w);
 outputColor=vec4(colour,1.);
}`;

function compile(gl,type,source){
 const shader=gl.createShader(type);
 if(!shader)throw new Error('Shader de carrosserie indisponible');
 gl.shaderSource(shader,source);gl.compileShader(shader);
 if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){
  const why=gl.getShaderInfoLog(shader);gl.deleteShader(shader);throw new Error('Chassis: '+why);
 }
 return shader
}
function upload(gl,m){
 // 24 bytes per vertex, including a packed signed normal, material and RGB.
 const store=new ArrayBuffer(m.parts.length*3*24);
 const vertices=new Float32Array(store),bytes=new Uint8Array(store),normals=new Int8Array(store);
 let i=0;
 for(const f of m.parts){
  for(const j of [f.i,f.j,f.k]){
   vertices.set(m.verts[j],i/4);vertices[i/4+3]=f.joint;
   for(let axis=0;axis<3;axis++)normals[i+16+axis]=Math.round(f.n[axis]*127);
   bytes[i+19]=f.type;
   bytes[i+20]=f.m>>16;bytes[i+21]=f.m>>8;bytes[i+22]=f.m;
   i+=24
  }
 }
 const vao=gl.createVertexArray(),vbo=gl.createBuffer();
 if(!vao||!vbo){
  if(vao)gl.deleteVertexArray(vao);
  if(vbo)gl.deleteBuffer(vbo);
  throw new Error('Châssis 3D indisponible')
 }
 gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,bytes,gl.STATIC_DRAW);
 for(let slot=0;slot<3;slot++)gl.enableVertexAttribArray(slot);
 gl.vertexAttribPointer(0,4,gl.FLOAT,false,24,0);
 gl.vertexAttribPointer(1,4,gl.BYTE,false,24,16);
 gl.vertexAttribPointer(2,3,gl.UNSIGNED_BYTE,true,24,20);
 gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);
 return {vao,vbo,model:m}
}

// All bodywork, wheels, lamps and optional equipment use one VAO and one
// draw per car. No textures, pixel readbacks or streaming buffers.
export function createChassis(gl){
 const program=gl.createProgram(),resources=new Map();
 if(!program)throw new Error('Programme de carrosserie indisponible');
 try{
  for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
   const shader=compile(gl,type,source);
   gl.attachShader(program,shader);gl.deleteShader(shader)
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
 }catch(error){gl.deleteProgram(program);throw error}
 const loc=name=>gl.getUniformLocation(program,name);
 const view=loc('view'),rows=loc('rows[0]'),origin=loc('origin'),state=loc('state'),paint=loc('paint');
 function draw(cars,camera,time,dark,gray=0){
  gl.useProgram(program);
  gl.uniform4f(view,camera.x,camera.y,2*camera.k/camera.w,-2*camera.k/camera.h);
  for(const car of cars){
   const id=car.spec.id;
   let resource=resources.get(id);
   if(!resource){resource=upload(gl,geometry(id));resources.set(id,resource)}
   const s=pose(car,resource.model,time),rgb=s.rgb;
   gl.uniform4fv(rows,s.rows);
   gl.uniform4f(origin,car.x,car.y,0,0);
   gl.uniform4f(paint,(rgb>>16)/255,((rgb>>8)&255)/255,(rgb&255)/255,s.damage);
   gl.uniform4f(state,dark?1:0,car.braking?1:0,car.wrecked?1:0,car.id===0?0:gray);
   gl.bindVertexArray(resource.vao);
   gl.drawArrays(gl.TRIANGLES,0,s.end*3)
  }
  gl.bindVertexArray(null)
 }
 function dispose(){
  for(const r of resources.values()){
   gl.deleteVertexArray(r.vao);gl.deleteBuffer(r.vbo)
  }
  resources.clear();gl.deleteProgram(program)
 }
 return {draw,dispose}
}

// Canvas fallback still projects the live mesh. A small reusable raster and
// depth buffer cover the car, independent of the backing store of the track.
let raster;
const SIZE=128,SAMPLES=1.5;
function scratch(){
 const canvas=document.createElement('canvas');canvas.width=SIZE;canvas.height=SIZE;
 const ctx=canvas.getContext('2d'),buffer=ctx.createImageData(SIZE,SIZE);
 return {canvas,ctx,buffer,pix:new Uint32Array(buffer.data.buffer),z:new Float32Array(SIZE*SIZE),
         w:SIZE,h:SIZE,projected:[]}
}

function pixel(f,s,xEye,yEye,dark,car){
 const a=s.rows,j=f.joint*12,n=f.n;
 let x=(a[j]*n[0]+a[j+1]*n[1]+a[j+2]*n[2])*.1;
 let y=(a[j+4]*n[0]+a[j+5]*n[1]+a[j+6]*n[2])*.1;
 let z=(a[j+8]*n[0]+a[j+9]*n[1]+a[j+10]*n[2])*.1;
 if(x*xEye+y*yEye+z<0){x=-x;y=-y;z=-z}
 const key=Math.max(0,-.42*x-.48*y+.77*z);
 const light=(.44+.66*key+.086*z)*(f.type===2?.65:1);
 let m=f.m<0?s.rgb:f.m;
 let glint=0;
 if(f.type!==0){
  const spec=Math.max(0,-.25*x+.03*y+.97*z);
  const lobe=spec*spec*spec*spec;
  glint=(lobe*lobe*lobe*lobe*38+9*s.band)*(1-.76*s.damage)
 }
 let lightR=light*(dark?.84:1),lightG=light*(dark?.9:1),lightB=light;
 if(f.type===4||f.type===5){
  m=f.type===5?(car.braking?0xff7744:0xd92013):dark?0xffffef:0xffedd0;
  lightR=lightG=lightB=1;glint=0
 }
 const wear=car.wrecked?.23:1-.38*s.damage*s.damage;
 const r=Math.min(255,(((m>>16)&255)*lightR+glint)*wear)|0;
 const g=Math.min(255,(((m>>8)&255)*lightG+glint)*wear)|0;
 const b=Math.min(255,((m&255)*lightB+glint)*wear)|0;
 return (255<<24)|(b<<16)|(g<<8)|r
}
export function drawCpuCar(c,car,camera,time,dark){
 const r=raster??(raster=scratch());
 const m=geometry(car.spec.id),s=pose(car,m,time),a=s.rows,p=r.projected;
 r.pix.fill(0);r.z.fill(-Infinity);
 const dx=car.x-camera.x,dy=car.y-camera.y;
 const loss=s.damage*s.damage*.42;
 s.band=.5+.5*Math.sin(.019*car.x+.012*car.y);
 for(let i=0;i<m.verts.length;i++){
  const pt=m.verts[i],j=m.joints[i]*12;
  const x=pt[0]-(j===0?Math.max(0,pt[0]-1.55)*loss:0),y=pt[1],z=pt[2];
  const X=a[j]*x+a[j+1]*y+a[j+2]*z+a[j+3];
  const Y=a[j+4]*x+a[j+5]*y+a[j+6]*z+a[j+7];
  const Z=a[j+8]*x+a[j+9]*y+a[j+10]*z+a[j+11];
  const k=SAMPLES/(1-Z/EYE);
  const q=p[i]??(p[i]=[0,0,0]);
  q[0]=SIZE*.5+k*(X+dx*Z/EYE);
  q[1]=SIZE*.5+k*(Y+dy*Z/EYE-INCLINE*Z);
  q[2]=Z*k
 }
 const xEye=-dx/EYE,yEye=INCLINE-dy/EYE;
 for(let i=0;i<s.end;i++){
  const f=m.parts[i];
  fillTriangle(r,p[f.i],p[f.j],p[f.k],pixel(f,s,xEye,yEye,dark,car))
 }
 r.ctx.putImageData(r.buffer,0,0);
 const w=SIZE/SAMPLES;
 c.drawImage(r.canvas,car.x-w/2,car.y-w/2,w,w)
}
