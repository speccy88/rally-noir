import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TRACKS,RING,nearest,positionAt} from '../src/tracks.mjs';

// Reference projection from before the spatial index. Even when two segments
// share an endpoint, the chosen angle and lap progress must match exactly.
function exhaustive(track,x,y){
 let best=null,d2=Infinity;
 for(const g of track.seg){
  const t=Math.max(0,Math.min(1,((x-g.a[0])*g.dx+(y-g.a[1])*g.dy)/(g.len*g.len)));
  const px=g.a[0]+g.dx*t,py=g.a[1]+g.dy*t,dx=x-px,dy=y-py,q=dx*dx+dy*dy;
  if(q<d2){
   d2=q;
   best={x:px,y:py,s:g.start+t*g.len,angle:Math.atan2(g.dy,g.dx),
         distance:Math.sqrt(q),side:(g.dx*dy-g.dy*dx)/g.len};
  }
 }
 return best;
}

test('indexed projections match an exhaustive scan at corners, barriers and off-road',()=>{
 for(const track of [...TRACKS,RING]){
  const check=(x,y)=>assert.deepEqual(nearest(track,x,y),exhaustive(track,x,y));
  assert.equal(nearest(track,...track.pts[0]).s,0);
  for(const g of track.seg){
   check(...g.a);
   for(const offset of [0,-track.width/2,track.width/2+18]){
    const p=positionAt(track,g.start+g.len*.5,offset);
    check(p.x,p.y);
   }
  }
  for(let x=-75;x<=track.worldWidth+75;x+=75){
   for(let y=-75;y<=track.worldHeight+75;y+=75)check(x,y);
  }
 }
});
