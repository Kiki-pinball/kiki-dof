// Approximate dimensions in millimetres. X goes right, Y goes back, Z goes up.
// The same projected faces drive the drawing and the placement hit test.
function cabinetModel(yaw,pitch){
 const rad=Math.PI/180,s=Math.sin(yaw*rad),c=Math.cos(yaw*rad);
 const up=Math.sin(pitch*rad),level=Math.cos(pitch*rad);
 const eye=[s*level,-c*level,up];
 function view([x,y,z]){
  const along=s*x-c*y;
  return [c*x+s*y,up*along-level*z,along*level+z*up];
 }
 const bounds=[];
 for(const side of [-1,1])for(const y of [0,1320]){
  bounds.push([side*368,y?1390:-70,0],[side*311,y,900+y*.14]);
  bounds.push([side*377,1090,1770],[side*377,1350,1770]);
 }
 const frame=bounds.map(view);
 const extent=i=>[Math.min(...frame.map(p=>p[i])),Math.max(...frame.map(p=>p[i]))];
 const [l,r]=extent(0),[t,b]=extent(1),scale=Math.min(458/(r-l),542/(b-t));
 function project(p){
  const [x,y,d]=view(p);
  return [260+(x-(r+l)/2)*scale,292+(y-(t+b)/2)*scale,d];
 }
 const num=v=>Math.round(v*10)/10;
 const path=points=>'M'+points.map(p=>project(p).slice(0,2).map(num).join(' ')).join('L');
 let drawing='';
 function face(points,fill='#f9faf6',width=1.25,holes=[],stroke='#233a4a'){
  const d=[points,...holes].map(poly=>path(poly)+'Z').join('');
  drawing+='<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'" fill-rule="evenodd"/>';
 }
 function line(pts,weight=.75,color='#536c79'){
  drawing+='<path d="'+path(pts)+'" fill="none" stroke="'+color+'" stroke-width="'+weight+'"/>';
 }
 const times=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
 const rect=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
 function oval(x,y,rx,ry=rx){
  return times(28,i=>[x+rx*Math.cos(i*Math.PI/14),y+ry*Math.sin(i*Math.PI/14)]);
 }
 function round(x,y,w,h,r){
  return [[x+w-r,y+r],[x+w-r,y+h-r],[x+r,y+h-r],[x+r,y+r]].flatMap(([a,b],j)=>
   times(7,i=>[a+r*Math.cos((j-1+i/6)*Math.PI/2),b+r*Math.sin((j-1+i/6)*Math.PI/2)]));
 }
 const across=y=>([x,z])=>[x,y,z],side=x=>([y,z])=>[x,y,z],flat=z=>([x,y])=>[x,y,z];
 const rise=y=>890+y*.14,deck=([x,y])=>[x,y,rise(y)-75];
 const dark='#526a78',edge='#c3d1d4',shade='#dbe4e5',paper='#fbfbf5';
 // Projected board with an inset edge around each opening.
 function panel(map,shape,holes,fill,weight=1.3){
  face(shape.map(map),fill,weight,holes.map(h=>h.map(map)));
 }
 function opening(map,outer,holes,fill){
  panel(map,outer,holes,fill);
  for(const hole of holes)line(hole.slice(0,Math.ceil(hole.length/2)).map(map),1.25,dark);
 }
 function bolt(map,a,b,r=7){
  face(oval(a,b,r).map(map),paper,.8);
  line([[a-r*.5,b],[a+r*.5,b]].map(map),.7);
 }
 function hatch(points){
  face(points,'url(#pencil)',0);
 }
 // Floor lines are in world space and stay under the feet when the camera turns.
 face([[-405,-100,0],[390,-100,0],[505,1375,0],[-335,1480,0]],'#273d5016',0);
 for(const x of [-1,1])for(const y of [-1,1]){
  const foot=[x*353,y===1?1360:-54,20],top=[x*307,y===1?1296:4,572];
  const [fx,fy]=foot;
  face(oval(fx,fy,44,36).map(flat(0)),'#293e5140',0);
  face(oval(fx,fy,27,25).map(flat(5)),dark,1);
  face(oval(fx,fy,26,25).map(flat(13)),edge,.95);
  const leg=(p,dx,dy)=>[p[0]+x*dx,p[1]+y*dy,p[2]];
  const section=(a,b)=>[leg(foot,...a),leg(foot,...b),leg(top,...b),leg(top,...a)];
  const front=section([-24,7],[7,7]),flank=section([7,7],[7,-24]);
  const faces=[[front,y*eye[1]],[flank,x*eye[0]]].sort((a,b)=>a[1]-b[1]);
  for(const [f,dot] of faces)face(f,dot>0?paper:edge,1.35);
  line([leg(foot,0,0),leg(top,0,0)],.85);
 }
 const frontNear=c>0,rightNear=s>0;
 const faces=[];
 // Each mounting surface is a parallelogram or trapezoid on a 3D plane.
 function surface(points,inside=()=>true){
  const [a,b,,d]=points.map(project),u=b.map((v,i)=>v-a[i]),v=d.map((n,i)=>n-a[i]);
  const det=u[0]*v[1]-u[1]*v[0];
  if(Math.abs(det)<.01)return;
  faces.push((x,y)=>{
   const m=((x-a[0])*v[1]-(y-a[1])*v[0])/det,n=((y-a[1])*u[0]-(x-a[0])*u[1])/det;
   const world=points[0].map((p,i)=>p+m*(points[1][i]-p)+n*(points[3][i]-p));
   if(m<0||m>1||n<0||n>1||!inside(world))return;
   return {world,depth:a[2]+m*u[2]+n*v[2]};
  });
 }
 function hit(x,y){
  let near;
  for(const test of faces){
   const candidate=test(x,y);
   if(candidate&&(!near||candidate.depth>near.depth))near=candidate;
  }
  return near;
 }
 const frontHoles=[round(-154,616,308,234,28),...times(3,i=>oval(-227,724+i*49,14)),oval(225,810,16),[[205,754],[244,754],[225,722]]];
 function endWall(front){
  const y=front?0:1300,map=across(y),height=rise(y);
  const outer=rect(-307,555,614,height-555),holes=front?frontHoles:[oval(-145,885,55),oval(145,885,55)];
  const inner=across(front?18:1282);
  const visible=front===frontNear;
  panel(visible?inner:map,outer,holes,dark);
  opening(visible?map:inner,outer,holes,visible?paper:edge);
  face([[-307,y,height],[307,y,height],[307,front?18:1282,height],[-307,front?18:1282,height]],paper,.9);
  if(visible){
   surface(outer.map(map));
   for(const sign of [-1,1]){
    const strap=rect(sign===1?269:-307,554,38,164).map(map);
    face(strap,shade,1);for(const z of [601,679])bolt(map,sign*288,z,9);
    if(front)for(const z of [648,814])bolt(map,sign*164,z,3);
   }
  }
 }
 function wall(sign){
  const x=sign*307,outer=side(x),inner=side(x-sign*18);
  const shape=[[0,555],[1300,555],[1300,rise(1300)],[0,rise(0)]];
  const near=sign===(rightNear?1:-1);
  const holes=[oval(150,850,16),oval(213,859,13)];
  panel(near?inner:outer,shape,holes,dark);
  opening(near?outer:inner,shape,holes,near?shade:edge);
  if(near){
   hatch(shape.map(outer));
   // The top edge slopes, so use a local height test for this side.
   surface(rect(0,555,1300,rise(1300)-555).map(outer),p=>p[2]<=rise(p[1]));
   for(const y of [0,1262]){
    face(rect(y,554,38,164).map(outer),edge,1);
    for(const z of [601,679])bolt(outer,y+19,z,8);
   }
   line([[38,576],[1262,576]].map(outer),.65);
   for(const y of [380,860])for(const z of [55,85])bolt(outer,y,rise(y)-z,3);
  }
  face([outer([0,890]),outer([1300,rise(1300)]),inner([1300,rise(1300)]),inner([0,890])],paper,1);
  line([side(x-sign*6)([0,890]),side(x-sign*6)([1300,rise(1300)])],.42);
 }
 face(rect(-307,0,614,1300).map(flat(555)),edge);
 endWall(!frontNear);wall(rightNear?-1:1);
 // Recessed playfield tray with four handholds and two banks of ventilation slots.
 const tray=rect(-287,76,574,976);
 face(tray.map(deck),paper);
 surface(rect(-289,0,578,1100).map(deck));
 for(const x of [-1,1]){
  for(const y of [143,914]){
   const h=rect(x*174-64,y,128,68);
   face(h.map(deck),dark,.95);
   line(h.slice(0,3).map(deck),1.7,edge);
  }
  for(const y of [321,613])for(let i=0;i<7;i++){
   line([[x*39,y+i*24],[x*240,y+i*24]].map(deck),1.4,'#465c69');
  }
 }
 line([deck([-287,89]),deck([287,89])],.6);
 const rail=rect(-289,920,578,114);
 panel(across(1060),rail,[],shade);
 surface(rail.map(across(1060)));
 wall(rightNear?1:-1);endWall(frontNear);
 const shelf=rect(-307,1060,614,240);
 face(shelf.map(flat(1084)),edge);
 surface(shelf.map(flat(1084)));
 face(rect(-307,1038,614,46).map(across(1060)),paper);
 face([[1060,rise(1060)],[1300,rise(1300)],[1300,1084],[1060,1084]].map(side(307*(rightNear?1:-1))),edge);
 // Backbox, from the back panel through the monitor brace to the speaker baffle.
 const lip=y=>[[-375,y,1084],[375,y,1084],[375,y,1770],[-375,y,1770]];
 const frontY=1090,rearY=1340;
 const vent=times(6,i=>oval(-218+87*i,1676,17));
 const farSide=rightNear?-1:1,nearSide=-farSide;
 const cheek=sign=>rect(frontY,1084,rearY-frontY,686).map(side(375*sign));
 const floor=rect(-375,frontY,750,250);
 face(floor.map(flat(1084)),edge);
 face(cheek(farSide),edge);
 if(frontNear){
  panel(across(1338),rect(-375,1084,750,686),[],shade);
  face(rect(-357,1618,714,138).map(across(1190)),edge);
  for(const h of vent)face(h.map(across(1190)),dark,.8);
  const brace=[[-357,1310],[-280,1310],[-255,1385],[-184,1385],[-157,1310],[157,1310],[184,1385],[255,1385],[280,1310],[357,1310],[357,1522],[279,1522],[253,1448],[180,1448],[154,1522],[-154,1522],[-180,1448],[-253,1448],[-279,1522],[-357,1522]];
  const holes=[round(-226,1400,123,36,17),round(103,1400,123,36,17),...[-52,-39,39,52].map(x=>rect(x-3,1330,6,171))];
  panel(across(1168),brace,holes,dark);
  opening(across(1150),brace,holes,paper);
  const baffle=rect(-357,1102,714,208),cut=[oval(-265,1206,60),oval(265,1206,60),rect(-163,1119,326,171)];
  panel(across(1114),baffle,cut,dark);
  opening(across(1096),baffle,cut,paper);
  face(cheek(nearSide),shade);
  hatch(cheek(nearSide));
  panel(across(frontY),rect(-375,1084,750,686),[rect(-357,1102,714,650)],paper,1.4);
  surface(lip(frontY));
 }else{
  face(cheek(nearSide),shade);
  hatch(cheek(nearSide));
  face(lip(rearY),paper);
  for(const hole of vent)face(hole.map(across(rearY)),dark,1);
  panel(across(rearY),rect(-342,1120,684,484),[],'#e8eeec',1);
  for(const x of [-324,324])for(const z of [1141,1583])bolt(across(rearY),x,z);
  surface(lip(rearY));
 }
 if(Math.abs(s)>.001)surface(cheek(nearSide));
 face(floor.map(flat(1770)),paper,1.4);
 surface(floor.map(flat(1770)));
 return {drawing,project,hit,scale};
}
