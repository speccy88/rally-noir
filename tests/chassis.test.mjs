import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CARS,createRace} from '../src/sim.mjs';
import {TRACKS} from '../src/tracks.mjs';
import {raceMesh} from '../src/showroom.mjs';
import {createChassis,drawCpuCar} from '../src/chassis.mjs';

test('every race model has a body, four articulated wheels and two equipment ranges',()=>{
 const shapes=new Set();
 for(const car of CARS){
  const m=raceMesh(car.id);
  shapes.add(m);
  assert.equal(raceMesh(car.id),m);
  assert.ok(m.hullEnd<m.armEnd&&m.armEnd<m.faces.length);
  const joints=new Map();
  for(const f of m.faces){
   for(const id of [f.i,f.j,f.k]){
    assert.ok(m.verts[id].every(Number.isFinite));
    if(joints.has(id))assert.equal(joints.get(id),f.joint);
    joints.set(id,f.joint)
   }
  }
  assert.deepEqual(new Set(joints.values()),new Set([0,1,2,3,4]));
  assert.ok(m.verts.some(v=>v[2]>=m.T));
 }
 assert.equal(shapes.size,CARS.length);
});

// Capture the draw protocol independently of device and GL driver.
function record(){
 const draws=[],buffers=[],removed=[],data={};
 const gl={
  createProgram:()=>({}),createShader:()=>({}),createVertexArray:()=>({}),createBuffer:()=>({}),
  deleteBuffer(v){removed.push(v)},deleteProgram(){},deleteVertexArray(){},deleteShader(){},
  shaderSource(){},compileShader(){},getShaderParameter:()=>true,attachShader(){},
  linkProgram(){},getProgramParameter:()=>true,getUniformLocation:(_,key)=>key,
  bindVertexArray(){},bindBuffer(){},bufferData(_,bytes){buffers.push(bytes.byteLength)},
  enableVertexAttribArray(){},vertexAttribPointer(){},useProgram(){},
  uniform4f(name,...value){data[name]=value},uniform4fv(name,value){data[name]=Array.from(value)},
  drawArrays(_,first,count){draws.push({...data,first,count})}
 };
 return {gl,draws,buffers,removed}
}
test('a static buffer per model supports paint, steering, braking and equipment in one draw per vehicle',()=>{
 const {gl,draws,buffers,removed}=record(),pass=createChassis(gl);
 const p=createRace(TRACKS[0],{arcade:true}).player;
 const cars=[p,{...p,id:1,color:'#45cbea',armed:false},{...p,id:2,spikes:2}];
 const cam={x:p.x,y:p.y,k:1.6,w:812,h:600},m=raceMesh(p.spec.id);
 const before=structuredClone(cars);
 pass.draw(cars,cam,0,false,1);
 assert.deepEqual(cars,before);
 assert.deepEqual(draws.map(d=>d.count),[m.armEnd*3,m.hullEnd*3,m.faces.length*3]);
 assert.deepEqual(draws.map(d=>d.state[3]),[0,1,1]);
 assert.notDeepEqual(draws[0].paint,draws[1].paint);
 Object.assign(p,{vx:190,vy:55,steerVisual:1,braking:true});
 pass.draw(cars,cam,1/60,false,0);
 assert.equal(draws.length,6);
 const old=draws[0]['rows[0]'],now=draws[3]['rows[0]'];
 assert.equal(now.length,60);assert.ok(now.every(Number.isFinite));
 for(let i=0;i<60;i+=12)assert.notDeepEqual(old.slice(i,i+12),now.slice(i,i+12));
 assert.equal(draws[3].state[1],1);
 assert.equal(buffers.length,1);
 pass.dispose();assert.equal(removed.length,1)
});
test('the Canvas fallback rasterizes actual geometry and responds to both perspective and yaw',()=>{
 const prior=globalThis.document;
 const ctx={
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  putImageData(image){this.frame=Uint32Array.from(new Uint32Array(image.data.buffer))}
 };
 globalThis.document={createElement:()=>({getContext:()=>ctx})};
 try{
  const p=createRace(TRACKS[0]).player;
  const draw=(dx=0)=>{
   drawCpuCar({drawImage(){}},p,{x:p.x+dx,y:p.y},0,false);
   assert.ok(ctx.frame.filter(x=>x!==0).length>600);
   assert.ok(new Set(ctx.frame).size>10);
   return ctx.frame
  };
  const first=draw();
  assert.notDeepEqual(first,draw(150));
  p.angle+=Math.PI*.5;
  assert.notDeepEqual(first,draw());
 }finally{
  if(prior===undefined)delete globalThis.document;else globalThis.document=prior
 }
});
