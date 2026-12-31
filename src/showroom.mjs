// Shared models for the menu and circuit. Coordinates are metres, +X points forward and +Z is up.
// Keep the mesh in model space so the same car can be shown at any yaw,
// size and paint colour. No texture downloads, WebGL or DOM are needed.
const styles={
 // paint, half-length, half-width, waist, axle, tyre radius, roof height,
 // windscreen base, windscreen top, rear roof edge, backlight base
 marten: [0xd33c28,2.12,.91,.86,1.31,.350,1.34, .70, .18,-.62,-1.38],
 viper:  [0xee7928,2.23,.95,.82,1.40,.361,1.24, .56,-.08,-.68,-1.61],
 falcon: [0x138c9c,1.99,.93,.89,1.24,.361,1.46, .84, .31,-.82,-1.53],
 phantom:[0xf5b51e,2.23,.98,.80,1.37,.345,1.21, .85, .02,-.65,-1.47],
 lynx:   [0x215fc4,2.10,.96,.88,1.32,.367,1.41, .79, .24,-.67,-1.26],
 spectre:[0xa332ce,2.21,1.01,.79,1.37,.341,1.16,1.01, .08,-.65,-1.53]
};
const meshCache=new Map(),frames=new WeakMap(),sides=[-1,1],TAU=Math.PI*2;
const ink=0x090f17,rubber=0x202331,chrome=0xd5dada,rim=0x92a0b2,ivory=0xfff2ce;
const paint=-1,shade=-2,glass=0x132330;
const lerp=(a,b,t)=>a+(b-a)*t;
const mix=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
const cross=(a,b,c)=>{
 const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],l=c[0]-a[0],m=c[1]-a[1],n=c[2]-a[2];
 const u=y*n-z*m,v=z*l-x*n,w=x*m-y*l,d=Math.hypot(u,v,w)||1;
 return [u/d,v/d,w/d];
};
function mesh(id,circuit=false){
 const key=circuit?'race:'+id:id;
 if(meshCache.has(key))return meshCache.get(key);
 // For the race camera, the small wheels and fenders only span 8–20
 // physical pixels each. Use fewer circumferential segments at that scale.
 const wheelSteps=circuit?5:10;
 let joint=0;
 const [base,L,W,H,A,R,T,F,U,V,B]=styles[id];
 const gt=id==='marten',rs=id==='viper',xr=id==='falcon',lx=id==='lynx',sp=id==='spectre',rally=xr||lx;
 const body=sp?0x434153:lx?0xe2e6e7:paint;
 const trim=sp||lx?paint:xr||rs||gt?ivory:0x25232b;
 const faces=[],verts=[],indices=new Map();
 function idx(v){
  if(!indices.has(v)){indices.set(v,verts.length);verts.push(v)}
  return indices.get(v)
 }
 function poly(m,...points){
  const a=points[0],i=idx(a);
  for(let k=1;k<points.length-1;k++){
   const b=points[k],c=points[k+1],n=cross(a,b,c);
   faces.push({i,j:idx(b),k:idx(c),n,m,joint});
  }
 }
 function box(m,x,y,z,w,d,h){
  const flat=t=>[[x-w/2,y-d/2,t],[x+w/2,y-d/2,t],[x+w/2,y+d/2,t],[x-w/2,y+d/2,t]];
  const u=flat(z+h/2),v=flat(z-h/2);
  poly(m,...u);poly(m,...v);
  for(let i=0;i<4;i++){const j=(i+1)%4;poly(m,u[i],u[j],v[j],v[i])}
 }
 function disc(m,x,y,z,r,side=false,N=14,rz=r){
  if(circuit)N=Math.min(N,8);
  const around=[];
  for(let i=0;i<N;i++){
   const a=TAU*i/N,q=r*Math.cos(a),h=z+rz*Math.sin(a);
   around.push(side?[x+q,y,h]:[x,y+q,h]);
  }
  poly(m,...around)
 }
 function panel(m,a,b,c,d,lo,hi){
  poly(m,mix(a,d,lo),mix(b,c,lo),mix(b,c,hi),mix(a,d,hi))
 }
 // Curved fenders are cut out above the actual rotating wheel positions.
 const arch=R+.061;
 const round=x=>Math.max(0,(Math.abs(x)-L+.42)/.42)**2;
 const width=x=>W*(.956+.058*Math.exp(-(((Math.abs(x)-A)/.48)**2))-(gt||rs?.187:.123)*round(x));
 const height=x=>H+.027*Math.cos((x-.4)*2)-Math.max(0,x-F)*(.054+(sp?.044:0))-.074*round(x);
 const lower=x=>Math.abs(Math.abs(x)-A)<arch?R+Math.sqrt(Math.max(0,arch*arch-(Math.abs(x)-A)**2)):.175;
 const xs=circuit?[-L,-L+.19,B,V,U,F,L-.22,L]:[-L,-L+.105,-L+.23,B,V,-.4,0,U,F,L-.32,L-.16,L-.06,L];
 for(const s of sides){
  xs.push(A*s-arch-.024,A*s+arch+.024);
  for(let i=0;i<=wheelSteps;i++)xs.push(A*s+arch*Math.cos(Math.PI*i/wheelSteps));
 }
 xs.sort((a,b)=>a-b);
 const stripSet=gt?[[-.39,-.11],[.11,.39]]:lx?[[-.26,-.015],[.015,.26]]:rs?[[-.91,-.59],[.59,.91]]:[];
 const xsect=x=>{
  const w=width(x),z=height(x),l=lower(x),edge=Math.max(z-.105,l+.024);
  const v=(s,d,h)=>[x,s*w*d,h];
  const side=s=>[v(s,.735,z),v(s,.899,Math.max(z-.042,edge+.01)),v(s,1,edge),
   v(s,1.005,lerp(edge,l,.23)),v(s,.96,lerp(edge,l,.77)),v(s,.945,l)];
  return [side(-1),side(1)]
 };
 const sections=xs.map(xsect);
 for(let i=1;i<sections.length;i++){
  const [a,b]=sections[i-1],[c,d]=sections[i];
  poly(body,a[0],b[0],d[0],c[0]);
  for(const [lo,hi] of stripSet){
   const stripe=(p,q,t)=>{const v=mix(p,q,.5+.5*t);v[2]+=.006;return v};
   poly(trim,stripe(a[0],b[0],lo),stripe(a[0],b[0],hi),stripe(c[0],d[0],hi),stripe(c[0],d[0],lo))
  }
  for(const [p,q] of [[a,c],[b,d]]){
   const wheel=p[5][2]>.2&&q[5][2]>.2;
   if(circuit){
    poly(body,p[0],p[1],q[1],q[0]);
    poly(body,p[1],p[2],q[2],q[1]);
    poly(wheel?body:shade,p[2],p[5],q[5],q[2]);
    continue
   }
   const mats=[body,body,body,body,wheel?ink:shade];
   for(let j=0;j<5;j++)poly(mats[j],p[j],p[j+1],q[j+1],q[j]);
   if(wheel)poly(ink,p[5],q[5],[q[5][0],q[5][1]*.71,q[5][2]],[p[5][0],p[5][1]*.71,p[5][2]]);
  }
 }
 for(const [a,b] of [sections[0],sections.at(-1)])
  for(let j=0;j<5;j++)poly(body,a[j],b[j],b[j+1],a[j+1]);
 box(ink,0,0,.35,L*1.87,W*1.31,.34);
 // Roof, pillars and tinted glazing. Screen highlights follow the glass.
 const rear=height(B),front=height(F);
 const waist=W*.809,roof=W*(sp?.525:rally?.658:.611);
 const roofFront=T-.018,roofBack=T-.04;
 function screen(x,u,h,v,isFront){
  const pts=[[x,-waist,h-.031],[x,waist,h-.031],[u,roof,v],[u,-roof,v]];
  poly(body,...pts);
  const corner=(t,k)=>{
   const p=mix(mix(pts[0],pts[3],t),mix(pts[1],pts[2],t),k);
   p[0]+=isFront?.012:-.012;p[2]+=.009;return p
  };
  const view=[corner(.044,.056),corner(.044,.944),corner(.947,.932),corner(.947,.068)];
  const colors=isFront?[ink,0x192735,0x213947,0x41616e,0x66818b,glass]:[ink,glass,0x233645,0x35495b,0x536476,ink];
  const cuts=[0,.06,.35,.66,.81,.92,1];
  colors.forEach((m,i)=>panel(m,...view,cuts[i],cuts[i+1]));
  if(isFront){
   const stroke=(a,b)=>{const p=corner(a,b);p[0]+=.008;p[2]+=.007;return p};
   for(const [a,b] of [[.21,.32],[.36,.39]])poly(0x658494,stroke(.44,a),stroke(.44,b),stroke(.84,b+.21),stroke(.84,a+.19));
   for(const y of [-.34,.34])box(ink,x-.049,y*W,h+.015,.025,W*.55,.021)
  }
 }
 screen(F,U,front,roofFront,true);screen(B,V,rear,roofBack,false);
 const top=(x,s,h)=>[x,roof*s,h];
 const roofSections=[[V,roofBack],[V+.13,T-.007],[U-.11,T],[U,roofFront]];
 for(let i=1;i<roofSections.length;i++){
  const [x,h]=roofSections[i-1],[y,j]=roofSections[i];
  poly(body,top(x,-1,h),top(x,1,h),top(y,1,j),top(y,-1,j));
  for(const [l,r] of stripSet)poly(trim,top(x,l,h+.005),top(x,r,h+.005),top(y,r,j+.005),top(y,l,j+.005));
 }
 for(const s of sides){
  const belt=(x,h)=>[x,s*waist,h-.03];
  const corners=[belt(B,rear),belt(F,front),top(U,s,roofFront),top(V,s,roofBack)];
  poly(body,...corners);
  const win=(t,k)=>{
   const p=mix(mix(corners[0],corners[3],t),mix(corners[1],corners[2],t),k);
   p[1]+=s*.018;return p
  };
  for(const [l,r] of [[.075,.326],[.36,.938]]){
   const [a,b,c,d]=[win(.1,l),win(.1,r),win(.92,r),win(.92,l)];
   panel(ink,a,b,c,d,0,.10);panel(glass,a,b,c,d,.10,.62);
   panel(0x324b5d,a,b,c,d,.62,.86);panel(0x59738a,a,b,c,d,.86,1);
  }
  box(ink,(U+V)/2,s*roof,T-.03,U-V,.019,.02);
  // Sills, side moulding, door surround, mirrors and turn repeaters.
  if(circuit){
   box(lx||sp?paint:body,F-.114,s*(W+.032),front+.103,.213,.181,.094);
   poly(trim,[-.82,s*W*.967,.238],[.8,s*W*.968,.27],[.8,s*W*.979,.31],[-.82,s*W*.984,.393]);
   continue
  }
  const outer=W*.963;
  box(sp?paint:ink,0,s*outer,.213,2*(A-arch-.02),.073,.094);
  box(gt?chrome:trim,0,s*(outer+.03),.263,2*(A-arch-.03),.024,.026);
  box(ink,-.48,s*(outer+.003),H-.157,.177,.034,.037);
  box(rim,-.48,s*(outer+.02),H-.143,.13,.024,.015);
  box(body,F-.114,s*(W+.022),front+.097,.15,.154,.084);
  box(ink,F-.115,s*(W-.057),front+.061,.072,.162,.052);
  box(0xffa139,A+.422,s*width(A+.422),.496,.107,.034,.055);
  for(const x of [-.657,.611]){
   const p=[x,s*width(x)*1.008,H-.097],q=[x-.067,s*.943*W,.29];
   poly(shade,p,[p[0]+.016,p[1],p[2]],[q[0]+.016,q[1],q[2]],q)
  }
  if(!gt){
   const ribbon=(m,x1,x2,z1,z2,w1,w2)=>{
    const point=(x,z)=>[x,s*(width(x)*(.943+.06*(z-.17)/.5)+.015),z];
    for(let i=0;i<10;i++){
     const l=i/10,h=(i+1)/10,a=lerp(x1,x2,l),b=lerp(x1,x2,h),c=lerp(z1,z2,l),d=lerp(z1,z2,h);
     poly(m,point(a,c),point(b,d),point(b,d+lerp(w1,w2,h)),point(a,c+lerp(w1,w2,l)))
    }
   };
   ribbon(trim,-.84,.83,.28,.30,rs?.12:.18,.04);
   if(sp||lx||xr)ribbon(trim,-.85,.48,.515,.352,.14,.014);
   if(rs||id==='phantom')for(let i=0;i<3;i++){
    const x=-.83+i*.090,yy=s*(width(x)+.007);
    poly(ink,[x,yy,.53],[x+.045,yy,.53],[x+.112,yy,.677],[x+.056,yy,.677])
   }
  }
 }
 // Hood vents and louvres, and a raised scoop on the turbo model.
 const hood=(x,y)=>[x,y,height(x)+.011];
 for(const s of sides){
  const y=s*(rally?.47:.41),x=F+.25;
  poly(ink,hood(x,y-.09),hood(x,y+.09),hood(x+.406,y+.081),hood(x+.406,y-.081));
  for(let i=0;i<4;i+=circuit?2:1)box(0x323746,x+i*.083,y,height(x+i*.083)+.017,.027,.155,.017);
 }
 if(lx||sp){
  const x=F+.304;box(body,x,0,height(x)+.05,.377,.458,.086);
  box(ink,x+.19,0,height(x)+.063,.033,.39,.045)
 }
 if(!stripSet.length){
  const racingStripe=(m,x1,x2,y1,y2,w1,w2)=>{
   const n=circuit?5:20;
   for(let i=0;i<n;i++){
    const l=i/n,h=(i+1)/n,a=lerp(x1,x2,l),b=lerp(x1,x2,h),c=lerp(y1,y2,l),d=lerp(y1,y2,h);
    poly(m,hood(a,c),hood(b,d),hood(b,d+lerp(w1,w2,h)),hood(a,c+lerp(w1,w2,l)))
   }
  };
  if(sp){
   racingStripe(trim,F+.04,L-.31,-.55,.36,.075,.03);
   racingStripe(trim,F+.17,L-.59,-.51,.04,.031,.111);
   racingStripe(trim,L-.772,L-.30,.044,.398,.096,.041)
  }else if(xr){
   racingStripe(trim,F+.018,L-.31,-.51,.19,.20,.17);
   racingStripe(trim,F+.23,L-.39,-.53,.02,.061,.035)
  }else{
   for(const k of sides)racingStripe(trim,F+.07,L-.30,k*.44,k*.176,k*.119,k*.021)
  }
 }
 if(gt&&!circuit){
  // Number 13 on a circular competition plate.
  const x=1.14,h=height(x)+.047;
  const pts=Array.from({length:18},(_,i)=>[x+.233*Math.cos(i*TAU/18),.23*Math.sin(i*TAU/18),h]);
  poly(shade,...pts);
  ['010111','110001','010111','010001','111111'].forEach((line,i)=>[...line].forEach((a,j)=>{
   if(a==='1')box(ivory,x+.131-i*.063,.13-j*.051,h+.006,.059,.046,.009)
  }));
  for(let i=0;i<6;i++)box(ink,B-.062-i*.073,0,height(B-.062-i*.073)+.035,.056,.92,.035)
 }
 // Front and rear valances.
 for(const s of sides){
  const x=s*L;
  if(circuit){
   box(ink,x,0,.295,.165,W*1.56,.152);
   box(gt?chrome:body,x,0,.436,.155,W*1.58,.125);
   continue
  }
  box(ink,x,0,.33,.102,W*1.55,.103);
  box(gt?chrome:body,x,0,.423,.112,W*1.57,.09);
  box(ink,x+s*.051,0,.23,.15,W*1.539,.063);
  box(ink,x+s*.079,0,.313,.021,W*.94,.119);
  if(!sp)box(ivory,x+s*.095,0,.326,.014,.324,.086)
 }
 box(ink,L,0,.535,.041,.737,.171);
 if(!circuit)for(let i=0;i<4;i++)box(0x737e8b,L+.023,0,.468+i*.038,.011,.706,.011);
 box(trim,L+.036,0,.535,.019,.089,.08);
 for(const s of sides){
  const y=s*.542*W;
  if(circuit){
   // Give the lamp covers a top face visible from the overhead camera.
   const z=height(L-.1),up=id==='phantom'?.108:.012;
   box(ink,L-.067,y,z-.026+up,.245,.403,.124);
   box(0xffedbd,L-.018,y,z+.038+up,.19,.317,.047);
   if(rally)box(0xffffed,F+.05,s*.23,height(F)+.13,.162,.325,.116);
   box(ink,-L+.036,y,height(-L+.04)-.03,.178,.44,.131);
   box(0xff4544,-L+.01,y,height(-L+.04)+.034,.139,.352,.058);
  }else{
   if(gt||rs||xr){
    const r=gt?.133:rs?.099:.115;
    disc(ink,L+.017,y,.571,r);disc(chrome,L+.024,y,.572,r*.863);
    disc(0xffedac,L+.028,y,.572,r*.731);disc(0xfffcea,L+.032,y,.588,r*.618);
   }else{
    box(ink,L+.024,y,.525,.068,.29,.102);
    box(0xffedbd,L+.059,y,.535,.012,.25,.069);
    box(0xfffff8,L+.064,y,.553,.01,.226,.031);
   }
   if(id==='phantom'){
    // Raised pop-up lamps are mounted to the sloped bonnet.
    const x=L-.183,z=height(x)+.072;
    box(ink,x-.06,y,z-.05,.204,.298,.171);
    box(body,x-.058,y,z+.041,.222,.317,.033);
    box(chrome,x+.042,y,z-.048,.021,.269,.117);
    box(0xfffff8,x+.052,y,z-.028,.018,.234,.069)
   }
   box(0xff9b30,L+.059,y*1.218,.43,.064,.109,.051);
   if(rally){
    for(const d of [.4,.64]){
     disc(ink,L+.091,s*d,.319,.096);
     disc(0xf7d085,L+.101,s*d,.319,.068);
     disc(ivory,L+.112,s*d,.336,.044)
    }
    for(const d of [.109,.336]){
     const x=F+.042,h=height(x)+.109;
     box(rubber,x-.045,s*d,h,.104,.2,.162);
     disc(ink,x+.025,s*d,h,.108);disc(chrome,x+.04,s*d,h,.089);
     disc(0xffffed,x+.055,s*d,h,.068)
    }
   }
   box(ink,-L,y,.592,.047,.389,.171);
   box(0xad1925,-L-.031,y,.594,.022,.367,.117);
   box(0xff4544,-L-.051,y,.621,.034,.345,.053);
   box(0xff9824,-L-.06,y*1.224,.59,.024,.071,.098);
   disc(rim,-L-.12,s*.56,.202,.074);disc(ink,-L-.13,s*.56,.202,.049);
  }
  if(lx||sp||id==='phantom'){
   const lip=lx?1.199:sp?.997:1.09;
   box(ink,-L+.21,s*W*.61,(lip+H)/2-.056,.13,.054,lip-H+.119);
   box(lx?paint:body,-L+.19,s*W*.91,lip,.31,.043,.19);
   if(s===1)box(body,-L+.19,0,lip,.25,W*1.86,.068)
  }
 }
 // Tyres, hubs, brake discs and spokes, all in 3D.
 for(const x of [-A,A])for(const s of sides){
  joint++;
  const y=s*W*.986;
  const edge=(i,r=R,d=0)=>[x+r*Math.cos(i),y+s*d,R+r*Math.sin(i)];
  const N=circuit?10:22;
  for(let i=0;i<N;i++){
   const a=TAU*i/N,b=TAU*(i+1)/N;
   const outer=circuit?0:-.041;
   poly(circuit&&i%5===0?0x393946:rubber,edge(a,R,-.31),edge(b,R,-.31),edge(b,R,outer),edge(a,R,outer));
   if(!circuit)poly(0x363945,edge(a,R,-.041),edge(b,R,-.041),edge(b,R*.91),edge(a,R*.91))
  }
  disc(ink,x,y,R,R*(circuit?1:.921),true,N);
  const h=(gt?.605:sp?.746:.69)*R;
  disc(chrome,x,y+s*.006,R,h,true,N);if(!circuit)disc(rim,x,y+s*.009,R,h*.947,true,N);
  disc(0x131622,x,y+s*.012,R,h*.829,true,N);
  const spoke=rally?8:gt?5:6;
  for(let i=0;i<spoke;i++){
   const a=TAU*i/spoke;
   poly(lx?0xefbc57:sp?rim:chrome,edge(a-.38,h*.199,.023),edge(a-.13,h*.883,.017),edge(a+.18,h*.883,.017),edge(a+.412,h*.199,.023));
  }
  if(!circuit)disc(0x3e414e,x,y+s*.029,R,h*.33,true,10);
  disc(ivory,x,y+s*.033,R,h*.175,true,9);
 }
 joint=0;
 if(circuit){
  // Race trim is modelled rather than drawn on top of the finished image.
  if(gt){
   // A recessed no. 13 badge in the same place as in the workshop.
   const h=height(1.24)+.047;
   const badge=Array.from({length:14},(_,k)=>[1.24+.335*Math.cos(k*TAU/14),.341*Math.sin(k*TAU/14),h]);
   poly(ink,...badge);
   const digit=(x,y,w,d)=>{
    const pt=(u,v)=>[1.24-u,v,h+.01];
    poly(ivory,pt(x,y),pt(x+w,y),pt(x+w,y+d),pt(x,y+d))
   };
   digit(-.19,-.15,.404,.084);digit(-.05,-.221,.08,.12);
   digit(-.19,.132,.404,.084);
   for(const x of [-.19,-.029,.135])digit(x,-.012,.079,.178);
   box(ink,-L+.333,0,height(-L+.333)+.013,.438,.957,.038);
   for(let i=0;i<3;i++)box(0x474d54,-L+.186+i*.146,0,height(-L+.333)+.049,.048,.897,.038);
  }
  if(rs||id==='phantom'){
   for(const side of sides){
    const n=rs?3:2;
    for(let i=0;i<n;i++){
     const x=-L+.238+.111*i,y=side*.31;
     box(rs?ink:shade,x,y,height(x)+.014,.057,.364,.037)
    }
   }
  }
  if(xr||lx){
   box(ink,V+.209,0,T+.038,.234,.491,.094);
   box(xr?ivory:paint,V+.18,0,T+.090,.249,.524,.026)
  }
  if(sp||lx){
   for(const s of sides){
    const accent=lx?.75:.72;
    const pt=(x,u)=>[x,s*u*width(x),height(x)+.019];
    poly(paint,pt(-L+.305,accent*.3),pt(-L+.305,accent),pt(B-.01,accent),pt(B-.01,.52));
   }
  }
  if(sp){
   for(const s of sides)box(paint,-L+.193,s*.52,1.04,.227,.565,.042);
   box(paint,(U+V)/2,0,T+.012,U-V,.189,.039)
  }
 }
 const hullEnd=faces.length;
 if(circuit){
  // Optional equipment is contiguous at the end of the same vertex buffer.
  for(const s of gt||rs||xr?[1]:sides){
   const y=W*s*.899;
   box(ink,1.099,y,.833,1.169,.206,.21);
   box(0x828f9c,1.153,y,.94,1.132,.116,.085);
   box(rubber,1.757,y,.929,.201,.185,.179)
  }
 }
 const armEnd=faces.length;
 if(circuit){
  box(ink,L+.071,0,.409,.249,2.087,.283);
  box(rim,L+.095,0,.556,.188,2.011,.078);
  for(const y of [-.804,-.268,.268,.804]){
   const tip=[L+.662,y,.397],a=[L+.158,y-.17,.31],b=[L+.158,y+.17,.31],d=[L+.16,y,.693];
   poly(chrome,a,d,tip);poly(0xc79755,b,d,tip);poly(rim,a,b,tip)
  }
 }
 const model={base,faces,verts,L,W,T,A,R,hullEnd,armEnd};
 meshCache.set(key,model);return model
}

