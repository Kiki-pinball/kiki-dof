// A DOF toy describes an effect, not a specific part. These are illustrative
// assemblies in local coordinates, with the mounting surface at z = 0.
const hardwareTypes={
 solenoid:[8,9,10,11,12,13,17,18,33,34,35,36,37,38],
 knocker:[14],shaker:[15],gear:[16],fan:[32],speaker:[114,115],
 chime:[69,70,71,77,78],bell:[62,103,104,105],beacon:[30,67,68],
 button:[1,2,3,4,5,6,28,29,73,85,86,89,90,91,92,106,107,108,109,112,113],
 plunger:[43,79],flasher:[20,21,22,23,24,25,26,27],strobe:[19],
 matrix:[76,82,83,84,87,118,119,120,123],
 strip:[31,72,74,75,80,81,96,116,117,121,122],
 terminal:[39,40,93,94,97,98,99,100],rgb:[41,42,101,102],pixels:[110,111,124,125]
};
const hardwareNames={solenoid:'Solenoid',knocker:'Knocker',shaker:'Shaker motor',gear:'Gear motor',
 fan:'Fan',speaker:'Speaker',chime:'Chime bar',bell:'Bell',beacon:'Beacon',button:'Illuminated button',
 plunger:'Plunger',flasher:'Flasher',strobe:'Strobe',matrix:'LED matrix',strip:'LED strip',
 terminal:'Output terminals',rgb:'RGB module',pixels:'LED module',combo:'Combined output'};
const hardwareByToy=new Map(Object.entries(hardwareTypes).flatMap(([type,ids])=>ids.map(id=>[id,type])));
function hardwareType(id){return hardwareByToy.get(id)||'combo'}

// The cabinet uses orthographic projection, so three local basis vectors
// suffice to place a complete assembly, including its depth, on any panel.
function hardwareAxes(model,origin,id){
 const [x,y,z]=origin;
 const [ox,oy,od]=model.project(origin);
 const horizontal=[1,0,0],vertical=[0,0,1];
 let axes=[horizontal,[0,1,.14],[0,-.14,1]];
 if(z===1770||(z===1084&&y>=1060&&y<1090))axes=[horizontal,[0,1,0],vertical];
 else if(Math.abs(x)===307||Math.abs(x)===375){
  const side=Math.sign(x);
  axes=[[0,side,side*(z>1084?0:.14)],vertical,[side,0,0]];
 }else if(y===0||y===1060||y===1090)axes=[horizontal,vertical,[0,-1,0]];
 else if(y===1300||y===1340)axes=[[-1,0,0],vertical,[0,1,0]];
 else if(hardwareType(id)==='strip')axes=[[0,1,.14],[-1,0,0],[0,-.14,1]];
 return axes.map(axis=>{
  const [a,b,d]=model.project(origin.map((v,i)=>v+axis[i]));
  return [a-ox,b-oy,(d-od)*model.scale];
 });
}

