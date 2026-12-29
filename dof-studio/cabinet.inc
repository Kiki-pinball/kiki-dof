// World positions are millimetres relative to the front centre at floor level.
const cabinetGroups={
 Mechanics:[8,9,17,18,11,12,10,13,14,15],
 Lighting:[83,80,81,23,24,25,26,27,19,30,31],
 Buttons:[1,2,4,3,29,73,90,89,43]
};
const onTray=(x,y)=>[x,y,815+y*.14];
const onBackbox=x=>[x,1290,1770];
// Display offsets from the lower front-left corner. Keep project coordinates in world space.
const axes=[
 {name:'X',direction:'Right',origin:-307,min:-375,max:375},
 {name:'Y',direction:'Back',origin:0,min:0,max:1340},
 {name:'Z',direction:'Up',origin:555,min:555,max:1770}
];
const zoomLevels=[50,75,100,125,150,200,250,300,400];
const locations={
 8:onTray(-161,212),9:onTray(161,212),17:onTray(-196,426),18:onTray(196,426),
 11:onTray(-169,785),12:onTray(169,785),10:onTray(0,642),13:onTray(0,900),
 14:[0,1090,1205],15:onTray(0,426),16:onTray(0,472),32:[0,1060,976],
 33:onTray(-176,580),34:onTray(0,580),35:onTray(176,580),
 36:onTray(-176,855),37:onTray(0,855),38:onTray(176,855),
 83:[0,1060,976],80:[-307,540,906],81:[307,540,906],
 23:onBackbox(-230),24:onBackbox(-115),25:onBackbox(0),26:onBackbox(115),27:onBackbox(230),
 20:onBackbox(-150),21:onBackbox(0),22:onBackbox(150),19:[-241,1090,1660],30:[0,1190,1770],31:[0,0,560],
 1:[-227,0,822],2:[225,0,810],4:[0,0,735],3:[-227,0,773],29:[-227,0,724],
 73:[-307,213,859],90:[307,213,859],89:[0,0,871],43:[225,0,745],115:[265,1090,1206],62:[0,1190,1770]
};
// Map projects from the original front-view drawing onto the new surfaces.
function oldPosition([x,y]){
 if(y<135)return [(x-210)*2.6,1090,1770-y*5];
 if(y>=482)return [(x-210)*1.6,0,890-(y-482)*3];
 return onTray(Math.max(-285,Math.min(285,(x-210)*1.9)),(482-y)*3);
}
const sharedLocations={74:80,75:81,76:83,82:83,84:83,87:83,116:80,117:81,118:83,121:80,122:81,123:83,
 72:31,96:31,91:73,92:90,106:89,108:2,109:3,112:1,113:29,114:115,79:43,85:73,86:73};
