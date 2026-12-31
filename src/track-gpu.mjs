// The road and the vehicles share world coordinates and the same depth buffer.
// The camera is deliberately oblique above the ground plane. At z=0 the
// projection still matches the collision geometry and the baked tyre lanes.
const projection = `
uniform vec4 view; // camera X,Y and signed clip units per world unit
uniform float gray;
vec4 project(vec3 p){
  vec2 offset=p.xy-view.xy-vec2(0.,.52*p.z);
  return vec4(offset*view.zw,.82-.015*p.z,1.-p.z/298.);
}
vec3 tint(vec3 c){
  return mix(c,vec3(dot(c,vec3(.211,.715,.074))),gray);
}
`;

// A single oversize triangle covers the view even near the edge of a track.
const floorVS = `#version 300 es
layout(location=0) in float ordinal;
uniform vec4 view;
uniform vec3 mapping;
out vec2 uv;
void main(){
  vec2 corner=vec2(ordinal==1.?3.:-1.,ordinal==2.?3.:-1.);
  uv=(view.xy+corner/view.zw+mapping.z)*mapping.xy;
  gl_Position=vec4(corner,.82,1.);
}`;
const floorFS = `#version 300 es
precision highp float;
uniform sampler2D terrain;
uniform float gray;
in vec2 uv;
out vec4 result;
void main(){
  vec3 c=texture(terrain,uv).rgb;
  result=vec4(mix(c,vec3(dot(c,vec3(.211,.715,.074))),gray),1.);
}`;

const solidVS = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec4 paint;
flat out vec4 color;
${projection}
void main(){
  gl_Position=project(position);
  color=vec4(tint(paint.rgb),paint.a);
}`;
const solidFS = `#version 300 es
precision mediump float;
flat in highp vec4 color;
out vec4 result;
void main(){result=color;}`;

// Only the raised walkway uses fragment discard. A small dithered window
// follows the player's actual screen position. Empty samples leave the depth
// buffer untouched for cars and road effects drawn later in the frame.
const bridgeFS = `#version 300 es
precision highp float;
flat in vec4 color;
uniform vec3 windowCenter;
out vec4 result;
const int bayer[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);
void main(){
  vec2 d=(gl_FragCoord.xy-windowCenter.xy)*windowCenter.z;
  int i=(int(gl_FragCoord.x)&3)+4*(int(gl_FragCoord.y)&3);
  float holes=13.*(1.-smoothstep(625.,2916.,dot(d,d)));
  if(float(bayer[i])+.5<holes)discard;
  result=color;
}`;

// The strip edges move together so adjacent checks never separate. Flags
// share one instanced draw. No animation data is uploaded between frames.
const flagVS = `#version 300 es
layout(location=0) in float ordinal;
layout(location=1) in vec3 pole;
layout(location=2) in vec3 mark; // initial angle, phase, start-line marker
uniform vec2 motion;
flat out vec4 color;
${projection}
const vec2 corner[6]=vec2[6](vec2(0,0),vec2(1,0),vec2(1,1),
                            vec2(0,0),vec2(1,1),vec2(0,1));
