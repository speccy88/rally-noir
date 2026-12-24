import test from 'node:test';
import assert from 'node:assert/strict';
import {Cadence} from '../src/cadence.mjs';
test('measures 20s at 60 Hz excluding time paused and first frame',()=>{
 const c=new Cadence(true);
 for(let i=0;i<=600;i++)c.sample(i*1000/60);
 c.resetClock();
 for(let i=0;i<=600;i++)c.sample(200000+i*1000/60);
 const result=c.result();assert.equal(c.elapsed,20000);assert.equal(result.mean,60);
 assert.equal(result.slow,0);assert(Math.abs(result.p95-1000/60)<1e-6);
 assert.equal(c.quality,1);assert.equal(c.frames,1200);
});
test('sustained low fps adapts resolution while isolated slow frames do not',()=>{
 const c=new Cadence(true);
 for(let i=0;i<=30;i++)c.sample(i*1000/30);
 assert.equal(c.quality,1);
 for(let i=31;i<=270;i++)c.sample(i*1000/30);
 assert.equal(c.result().slow,270);assert.equal(c.quality,.7);
 for(let i=1;i<=735;i++)c.sample(9000+i*1000/60);
 assert.equal(c.quality,.8);assert.equal(new Cadence().samples,null)
});
