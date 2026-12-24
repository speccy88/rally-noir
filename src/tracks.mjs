// Original authored circuits; all coordinates and environments are new.
const defs=[
 {id:'cinder',name:'Cinder Valley',region:'High desert · dawn',surface:'sand',color:'#b88b53',ground:'#514338',road:'#a58a66',edge:'#dbb478',laps:4,width:135,purse:1450,unlock:0,points:[[500,200],[870,130],[1350,260],[1580,490],[1300,720],[920,810],[570,690],[310,480]]},
 {id:'harbor',name:'Glass Harbor',region:'Industrial coast · dusk',surface:'asphalt',color:'#68868b',ground:'#293d44',road:'#657477',edge:'#b7cad1',laps:4,width:120,purse:1800,unlock:1,points:[[250,320],[650,190],[1120,160],[1540,360],[1510,720],[1180,790],[1000,480],[700,600],[470,820],[220,660]]},
 {id:'pine',name:'Black Pine Pass',region:'Forest ridge · mist',surface:'gravel',color:'#68896a',ground:'#293a2e',road:'#807b68',edge:'#c8be90',laps:5,width:114,purse:2200,unlock:2,points:[[260,290],[560,110],[1040,140],[1390,350],[1070,470],[1580,690],[1200,850],[730,830],[470,630],[160,530]]},
 {id:'salt',name:'Saltline 9',region:'Salt flats · noon',surface:'salt',color:'#d2d0a8',ground:'#737666',road:'#b0b4a0',edge:'#eddfbe',laps:5,width:159,purse:2650,unlock:3,points:[[330,250],[850,110],[1550,240],[1620,610],[1330,840],[600,850],[260,600]]},
 {id:'night',name:'Neon Divide',region:'Coastal cliffs · midnight',surface:'asphalt',color:'#7066a2',ground:'#29283e',road:'#5e6178',edge:'#c0a5ff',laps:6,width:109,purse:3000,unlock:4,points:[[180,280],[480,180],[900,310],[1260,120],[1600,330],[1510,600],[1250,790],[1000,530],[710,800],[350,740],[220,530]]},
 {id:'ice',name:'Whiteout Basin',region:'Frozen plateau · snow',surface:'ice',color:'#b1d4dc',ground:'#536d7a',road:'#b0c6cf',edge:'#e0f1ff',laps:6,width:135,purse:3750,unlock:5,points:[[300,250],[700,130],[1240,150],[1540,350],[1400,610],[1100,850],[700,690],[470,840],[170,600]]}
];
const mix=(a,b,t)=>a+(b-a)*t;
function sampleSpline(p0,p1,p2,p3,t){return [0,1].map(i=>.5*((2*p1[i])+(-p0[i]+p2[i])*t+(2*p0[i]-5*p1[i]+4*p2[i]-p3[i])*t*t+(-p0[i]+3*p1[i]-3*p2[i]+p3[i])*t*t*t));}
export function buildTrack(def){
 const pts=[],n=def.points.length;
 for(let i=0;i<n;i++)for(let j=0;j<18;j++)pts.push(sampleSpline(def.points[(i+n-1)%n],def.points[i],def.points[(i+1)%n],def.points[(i+2)%n],j/18));
 const seg=[],cum=[0];let length=0;
 for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);seg.push({a,b,dx,dy,len,start:length});length+=len;cum.push(length)}
 // One bounding box per half spline span. Keep segments in race order so
 // ties still choose the first segment at corners and at the finish line.
 const blocks=[],blockSize=9;
 for(let start=0;start<seg.length;start+=blockSize){
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  const end=Math.min(start+blockSize,seg.length);
  for(let i=start;i<end;i++){
   const {a,dx,dy}=seg[i];
   minX=Math.min(minX,a[0],a[0]+dx);maxX=Math.max(maxX,a[0],a[0]+dx);
   minY=Math.min(minY,a[1],a[1]+dy);maxY=Math.max(maxY,a[1],a[1]+dy);
  }
  blocks.push({start,end,minX,minY,maxX,maxY});
 }
 return {...def,pts,seg,blocks,cum,length,worldWidth:1800,worldHeight:1000};
}
export const TRACKS=defs.map(buildTrack);
// The floodlit final uses a long starting straight and an off-centre return
// bend. It is available through the championship, outside the regular grid.
export const RING=buildTrack({
 id:'ring',name:'Anneau du Fjord',region:'Docks du fjord · nuit',surface:'asphalt',
 color:'#96b8e2',ground:'#232439',road:'#595d70',edge:'#d0c5ff',
 laps:9,width:142,purse:12000,unlock:6,
 points:[[850,194],[1200,194],[1440,242],[1542,430],[1475,640],[1290,740],
         [1040,702],[805,748],[530,803],[320,728],[247,510],[343,287],[548,202]]
});
export function positionAt(track,s,lateral=0){
 s=((s%track.length)+track.length)%track.length;let lo=0,hi=track.seg.length-1;
 while(lo<hi){const m=(lo+hi+1)>>1;if(track.seg[m].start<=s)lo=m;else hi=m-1}
 const g=track.seg[lo],t=(s-g.start)/g.len,angle=Math.atan2(g.dy,g.dx);
 return {x:mix(g.a[0],g.b[0],t)-Math.sin(angle)*lateral,y:mix(g.a[1],g.b[1],t)+Math.cos(angle)*lateral,angle,s};
}
export function nearest(track,x,y){
 let best=null,d2=Infinity,u=0,px=0,py=0;
 for(const block of track.blocks){
  const bx=Math.max(0,block.minX-x,x-block.maxX),by=Math.max(0,block.minY-y,y-block.maxY);
  // Distance to the box is a lower bound for every segment it encloses.
  if(bx*bx+by*by>=d2)continue;
  for(let i=block.start;i<block.end;i++){
   const g=track.seg[i],ax=g.a[0],ay=g.a[1];
   const t=Math.max(0,Math.min(1,((x-ax)*g.dx+(y-ay)*g.dy)/(g.len*g.len)));
   const tx=ax+g.dx*t,ty=ay+g.dy*t,dx=x-tx,dy=y-ty,q=dx*dx+dy*dy;
   if(q<d2){d2=q;best=g;u=t;px=tx;py=ty}
  }
 }
 if(!best)return null;
 return {x:px,y:py,s:best.start+u*best.len,angle:Math.atan2(best.dy,best.dx),
         distance:Math.sqrt(d2),side:(best.dx*(y-py)-best.dy*(x-px))/best.len};
}