export function raceMesh(id){
 return mesh(Object.hasOwn(styles,id)?id:'marten',true)
}

// A small software depth buffer keeps the far tyres and the cabin behind
// the near door, including when the camera turns through a side view.
export function fillTriangle(r,a,b,c,col){
 const ax=a[0],ay=a[1],az=a[2],bx=b[0]-ax,by=b[1]-ay,cx=c[0]-ax,cy=c[1]-ay;
 const area=bx*cy-by*cx;
 if(Math.abs(area)<.0001)return;
 const x0=Math.max(0,Math.ceil(Math.min(ax,b[0],c[0]))),x1=Math.min(r.w-1,Math.floor(Math.max(ax,b[0],c[0]))),
       y0=Math.max(0,Math.ceil(Math.min(ay,b[1],c[1]))),y1=Math.min(r.h-1,Math.floor(Math.max(ay,b[1],c[1])));
 if(x1<x0||y1<y0)return;
 const dx=cy/area,dy=-cx/area,ex=-by/area,ey=bx/area;
 const z1=b[2]-az,z2=c[2]-az;
 let u=dx*(x0-ax)+dy*(y0-ay),v=ex*(x0-ax)+ey*(y0-ay);
 for(let y=y0;y<=y1;y++,u+=dy,v+=ey){
  let j=r.w*y+x0,s=u,t=v;
  for(let x=x0;x<=x1;x++,s+=dx,t+=ex,j++){
   if(s<-.000001||t<-.000001||s+t>1.000001)continue;
   const depth=az+s*z1+t*z2;
   if(depth<r.z[j])continue;
   r.z[j]=depth;r.pix[j]=col;
  }
 }
}
function shadeFace(f,base,sa,ca){
 let [x,y,z]=f.n;
 let m=f.m;
 if(m<0)m=base;
 let side=x*ca+y*sa,toward=x*sa-y*ca;
 if(toward*.926+z*.377<0){side=-side;toward=-toward;z=-z}
 const key=Math.max(0,.32*toward-.487*side+.814*z),light=.469+.594*key+.087*z;
 const spec=Math.max(0,.703*toward-.37*side+.605*z);
 const gloss=(f.m===paint||f.m<0||m===chrome||m===rim);
 let reflect=gloss?Math.pow(spec,19)*99:0;
 if(gloss&&z>.45)reflect+=Math.max(0,(z-.45)*21);
 let value=m===ink?.92:m===ivory||m===0xfffcea||m===0xffedac||m===0xffffed||m===0xfffff8||m===0xffedbd||m===0xff4544?1:light;
 if(f.m===shade)value*=.64;
 const red=Math.min(255,((m>>16)&255)*value+reflect)|0,
       green=Math.min(255,((m>>8)&255)*value+reflect*.972)|0,
       blue=Math.min(255,(m&255)*value+reflect*.94+Math.max(0,1-value)*11)|0;
 return (255<<24)|(blue<<16)|(green<<8)|red;
}