function cabinetMap(root,project,items,state,onConnect,onSave){
 const byId=new Map(items.map(x=>[x.id,x]));
 const wired=new Map();
 for(const d of project.devices)for(const [port,toy] of Object.entries(d.assignments)){
  if(!byId.has(toy))continue;
  if(!wired.has(toy))wired.set(toy,[]);
  wired.get(toy).push(connectionLabel(d,+port,toy));
 }
 const layout=state.layout;
 const mine=()=>[...new Set([...wired.keys(),...Object.keys(layout).map(Number)])].filter(k=>byId.has(k));
 const defaults=k=>locations[sharedLocations[k]||k]||onTray((k%3-1)*170,300+Math.floor(k/3)%3*200);
 const point=k=>layout[k]||defaults(k);
 const history=state.history;
 const tabs=[...Object.keys(cabinetGroups),'Mine'];
 if(state.layer==='Mine')state.id=mine().includes(state.id)?state.id:mine()[0];
 if(!byId.has(state.id)){state.id=8;state.layer='Mechanics'}
 const ui=id=>root.querySelector('#'+id);
 state.view??={yaw:32,pitch:18,zoom:100,pins:true,guides:true};
 const camera=state.view;
 root.innerHTML='<div class="map-scene"><svg id="cabinetDrawing" viewBox="0 0 520 600" role="group" aria-label="3D cabinet. Drag to rotate. Use arrow keys to move a focused device." stroke-linejoin="round" stroke-linecap="round"><defs><pattern id="pencil" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 5L5 0" stroke="#58788a" stroke-width=".45" opacity=".32"/></pattern></defs><g id="cabShell" aria-hidden="true"></g><g id="cabParts"></g></svg>'+
  '<div class="map-angles map-zoom" role="group" aria-label="Zoom">'+
  '<button id="zoomOut" aria-label="Zoom out">−</button><output id="zoomLevel" aria-label="Zoom level"></output>'+
  '<button id="zoomIn" aria-label="Zoom in">+</button><button id="resetView">Reset view</button></div>'+
  '<div class="map-angles" role="group" aria-label="Cabinet view">'+
  '<button id="spinLeft" aria-label="Turn left">↶</button><button id="angleHome">3D</button>'+
  '<button id="angleTop">Top</button><button id="angleFront">Front</button>'+
  '<button id="spinRight" aria-label="Turn right">↷</button>'+
  '<button id="showPins" aria-pressed="true">Devices</button><button id="showGuides" aria-pressed="'+camera.guides+'">Guides</button></div></div>'+
  '<div class="map-tools"><div class="map-tabs" role="group" aria-label="Show devices">'+
  tabs.map(name=>'<button type="button" data-layer="'+name+'">'+name+'</button>').join('')+'</div>'+
  '<div class="toolkit"><div class="tool-heading"><strong>Toolkit</strong><button id="toolPrev" aria-label="Previous devices">‹</button><span id="toolPage"></span><button id="toolNext" aria-label="More devices">›</button></div>'+
  '<div id="toolShelf"></div><input id="lookup" type="search" autocomplete="off" aria-label="Find a device" placeholder="Find a device…"></div>'+
  '<div class="map-selection" aria-live="polite"><div id="partDetail"></div><div><h2 id="mapName"></h2><div id="partKind"></div><p id="mapInfo"></p></div></div>'+
  '<div class="map-position"><div class="map-coords">'+axes.map(({name,direction,min,max,origin},i)=>
   '<div><label for="coord'+i+'">'+name+' · '+direction+'</label><div class="axis-controls">'+
   '<button id="minus'+i+'" aria-label="Decrease '+name+' by 1 mm">−</button>'+
   '<input type="number" id="coord'+i+'" aria-label="'+name+' in millimeters" min="'+(min-origin)+'" max="'+(max-origin)+'" step="1" required>'+
   '<button id="plus'+i+'" aria-label="Increase '+name+' by 1 mm">+</button></div></div>').join('')+'</div>'+
  '<small>Millimeters from the lower front-left corner. Type a value or nudge by 1 mm.</small>'+
  '<small id="coordError" role="alert"></small></div><div id="toolGhost" hidden></div>'+
  '<div class="map-actions"><button id="mapConnect" class="primary"></button><button id="mapPin"></button></div>'+
  '<div class="map-help">Drag to rotate. Hold the middle button and drag to pan. Drop a device to place it.</div>'+
  '<div class="map-foot"><button id="mapUndo">Undo</button><button id="mapReset">Reset position</button><button id="mapSave">Save layout</button></div></div>';
 const svg=ui('cabinetDrawing'),parts=ui('cabParts'),search=ui('lookup');
 const layerButtons=root.querySelectorAll('[data-layer]');
 let model,viewport;
 // Drawing and hit tests share one viewport. A manual center stays fixed across zoom levels.
 function setViewport(x,y,w,h){
  viewport={left:x-w/2,top:y-h/2,w,h};
  svg.setAttribute('viewBox',[viewport.left,viewport.top,w,h].join(' '));
 }
 function frame(){
  const zoom=camera.zoom/100,w=520/zoom,h=600/zoom;
  const [x,y]=camera.center??(zoom>1?model.project(point(state.id)):[260,300]);
  setViewport(x,y,w,h);
  ui('zoomLevel').textContent=camera.zoom+'%';
  ui('zoomOut').disabled=camera.zoom===zoomLevels[0];
  ui('zoomIn').disabled=camera.zoom===zoomLevels.at(-1);
 }
 function zoomBy(step){
  camera.zoom=zoomLevels[zoomLevels.indexOf(camera.zoom)+step]??camera.zoom;
  frame();
 }
 ui('zoomOut').onclick=()=>zoomBy(-1);
 ui('zoomIn').onclick=()=>zoomBy(1);
 const scene=svg.closest('.map-scene');
 // Browsers can start middle-button autoscroll on mouse-down, before auxclick.
 for(const type of ['mousedown','auxclick'])scene.addEventListener(type,e=>{
  if(e.button===1)e.preventDefault();
 });
 scene.addEventListener('wheel',e=>{
  if(!e.deltaY||e.ctrlKey||e.metaKey)return;
  e.preventDefault();
  if(!drag)zoomBy(e.deltaY<0?1:-1);
 },{passive:false});
 ui('resetView').onclick=()=>{camera.center=null;camera.zoom=100;orbit(32,18)};
 function drawShell(){
  model=cabinetModel(camera.yaw,camera.pitch);
  frame();
  ui('cabShell').innerHTML=model.drawing;
  ui('showPins').setAttribute('aria-pressed',String(camera.pins));
  for(const [id,yaw,pitch] of [['angleHome',32,18],['angleFront',0,0],['angleTop',0,90]])
   ui(id).setAttribute('aria-pressed',String(camera.yaw===yaw&&camera.pitch===pitch));
 }
 function part(k,xyz){
  const [x,y,depth]=model.project(xyz),selected=state.id===k;
  const front=model.hit(x,y),hidden=front&&front.depth-depth>35;
  const name=esc(byId.get(k).label);
  const {type,bounds:[a,b,r,t],svg:art}=hardwareDrawing(k,hardwareAxes(model,xyz,k));
  const width=Math.max(27,r-a+6),height=Math.max(27,t-b+6);
  return '<g transform="translate('+x+' '+y+')" class="map-part" data-toy="'+k+'" data-hardware="'+type+'" role="button" tabindex="0" aria-label="'+name+'" aria-pressed="'+selected+'">'+
   '<title>'+name+' · '+hardwareNames[type]+'</title>'+
   '<rect class="map-ring" x="'+((r+a-width)/2)+'" y="'+((t+b-height)/2)+'" width="'+width+'" height="'+height+'" rx="6" '+(hidden?'stroke-dasharray="3 3"':'')+'/>'+
   '<g class="hardware" opacity="'+(hidden&&!selected ? .38 : 1)+'">'+art+'</g>'+
   (wired.has(k)?'<path d="M'+r+' '+b+'l3 3 6-8" stroke="#058a64" stroke-width="3" fill="none"/>':'')+'</g>';
 }
 function guides([x,y,z]){
  const pts=[[-307,0,555],[x,0,555],[x,y,555],[x,y,z]].map(p=>model.project(p));
  const axis=['X','Y','Z'],colors=['#c13c32','#007d62','#265aca'];
  let markup='<g id="dimensionGuides" pointer-events="none" aria-hidden="true">';
  for(let i=0;i<3;i++){
   const [a,b]=pts[i],[c,d]=pts[i+1],len=Math.hypot(c-a,d-b);
   if(len<1)continue;
   const path='M'+a+' '+b+'L'+c+' '+d;
   markup+='<path d="'+path+'" stroke="white" stroke-width="4"/>'+
    '<path d="'+path+'" stroke="'+colors[i]+'" stroke-width="2.3" '+(i===1?'stroke-dasharray="6 4"':'')+'/>';
   if(len>24)markup+='<text x="'+((a+c)/2+(d-b)/len*11)+'" y="'+((b+d)/2-(c-a)/len*11+5)+'" font-size="15" font-weight="700" fill="'+colors[i]+'" stroke="#fff" stroke-width="4" paint-order="stroke">'+axis[i]+'</text>';
  }
  return markup+'<rect x="'+(pts[0][0]-4)+'" y="'+(pts[0][1]-4)+'" width="8" height="8" fill="#18314b" stroke="white" stroke-width="1.6"/></g>';
 }
 function drawPins(preview){
  const own=mine(),shown=new Set(state.layer==='Mine'?own:cabinetGroups[state.layer]);
  for(const k of own)if(groups[state.layer]?.includes(k))shown.add(k);
  shown.delete(state.id);
  const pos=preview||point(state.id);
  axes.forEach(({origin,min,max},i)=>{
   ui('coord'+i).value=Math.round(pos[i]-origin);
   ui('minus'+i).disabled=pos[i]-1<min;
   ui('plus'+i).disabled=pos[i]+1>max;
  });
  parts.innerHTML=camera.pins?[...shown].sort((a,b)=>model.project(point(a))[2]-model.project(point(b))[2])
   .map(k=>part(k,point(k))).join('')+(camera.guides?guides(pos):'')+part(state.id,pos):'';
 }
 function orbit(yaw,pitch){
  camera.yaw=(yaw%360+360)%360;camera.pitch=Math.max(0,Math.min(90,pitch));
  drawShell();drawPins();
 }
 ui('angleHome').onclick=()=>orbit(32,18);
 ui('angleTop').onclick=()=>orbit(0,90);
 ui('angleFront').onclick=()=>orbit(0,0);
 ui('spinLeft').onclick=()=>orbit(camera.yaw-30,camera.pitch);
 ui('spinRight').onclick=()=>orbit(camera.yaw+30,camera.pitch);
 ui('showPins').onclick=()=>{camera.pins=!camera.pins;drawShell();drawPins()};
 ui('showGuides').onclick=()=>{
  camera.guides=!camera.guides;
  ui('showGuides').setAttribute('aria-pressed',String(camera.guides));
  if(camera.guides){camera.pins=true;ui('showPins').setAttribute('aria-pressed','true')}
  drawPins();
 };
 drawShell();
 function update(){
  const k=state.id,own=mine();
  ui('coordError').textContent='';
  if(camera.zoom>100&&!camera.center){
   const [x,y]=model.project(point(k)),{left,top,w,h}=viewport;
   if(x<left+12||x>left+w-12||y<top+12||y>top+h-12)frame();
  }
  for(const b of layerButtons){
   b.setAttribute('aria-pressed',String(state.layer===b.dataset.layer));
   if(b.dataset.layer==='Mine'){b.disabled=!own.length;b.textContent=own.length?'Mine ('+own.length+')':'Mine'}
  }
  drawPins();
  shelf();
  describe(k);
  ui('mapConnect').textContent=wired.has(k)?'Connect another port':state.connectLabel;
  ui('mapConnect').disabled=!toys[k]||k===65;
  ui('mapPin').textContent=layout[k]?'Remove from layout':'Add to layout';
  ui('mapPin').hidden=wired.has(k);
  ui('mapSave').disabled=!history.length;
  ui('mapUndo').disabled=!history.length;
  ui('mapReset').disabled=!layout[k]||point(k).every((v,i)=>v===defaults(k)[i]);
 }
 function describe(k){
  ui('mapName').textContent=byId.get(k).label;
  ui('partDetail').innerHTML=hardwareDetail(k);
  ui('partKind').textContent=hardwareNames[hardwareType(k)]+' example';
  ui('mapInfo').textContent=wired.has(k)?wired.get(k).join(' · '):layout[k]?'Placed · No port assigned':locations[sharedLocations[k]||k]?'Suggested position':'Choose a position';
 }
 function select(k,layer){
  state.id=k;camera.pins=true;ui('showPins').setAttribute('aria-pressed','true');
  if(layer&&camera.center){
   const [x,y]=model.project(point(k)),{left,top,w,h}=viewport;
   if(x<left||x>left+w||y<top||y>top+h){camera.center=null;frame()}
  }
  if(layer)state.layer=layer;
  search.value='';
  update();
 }
 function change(next){
  const k=state.id;
  history.push({k,layer:state.layer,was:layout[k]});
  if(next)layout[k]=next;else delete layout[k];
  if(state.layer==='Mine'&&!mine().includes(k)){
   if(mine().length)state.id=mine()[0];
   else {state.layer='Mechanics';state.id=8}
  }
  update();
 }
 axes.forEach(({name,origin,min,max},i)=>{
  const field=ui('coord'+i);
  function setAxis(value){
   const next=point(state.id).slice();
   if(!Number.isFinite(value)||value<min||value>max){
    field.value=Math.round(next[i]-origin);
    ui('coordError').textContent='Enter a whole number for '+name+' from '+(min-origin)+' to '+(max-origin)+' mm.';
    return;
   }
   if(next[i]===value)return;
   next[i]=value;
   camera.pins=true;ui('showPins').setAttribute('aria-pressed','true');
   change(next);
  }
  ui('minus'+i).onclick=()=>setAxis(point(state.id)[i]-1);
  ui('plus'+i).onclick=()=>setAxis(point(state.id)[i]+1);
  field.oninput=()=>{ui('coordError').textContent=''};
  const displayed=()=>Math.round(point(state.id)[i]-origin);
  field.onchange=()=>{
   const value=field.valueAsNumber;
   if(value!==displayed())setAxis(Number.isInteger(value)?value+origin:NaN);
  };
  field.onkeydown=e=>{
   if(e.key==='Escape'){e.preventDefault();field.value=displayed();ui('coordError').textContent=''}
   if(e.key==='Enter'){e.preventDefault();field.onchange();field.blur()}
  };
 });
 for(const b of layerButtons)b.onclick=()=>{
  const layer=b.dataset.layer;offset=0;
  select((layer==='Mine'?mine():cabinetGroups[layer])[0],layer);
 };
 ui('mapConnect').onclick=()=>onConnect(byId.get(state.id));
 ui('mapSave').onclick=onSave;
 ui('mapPin').onclick=()=>change(layout[state.id]?null:point(state.id));
 ui('mapReset').onclick=()=>change(defaults(state.id));
 ui('mapUndo').onclick=()=>{
  const last=history.pop();
  if(last.was)layout[last.k]=last.was;else delete layout[last.k];
  select(last.k,last.layer);
 };
 // Start with distinct types of hardware. Variants remain searchable by DOF name.
 const groups={Mechanics:[8,15,14,32],Lighting:[83,80,25,30],Buttons:[1,2,43,4]};
 const toolNames={80:'Left LED strip',81:'Right LED strip',83:'Back LED matrix'};
 for(const item of items){
  const type=hardwareType(item.id);
  const group=['button','plunger'].includes(type)?'Buttons':
   ['beacon','matrix','strip','strobe','flasher','rgb','pixels'].includes(type)?'Lighting':'Mechanics';
  if(!groups[group].includes(item.id))groups[group].push(item.id);
 }
 const list=ui('toolShelf');
 let offset=0;
 function shelf(){
  const term=search.value.toLowerCase().trim();
  const words=term.split(/\s+/);
  const keys=term?items.filter(x=>words.every(word=>(x.search+' '+hardwareNames[hardwareType(x.id)].toLowerCase()).includes(word))).map(x=>x.id):
   state.layer==='Mine'?mine():groups[state.layer]||[state.id];
  if(offset>=keys.length)offset=0;
  list.innerHTML=keys.slice(offset,offset+4).map(k=>'<button type="button" data-result="'+k+'" aria-pressed="'+(k===state.id)+'">'+
   hardwareDetail(k)+'<span>'+esc(toolNames[k]||byId.get(k).label)+'</span></button>').join('')||'<p>No matches</p>';
  ui('toolPrev').disabled=!offset;ui('toolNext').disabled=offset+4>=keys.length;
  ui('toolPage').textContent=keys.length?Math.floor(offset/4)+1+' / '+Math.ceil(keys.length/4):'';
 }
 ui('toolPrev').onclick=()=>{offset-=4;shelf()};
 ui('toolNext').onclick=()=>{offset+=4;shelf()};
 search.oninput=()=>{offset=0;shelf()};
 function pick(k){
  if(!byId.has(k))return;
  const layer=mine().includes(k)?'Mine':Object.keys(groups).find(g=>groups[g].includes(k));
  const ids=layer==='Mine'?mine():groups[layer];
  offset=Math.floor(ids.indexOf(k)/4)*4;
  select(k,layer);
 }
 search.onkeydown=e=>{
  if(e.key==='Escape'){search.value='';offset=0;shelf()}
  if(e.key==='Enter')pick(Number(list.querySelector('button')?.dataset.result));
 };
 // Keep pointer capture on the shelf itself so replacing its buttons is safe.
 list.onclick=e=>{if(e.detail===0)pick(Number(e.target.closest('[data-result]')?.dataset.result))};
 list.onpointerdown=e=>{
  const k=Number(e.target.closest('[data-result]')?.dataset.result);
  if(e.button!==0||drag||!byId.has(k))return;
  list.setPointerCapture(e.pointerId);
  drag={k,pointer:e.pointerId,x:e.clientX,y:e.clientY,previous:state.id,layer:state.layer,pins:camera.pins};
 };
 list.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.pointer)return;
  if(!drag.moved){
   if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return;
   drag.moved=true;state.id=drag.k;camera.pins=true;
   ui('toolGhost').innerHTML=hardwareDetail(drag.k);
   describe(drag.k);
  }
  const target=dropTarget(e);
  ui('toolGhost').hidden=!!target;
  ui('toolGhost').style.transform='translate('+(e.clientX-38)+'px,'+(e.clientY-35)+'px)';
  ui('cabinetDrawing').classList.toggle('drop-ready',!!target);
  drawPins(target?.world);
 };
 function finishTool(e,cancel){
  if(!drag||e.pointerId!==drag.pointer)return;
  const done=drag;drag=null;
  ui('toolGhost').hidden=true;svg.classList.remove('drop-ready');
  const target=!cancel&&done.moved&&dropTarget(e);
  if(cancel||done.moved&&!target){
   state.id=done.previous;camera.pins=done.pins;drawShell();update();return;
  }
  if(!done.moved)return pick(done.k);
  state.layer=done.layer==='Mine'?'Mine':Object.keys(groups).find(g=>groups[g].includes(done.k));
  state.id=done.k;camera.pins=true;
  ui('showPins').setAttribute('aria-pressed','true');
  change(target.world.map(Math.round));
 }
 list.onpointerup=e=>finishTool(e,false);
 list.onlostpointercapture=list.onpointercancel=e=>finishTool(e,true);
 function pointer(e){
  const r=svg.getBoundingClientRect();
  return [viewport.left+(e.clientX-r.left)*viewport.w/r.width,viewport.top+(e.clientY-r.top)*viewport.h/r.height];
 }
 function dropTarget(e){
  const [x,y]=pointer(e),{left,top,w,h}=viewport;
  if(x>=left&&x<=left+w&&y>=top&&y<=top+h)return model.hit(x,y);
 }
 let drag;
 svg.onpointerdown=e=>{
  if(e.button===1){
   e.preventDefault();
   if(drag)return;
   svg.setPointerCapture(e.pointerId);
   drag={pointer:e.pointerId,clientX:e.clientX,clientY:e.clientY,pan:viewport};
   return;
  }
  if(e.button!==0||drag)return;
  const k=Number(e.target.closest('[data-toy]')?.dataset.toy);
  svg.setPointerCapture(e.pointerId);
  if(k)select(k);
  drag={pointer:e.pointerId,k,clientX:e.clientX,clientY:e.clientY,yaw:camera.yaw,pitch:camera.pitch,anchor:k&&model.project(point(k))};
 };
 svg.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.pointer)return;
  const dx=e.clientX-drag.clientX,dy=e.clientY-drag.clientY;
  if(drag.pan){
   const {left,top,w,h}=drag.pan,r=svg.getBoundingClientRect();
   camera.center=[left+w/2-dx*w/r.width,top+h/2-dy*h/r.height];
   setViewport(...camera.center,w,h);
   return;
  }
  if(!drag.moved&&Math.hypot(dx,dy)<3)return;
  drag.moved=true;
  if(!drag.k)return orbit(drag.yaw-dx*.55,drag.pitch+dy*.35);
  const r=svg.getBoundingClientRect();
  drag.next=model.hit(drag.anchor[0]+dx*viewport.w/r.width,drag.anchor[1]+dy*viewport.h/r.height)?.world;
  drawPins(drag.next);
 };
 svg.onpointerup=e=>{
  if(!drag||e.pointerId!==drag.pointer)return;
  if(drag.pan){drag=null;return}
  const [x,y]=pointer(e),done=drag;drag=null;
  if(done.next)change(done.next.map(Math.round));
  else if(camera.pins&&!done.k&&!done.moved){
   const target=model.hit(x,y);
   if(target)change(target.world.map(Math.round));
  }
 };
 svg.onpointercancel=svg.onlostpointercapture=e=>{
  if(!drag||e.pointerId!==drag.pointer)return;
  const pan=drag.pan;drag=null;
  if(!pan)update();
 };
 svg.onclick=e=>{
  // Assistive technologies can activate a button without pointer events.
  const k=Number(e.target.closest('[data-toy]')?.dataset.toy);
  if(e.button===0&&e.detail===0&&k)select(k);
 };
 svg.onkeydown=e=>{
  const k=Number(e.target.dataset.toy);
  const dir={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
  if(!k||(!dir&&!['Enter',' '].includes(e.key)))return;
  e.preventDefault();select(k);
  if(dir){
   const [x,y]=model.project(point(k)),amount=e.shiftKey?18:5;
   const target=model.hit(x+dir[0]*amount,y+dir[1]*amount);
   if(target)change(target.world.map(Math.round));
  }
  parts.lastElementChild.focus({preventScroll:true});
 };
 update();
}
function layoutState(project){
 const layout={};
 for(const [id,xy] of Object.entries(project.positions||{})){
  if(!/^[1-9]\d*$/.test(id)||id==='65'||(!toys[id]&&!project.combos[id])||!Array.isArray(xy)||!xy.every(Number.isFinite))continue;
  if(xy.length===2&&xy[0]>=0&&xy[0]<=420&&xy[1]>=0&&xy[1]<=590)layout[id]=oldPosition(xy);
  if(xy.length===3&&axes.every(({min,max},i)=>xy[i]>=min&&xy[i]<=max))layout[id]=xy;
 }
 return {id:8,layer:'Mechanics',layout,history:[]};
}
function cabinetStep(project,state,back,connect,save){
 function leave(){
  if(!state.history.length)return back();
  step('Save this layout?',choice('keep','Save layout','save','primary')+choice('discard','Discard changes','','quiet'),
   ()=>cabinetStep(project,state,back,connect,save),{keep:save,discard:()=>{
    Object.assign(state,layoutState(project));back();
   }});
 }
 step('Place your devices','<div class="cab-map"></div>',leave);
 const items=Object.keys(toys).filter(k=>k!=='65').concat(Object.keys(project.combos)).map(k=>{
  const label=engine.label(project,k);
  const aliases={83:'matrix back',80:'matrix left strip',81:'matrix right strip',31:'undercabinet'};
  return {id:+k,label,search:(label+' '+(aliases[k]||'')).toLowerCase()};
 });
 cabinetMap(el('paths').firstChild,project,items,state,connect,save);
}
function cabinetEditor(){
 const draft=structuredClone(p),state=layoutState(draft);
 state.layer='Mine';
 state.id=null;
 state.connectLabel='Connect a port';
 function show(){
  cabinetStep(draft,state,cabinetMenu,item=>{
   connectionGuide('map',show,{draft:{...draft,positions:state.layout},item});
  },()=>{draft.positions=state.layout;useProject(draft)});
 }
 show();
}