void main(){
  int tile=int(ordinal)/6;
  int col=tile%7, row=tile/7;
  vec2 q=vec2(col,row)+corner[int(ordinal)%6];
  float a=mark.x-.39+.13*sin(mark.y+3.*motion.x);
  float wave=sin(mark.y+5.*motion.x-q.x*.73)*q.x;
  vec2 cloth=vec2(1.85*q.x,2.12*(q.y-3.)+.22*wave);
  vec3 p=pole+vec3(mat2(cos(a),sin(a),-sin(a),cos(a))*cloth,.11*wave);
  vec3 ink=mark.z>.5?vec3(.26,.86,.48):vec3(1.,.73,.14);
  if(motion.y*mark.z>.5)
    ink=((row+col)%2==0)?vec3(1.,.98,.88):vec3(.065,.075,.11);
  color=vec4(tint(ink*(.95+.05*cos(mark.y+5.*motion.x-float(col)*.73))),1.);
  gl_Position=project(p);
}`;

// One 16-byte record per triangle vertex: three floats and four normalized
// bytes. Mesh lighting was computed alongside the baked directional shadows.
function packScene(scene){
 const buckets=new Map(),flags=[],bridges=[],translucent=[];
 let count=0;
 for(const mesh of scene.objects){
  if(mesh.flag){
   const {tip,angle,phase,start}=mesh.flag;
   flags.push(tip.x,tip.y,tip.z,angle,phase,Number(start))
  }
  const key=Math.floor(mesh.x/256)+Math.floor(mesh.y/256)*32;
  let block=buckets.get(key);
  if(mesh.bridge){
   block={faces:[]};bridges.push(block)
  }else if(!block){
   block={faces:[]};buckets.set(key,block)
  }
  for(const face of mesh.faces){
   count+=3*(face.v.length-2);
   (face.color.length===9?translucent:block.faces).push(face)
  }
 }
 const data=new ArrayBuffer(count*16),floats=new Float32Array(data),bytes=new Uint8Array(data);
 let n=0;
 function write(block){
  block.start=n;
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  function vertex(v,r,g,b,a){
   const j=n++*4,k=j*4+12;
   floats[j]=v.x;floats[j+1]=v.y;floats[j+2]=v.z;
   bytes[k]=r;bytes[k+1]=g;bytes[k+2]=b;bytes[k+3]=a;
   // z is nonnegative: perspective can only move an offset farther from
   // the centre. Bounds before division are therefore conservative.
   const y=v.y-.52*v.z;
   left=Math.min(left,v.x);right=Math.max(right,v.x);
   top=Math.min(top,y);bottom=Math.max(bottom,y)
  }
  for(const {v,color} of block.faces){
   const rgb=parseInt(color.slice(1,7),16),alpha=color.length===9?parseInt(color.slice(7),16):255;
   const r=rgb>>16,g=(rgb>>8)&255,b=rgb&255;
   for(let j=1;j<v.length-1;j++){
    vertex(v[0],r,g,b,alpha);vertex(v[j],r,g,b,alpha);vertex(v[j+1],r,g,b,alpha)
   }
  }
  return {start:block.start,count:n-block.start,left,top,right,bottom}
 }
 const blocks=Array.from(buckets.keys()).sort((a,b)=>a-b).map(k=>write(buckets.get(k)));
 return {bytes,blocks,glaze:write({faces:translucent}),spans:bridges.map(write),flags:new Float32Array(flags)}
}

export function createTrackGPU(gl,terrain,scene,track,pad,detail){
 const release=[];
 function own(resource,method){
  if(!resource)throw Error('WebGL2: allocation de la piste impossible');
  release.push(()=>gl[method](resource));
  return resource
 }
 function dispose(){while(release.length)release.pop()()}
 function program(v,f){
  const id=own(gl.createProgram(),'deleteProgram');
  for(const [type,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
   const shader=gl.createShader(type);
   if(!shader)throw Error('WebGL2: création du shader de piste impossible');
   gl.shaderSource(shader,src);gl.compileShader(shader);gl.attachShader(id,shader);gl.deleteShader(shader)
  }
  gl.linkProgram(id);
  if(!gl.getProgramParameter(id,gl.LINK_STATUS)){
   const log=gl.getAttachedShaders(id).map(s=>gl.getShaderInfoLog(s)).join(' ');
   throw Error('WebGL2 ('+track.id+'): '+gl.getProgramInfoLog(id)+' '+log)
  }
  return {id,view:gl.getUniformLocation(id,'view'),gray:gl.getUniformLocation(id,'gray')}
 }
 function vertexArray(){
  const vao=own(gl.createVertexArray(),'deleteVertexArray');
  gl.bindVertexArray(vao);
  return vao
 }
 function upload(data){
  gl.bindBuffer(gl.ARRAY_BUFFER,own(gl.createBuffer(),'deleteBuffer'));
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
 }
 try{
  const {bytes,blocks,glaze,spans,flags}=packScene(scene);
  const road=program(floorVS,floorFS),solid=program(solidVS,solidFS);
  const bridge=spans.length?program(solidVS,bridgeFS):null;
  const cloth=flags.length?program(flagVS,solidFS):null;
  const windowCenter=bridge&&gl.getUniformLocation(bridge.id,'windowCenter');
  const motion=cloth&&gl.getUniformLocation(cloth.id,'motion');

  const meshVAO=vertexArray();upload(bytes);
  gl.enableVertexAttribArray(0);gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,16,0);
  gl.vertexAttribPointer(1,4,gl.UNSIGNED_BYTE,true,16,12);
  // Keep a per-vertex attribute at location zero even for the instanced
  // pennants. The ground triangle reuses its first three vertex numbers.
  const flagCount=flags.length/6,cornerVAO=vertexArray();
  upload(Uint8Array.from({length:7*3*6},(_,i)=>i));
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,1,gl.UNSIGNED_BYTE,false,1,0);
  if(flagCount){
   upload(flags);
   for(let j=1;j<=2;j++){
    gl.enableVertexAttribArray(j);
    gl.vertexAttribPointer(j,3,gl.FLOAT,false,24,(j-1)*12);
    gl.vertexAttribDivisor(j,1)
   }
  }
  gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);

  const tex=own(gl.createTexture(),'deleteTexture');
  const limit=gl.getParameter(gl.MAX_TEXTURE_SIZE);
  if(terrain.width>limit||terrain.height>limit)throw Error('WebGL2: texture du circuit trop grande');
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,terrain);
  gl.useProgram(road.id);
  gl.uniform1i(gl.getUniformLocation(road.id,'terrain'),0);
  gl.uniform3f(gl.getUniformLocation(road.id,'mapping'),detail/terrain.width,detail/terrain.height,pad);
  gl.bindTexture(gl.TEXTURE_2D,null);

  function use(p,c,gray){
   gl.useProgram(p.id);
   gl.uniform4f(p.view,c.x,c.y,2*c.k/c.w,-2*c.k/c.h);
   gl.uniform1f(p.gray,gray)
  }
  function draw(camera,time,gray,player){
   const {x,y,w,h,k}=camera;
   const dx=w/(2*k)+1,dy=h/(2*k)+1;
   const xmin=x-dx,xmax=x+dx,ymin=y-dy,ymax=y+dy;
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
   gl.bindVertexArray(cornerVAO);use(road,camera,gray);gl.drawArrays(gl.TRIANGLES,0,3);
   gl.bindVertexArray(meshVAO);use(solid,camera,gray);
   // Adjacent visible cells share a single draw, with no per-frame staging.
   let start=0,count=0;
   for(let i=0;i<blocks.length;i++){
    const b=blocks[i];
    if(b.right<xmin||b.left>xmax||b.bottom<ymin||b.top>ymax){
     if(count){gl.drawArrays(gl.TRIANGLES,start,count);count=0}
    }else{
     if(!count)start=b.start;
     count+=b.count
    }
   }
   if(count)gl.drawArrays(gl.TRIANGLES,start,count);
   if(glaze.count){
    gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLES,glaze.start,glaze.count);gl.disable(gl.BLEND)
   }
   for(const span of spans){
    if(span.right<xmin||span.left>xmax||span.bottom<ymin||span.top>ymax)continue;
    use(bridge,camera,gray);
    const px=player?player.x-x:1e5,py=player?player.y-y-4:0;
    gl.uniform3f(windowCenter,w*.5+k*px,h*.5-k*py,1/k);
    gl.drawArrays(gl.TRIANGLES,span.start,span.count)
   }
   if(flagCount){
    gl.bindVertexArray(cornerVAO);use(cloth,camera,gray);
    gl.uniform2f(motion,time,player?.finish!=null?1:0);
    gl.drawArraysInstanced(gl.TRIANGLES,0,7*3*6,flagCount)
   }
   gl.bindVertexArray(null)
  }
  return {draw,dispose}
 }catch(error){
  gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);
  dispose();throw error
 }
}