export function drawShowroom(canvas,carId,color,angle=0){
 const w=canvas.width,h=canvas.height;
 if(!w||!h)return;
 const obj=mesh(Object.hasOwn(styles,carId)?carId:'marten');
 const base=/^#[0-9a-f]{6}$/i.test(color)?Number.parseInt(color.slice(1),16):obj.base;
 const c=canvas.getContext('2d');
 let r=frames.get(canvas);
 if(!r||r.w!==w||r.h!==h){
  const buffer=c.createImageData(w,h);
  r={w,h,buffer,pix:new Uint32Array(buffer.data.buffer),z:new Float32Array(w*h),projected:[],order:[]};
  frames.set(canvas,r)
 }
 r.z.fill(-Infinity);r.pix.fill(0);
 const yaw=.683+angle,sa=Math.sin(yaw),ca=Math.cos(yaw),s=.336,q=Math.sqrt(1-s*s);
 const scale=Math.min(w/5.12,h/2.926);
 const project=([x,y,z],v=[])=>{
  const along=sa*x-ca*y;
  v[0]=w*.5+scale*(ca*x+sa*y);
  v[1]=h*.5+scale*(s*along-q*(z-.633));v[2]=q*along+s*z;return v
 };
 const pts=r.projected;
 for(let i=0;i<obj.verts.length;i++)pts[i]=project(obj.verts[i],pts[i]);
 // Quantised near-to-far ordering avoids clipping errors on intersections.
 if(!r.order.length)r.order=Array.from({length:32},()=>[]);
 for(const list of r.order)list.length=0;
 for(const f of obj.faces){
  const d=pts[f.i][2]+pts[f.j][2]+pts[f.k][2];
  r.order[Math.max(0,Math.min(31,(16-2*d)|0))].push(f)
 }
 for(const list of r.order)for(const f of list)
  fillTriangle(r,pts[f.i],pts[f.j],pts[f.k],shadeFace(f,base,sa,ca));
 c.putImageData(r.buffer,0,0);
 c.save();c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='destination-over';
 for(const [size,opacity] of [[1,.49],[1.05,.32],[1.109,.15]]){
  c.fillStyle='rgba(2,5,10,'+opacity+')';c.beginPath();
  for(let j=0;j<32;j++){
   const a=TAU*j/32,xx=Math.cos(a),yy=Math.sin(a);
   const [x,y]=project([Math.sign(xx)*Math.sqrt(Math.abs(xx))*obj.L*size+.034,
                         Math.sign(yy)*Math.sqrt(Math.abs(yy))*obj.W*size-.035,.032]);
   if(j)c.lineTo(x,y);else c.moveTo(x,y)
  }
  c.closePath();c.fill()
 }
 c.restore()
}