function hardwareDrawing(id,axes,detail=false){
 const type=hardwareType(id);
 const [u,v,w]=axes;
 const ink='#203746',black=['#172936','#344957','#4c6270'],steel=['#758c98','#c2d3da','#edf5f6'],
 copper=['#a34722','#eb803b','#ffba62'],blue=['#145683','#269dde','#8ee6ff'],
 gold=['#a27319','#f5be47','#fff197'],red=['#ae3530','#ee624d','#ffae84'],green=['#15856b','#3ed39b','#b4ffd5'];
 const colors={1:green,2:red,3:gold,4:gold,20:red,21:gold,22:blue,23:red,24:gold,25:green,26:blue,27:red,29:red,89:red};
 const color=colors[id]||blue;
 const pieces=[],bounds=[Infinity,Infinity,-Infinity,-Infinity];
 const num=n=>Math.round(n*100)/100;
 function project([x,y,z]){
  return [0,1,2].map(i=>u[i]*x+v[i]*y+w[i]*z);
 }
 function points(poly){
  return poly.map(p=>{
   const [x,y]=project(p);
   bounds[0]=Math.min(bounds[0],x);bounds[1]=Math.min(bounds[1],y);
   bounds[2]=Math.max(bounds[2],x);bounds[3]=Math.max(bounds[3],y);
   return num(x)+' '+num(y);
  }).join('L');
 }
 const weight=detail?1.2:.9;
 function path(poly,fill,stroke=ink,line=weight){
  return '<path d="M'+points(poly)+(fill?'Z':'')+'" fill="'+(fill||'none')+'" stroke="'+stroke+'" stroke-width="'+line+'"/>';
 }
 function add(pos,markup,bias=0){pieces.push([project(pos)[2]+bias,markup])}
 function box(x,y,z,a,b,h,mat){
  const center=[x,y,z+h/2],half=[a/2,b/2,h/2];
  let markup='';
  for(let i=0;i<3;i++){
   const sign=axes[i][2]>=0?1:-1;
   const corners=[[1,1],[1,-1],[-1,-1],[-1,1]].map(([m,n])=>{
    const p=center.slice();
    p[i]+=sign*half[i];p[(i+1)%3]+=m*half[(i+1)%3];p[(i+2)%3]+=n*half[(i+2)%3];return p;
   });
   markup+=path(corners,mat[i],ink,weight*.85);
  }
  add(center,markup);
 }
 // A curved shell, with the visible semicircle determined by the camera.
 function cylinder(x,y,z,r,len,mat,axis=2,endR=r,windings=0){
  const a=(axis+1)%3,b=(axis+2)%3;
  const start=Math.atan2(axes[b][2],axes[a][2])-Math.PI/2;
  function arc(t,from,to,count){
   return Array.from({length:count+1},(_,i)=>{
    const angle=start+Math.PI*(from+(to-from)*i/count),p=[x,y,z],radius=r+t*(endR-r);
    p[axis]+=t*len;p[a]+=Math.cos(angle)*radius;p[b]+=Math.sin(angle)*radius;return p;
   });
  }
  const side=(from,to)=>[...arc(0,from,to,6),...arc(1,to,from,6)];
  const near=axes[axis][2]>=0?1:0,center=[x,y,z];center[axis]+=len/2;
  let markup=path(arc(1-near,0,2,22),mat[0])+path(side(0,1),mat[1],ink,weight*.7);
  markup+=path(side(.02,.23),mat[0],'none')+path(side(.62,.77),mat[2],'none');
  for(let i=1;i<=windings;i++)
   markup+=path(arc(i/(windings+1),0,1,10),null,mat[0],detail?1.2:.5);
  markup+=path(arc(near,0,2,24),mat[2],ink,weight*.8);
  add(center,markup);
 }
 function plate(width,depth){
  box(0,0,0,width,depth,7,steel);
  if(detail)for(const sx of [-1,1])for(const sy of [-1,1])cylinder(sx*(width/2-7),sy*(depth/2-7),7,3,2,black);
 }
 function coil(){
  const knock=type==='knocker';
  plate(knock?170:124,76);
  box(-40,0,7,9,56,54,steel);
  box(24,0,7,9,56,54,steel);
  cylinder(-34,0,34,23,53,copper,0,23,detail?13:4);
  for(const x of [-35,16])cylinder(x,0,34,26,5,black,0);
  cylinder(28,0,34,9,knock?42:24,steel,0);
  cylinder(knock?60:46,0,34,15,8,black,0);
  if(knock)box(78,0,7,9,67,67,steel);
  if(detail){
   for(const side of [-1,1]){
    const wire=[[-19,side*24,30],[-27,side*34,22],[-51,side*35,14],[-70,side*27,8]];
    add(wire[1],path(wire,null,side>0?ink:'#c34731',2.8),25);
   }
  }
 }
 function lightPanel(cols,rows,spacing){
  const width=cols*spacing,depth=rows*spacing;
  box(0,0,0,width+8,depth+8,12,black);
  const pixels=[[],[],[],[]];
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
   const x=(i-(cols-1)/2)*spacing,y=(j-(rows-1)/2)*spacing,h=spacing*.30;
   const group=rows===1?Math.floor(i*4/cols):Math.abs(j-(rows-1)/2)<(i%8)/2?1:0;
   pixels[group].push('M'+points([[x-h,y-h,13],[x+h,y-h,13],[x+h,y+h,13],[x-h,y+h,13]])+'Z');
  }
  const markup=pixels.map((paths,i)=>paths.length?'<path d="'+paths.join('')+'" fill="'+['#60b5dd','#adfff0','#ae99fc','#ffb172'][i]+'"/>':'').join('');
  if(w[2]>=0)add([0,0,13],markup);
 }
 switch(type){
  case 'solenoid':case 'knocker':coil();break;
  case 'gear':
   plate(142,78);
   cylinder(-66,0,39,30,68,steel,0);cylinder(-67,0,39,30,8,black,0);
   box(25,0,7,53,70,65,steel);cylinder(50,0,39,21,14,gold,0);
   cylinder(64,0,39,9,27,steel,0);break;
  case 'shaker':
   plate(178,85);cylinder(-47,0,44,35,94,steel,0);
   for(const x of [-46,35])cylinder(x,0,44,37,11,black,0);
   for(const side of [-1,1]){
    cylinder(side*56-11,0,44,8,22,steel,0);
    cylinder(side*68-10,0,32,24,20,black,0);
    cylinder(side*79-2,0,44,6,4,steel,0);
   }
   break;
  case 'button':case 'flasher':case 'beacon':case 'bell':{
   const button=type==='button',large=type==='beacon'||type==='bell';
   const radius=button?22:large?57:39,cap=type==='bell'?gold:type==='beacon'?red:color;
   cylinder(0,0,0,radius,10,black);
   cylinder(0,0,10,radius*.93,6,steel);
   if(type==='bell'){
    cylinder(0,0,16,55,17,gold,2,47);cylinder(0,0,33,47,20,gold,2,38);
    cylinder(0,0,53,38,12,gold,2,20);cylinder(0,0,65,9,7,black);
    cylinder(62,0,0,6,20,steel);cylinder(62,0,20,10,12,black);
   }else if(type==='beacon'){
    cylinder(0,0,16,51,63,red,2,48,detail?7:2);
    cylinder(0,0,79,48,10,red,2,38);cylinder(0,0,89,38,4,red,2,19);
   }else{
    cylinder(0,0,16,radius*.82,button?10:15,cap,2,radius*.79);
    if(!button){
     cylinder(0,0,31,30.81,13,cap,2,23);
     cylinder(0,0,44,23,6,cap,2,12);
    }
   }
   break;
  }
  case 'plunger':
   cylinder(0,0,0,25,14,black);cylinder(0,0,14,9,54,steel);
   cylinder(0,0,61,12,11,red,2,27);cylinder(0,0,72,27,14,red);
   cylinder(0,0,86,27,8,red,2,19);break;
  case 'fan':case 'speaker':
   if(type==='fan')box(0,0,0,120,120,17,black);
   cylinder(0,0,17,60,10,steel);cylinder(0,0,27,52,7,black);
   if(type==='fan'){
    for(let i=0;i<6;i++){
     const angle=i*Math.PI/3;
     const poly=[[4,6],[22,32],[38,29],[47,7],[21,11]].map(([a,b])=>
       [a*Math.cos(angle)-b*Math.sin(angle),b*Math.cos(angle)+a*Math.sin(angle),35]);
     add([0,0,35],path(poly,steel[1]));
    }
   }else cylinder(0,0,34,44,10,black,2,22);
   cylinder(0,0,43,17,6,steel);break;
  case 'chime':
   plate(145,48);box(0,0,8,85,35,27,black);box(0,0,35,155,29,7,gold);
   for(const x of [-43,43])cylinder(x,0,42,5,4,steel);break;
  // The close-up shows a short section so individual LEDs remain legible.
  case 'strip':lightPanel(detail?9:([31,72,96].includes(id)?28:44),1,17);break;
  case 'matrix':lightPanel(detail?16:32,6,16);break;
  case 'strobe':lightPanel(5,2,22);break;
  case 'rgb':case 'pixels':lightPanel(5,3,17);break;
  default:
   box(0,0,0,88,50,29,green);
   for(const x of [-24,0,24]){
    cylinder(x,0,29,9,4,steel);
    add([x,0,34],path([[x-5,0,34],[x+5,0,34]],null,ink,2));
    box(x,-25,7,15,3,12,black);
   }
 }
 return {type,bounds,svg:pieces.sort((a,b)=>a[0]-b[0]).map(item=>item[1]).join('')};
}

function hardwareDetail(id){
 const type=hardwareType(id),angle=type==='strip'||type==='matrix' ? .12 : .5;
 const c=Math.cos(angle),s=Math.sin(angle);
 const {svg,bounds:[x,y,r,b]}=hardwareDrawing(id,[[c,.5*s,.866*s],[s,-.5*c,-.866*c],[0,-.866,.5]],true);
 return '<svg viewBox="'+[x-12,y-12,r-x+24,b-y+24].join(' ')+'" aria-hidden="true" stroke-linejoin="round">'+svg+'</svg>';
}
