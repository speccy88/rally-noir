import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {TRACKS,RING} from '../src/tracks.mjs';
import {createRace} from '../src/sim.mjs';
import {createRelief} from '../src/relief.mjs';
import {gridColors} from '../src/console.mjs';

const fields=[...TRACKS,RING];
test('the starting positions, tokens, puddles and pickups are visually distinct',()=>{
 for(const field of fields){
  const r=createRace(field,{arcade:true,contract:{id:'tokens'}});
  const all=[...r.pickups,...r.hazards,...r.contractTokens,...r.cars];
  assert.deepEqual(new Set(r.pickups.map(k=>k.type)),new Set(['cash','bigCash','repair','bigRepair','boost','ammo','pulse','hazard']));
  for(const [i,p] of all.entries())for(const other of all.slice(i+1)){
   assert.ok(Math.hypot(p.x-other.x,p.y-other.y)>40,field.name);
  }
  for(const p of r.pickups)assert.ok(field.length-p.s>=194.99);
 }
});
test('perspective relief on all courses includes elevated geometry anchored to a fixed road plane',()=>{
 for(const track of fields){
  const scene=createRelief(track,[]);
  assert.equal(scene,createRelief(track));
  assert.ok(scene.objects.some(m=>m.wall));
  assert.ok(scene.objects.some(m=>m.flag));
  if(['night','harbor'].includes(track.id))assert.ok(scene.objects.some(m=>m.bridge));
  const points=scene.objects.flatMap(m=>m.points);
  assert.ok(points.some(v=>v.z>15&&v.q<0));
  for(const p of points){
   assert.ok(Number.isFinite(p.u+p.v+p.q));
   if(p.z===0){assert.equal(p.u,p.x);assert.equal(p.v,p.y);assert.equal(p.q,0)}
  }
 }
});
test('each grid keeps the selected paint and supplies five contrasting opponent colours',()=>{
 for(const paint of ['#ee432f','#42c9f6','#ffc039','#86df74','#e676fe','#d7e6ec','#f15850','#000000','#ffffff']){
  const palette=gridColors(paint).slice(0,6);
  assert.equal(palette[0],paint);assert.equal(new Set(palette).size,6);
  assert.deepEqual(gridColors(paint).slice(0,6),palette)
 }
});
test('new presentation files are available on first load and from the offline cache',()=>{
 const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
 const build=readFileSync(new URL('../build.mjs',import.meta.url),'utf8');
 for(const path of ['src/objects.mjs','src/relief.mjs','src/showroom.mjs','src/console.mjs','assets/rally.svg','assets/rally.woff']){
  assert.ok(sw.includes("'./"+path+"'"));assert.ok(build.includes("'"+path+"'"))
 }
});
