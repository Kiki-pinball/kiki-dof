(async function start(account,hosted){
'use strict';
const el=id=>document.getElementById(id),main=el('main'),modal=el('modal');
const zipData=Uint8Array.from(atob(el('dataset').textContent.trim()),c=>c.charCodeAt(0));
const base=await new Response(new Blob([zipData]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
let db=base,engine,tables;const importer=dofImporter(base),{toys,devices}=base;
const paths={community:'M12 3l9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5',
 camera:'M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 ports:'M5 4h14v16H5z M9 8h6v8H9z M2 7h3M2 12h3M2 17h3M19 7h3M19 12h3M19 17h3',
 tables:'M3 4h18v16H3z M3 10h18M3 15h18M10 10v10',
 variables:'M4 5h6m4 0h6M4 12h11m4 0h1M4 19h2m4 0h10M10 3h4v4h-4zM15 10h4v4h-4zM6 17h4v4H6z',
 combos:'M4 5h4l8 14h4M4 19h4l8-14h4M17 2l3 3-3 3M17 16l3 3-3 3',
 templates:'M5 3h10l4 4v14H5zM14 3v5h5M9 12h6M9 16h4',
 export:'M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5',
 import:'M4 15v5h16v-5M12 15V3M7 8l5-5 5 5',
 search:'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
 add:'M12 5v14M5 12h14',down:'M6 9l6 6 6-6',right:'M9 6l6 6-6 6',x:'M6 6l12 12M18 6 6 18',
 edit:'M4 20l5-1L21 7l-4-4L5 15zM14 6l4 4',cab:'M5 3h14v18H5zM5 9h14M9 15h1M14 15h1',
 check:'M4 12l5 5 11-11',save:'M5 3h12l4 4v14H3V3zM8 3v6h8V3M8 21v-8h8v8'
};
const icon=n=>`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[n]}"/></svg>`;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(a,t,i='',cls='',v='',disabled=false)=>`<button type="button" data-a="${a}" data-v="${esc(v)}" class="${cls}" ${disabled?'disabled':''} aria-label="${esc(t||a)}">${i?icon(i):''}${esc(t)}</button>`;
const input=(id,t,v='',type='text')=>`<label class="label">${esc(t)}<input id="${id}" type="${type}" value="${esc(v)}"></label>`;
const option=(v,x,s)=>`<option value="${esc(v)}" ${String(s)===String(v)?'selected':''}>${esc(x)}</option>`;
const check=(id,t,x)=>`<label class="flex"><input type="checkbox" id="${id}" ${x?'checked':''}>${esc(t)}</label>`;
const section=(title,sub,button='')=>`<div class="between heading"><div><h1>${esc(title)}</h1><p>${esc(sub)}</p></div>${button}</div>`;
const search=(hint,id='q')=>`<label class="search">${icon('search')}<input id="${id}" placeholder="${esc(hint)}" aria-label="${esc(hint)}" type="search"></label>`;
const end=(a,t,extra='')=>`<div class="end">${extra}${btn('close','Cancel')}${btn(a,t,'','primary')}</div>`;
const warn=s=>`<div class="notice">${esc(s)}</div>`;
const pages={tables:'Games',ports:'Port assignments',community:'Contribute',variables:'Variables',combos:'Combinations',templates:'Templates',export:'Generate files'};
let page='tables',device=0,index=0,filter='All',candidate=null,focusTable=208,toastTimer;
const key='kiki-dof.project.1';
const themeKey='kiki-dof.editor-theme';
function setEditorTheme(theme){
 document.documentElement.dataset.theme=theme;
 el('themeToggle').textContent=theme==='dark'?'Light mode':'Dark mode';
}
function preferredTheme(){
 try{if(localStorage.getItem(themeKey)==='light')return 'light'}catch{}
 return 'dark';
}
setEditorTheme(preferredTheme());
el('themeToggle').onclick=()=>{
 const next=document.documentElement.dataset.theme==='dark'?'light':'dark';
 setEditorTheme(next);
 try{localStorage.setItem(themeKey,next)}catch{}
};
function fresh(name='My cabinet'){
 return {name,variables:{...db.defaults},mx:[],combos:{},devices:[],templates:[],overrides:{},warnings:[]};
}
function demo(){return {...fresh(),...structuredClone(db.demo),combos:{},name:'Example cabinet',example:true}}
let p=fresh(),saved=false,player=null,writing=false,queued=null;
let saveFailed=false,afterSave=()=>{};
if(account&&!hosted){
 player=await account();
 if(player.setup){
  if(player.setup.format!=='dof-studio-1')throw Error('Unknown setup format.');
  p=player.setup.project;saved=true;
 }
}else{
 try{const x=localStorage.getItem(key);if(x){p=JSON.parse(x);saved=true}}catch{}
}
/*LIBRARY*/
function say(message){
 if(!welcome.hidden&&!modal.open){el('stepError').textContent=message;return}
 if(modal.open){el('msg').textContent=message;return}
 const t=el('toast');t.textContent=message;t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.hidden=true,4400);
}
function saveStatus(){
 if(writing)return 'Saving setup…';
 if(saveFailed)return 'Unsaved changes. Download a copy before reopening IC.';
 if(player&&!started)return 'New IC setup';
 if(!saved)return 'Save a project file to keep a copy.';
 return player?'Saved for '+player.username:'Saved in this browser';
}
function updateSaveStatus(){
 el('saved').textContent=saveStatus();
 if(!hosted||!player)return;
 for(const button of document.querySelectorAll('[data-ic]')){
  button.textContent=writing?'Saving…':saveFailed?'IC · Unsaved':'IC · '+player.username;
  button.title=saveStatus();
 }
}
async function saveForPlayer(){
 writing=true;saved=false;saveFailed=false;updateSaveStatus();
 try{
  while(queued){
   const setup=queued;queued=null;
   const body={revision:player.revision,setup};
   if(new TextEncoder().encode(JSON.stringify(body)).length>1024*1024)throw Error('Setup too large');
   if(hosted&&(await account()).revision!==player.revision)throw Error('Player or setup changed');
   const result=await account(body);
   if(!result?.revision)throw Error('Save rejected');
   player.revision=result.revision;
  }
  saved=true;
 }catch{
  queued=null;saveFailed=true;
 }finally{
  writing=false;
  updateSaveStatus();afterSave();
  if(!saved)say('Could not save for this player. Save a project file before reloading.');
 }
}
function persist(){
 if(player){
  queued={format:'dof-studio-1',project:structuredClone(p)};
  if(!writing)saveForPlayer();
  return;
 }
 try{localStorage.setItem(key,JSON.stringify(p));saved=true}catch{saved=false}
}
function dialog(title,html){
 modal.innerHTML=`<div class="between"><h2>${esc(title)}</h2>${btn('close','','x','flat')}</div>${html}<div class="error" id="msg" role="alert"></div>`;
 if(!modal.open)modal.showModal();modal.scrollTop=0;
}
function commit(message){modal.close();persist();render();if(message)say(message)}
function download(name,blob){
 const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function jsonFile(name,data){download(name+'.json',new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))}
const profile=()=>jsonFile('DOF-Studio-project',{format:'dof-studio-1',project:p});
const active=()=>p.devices[device],toyName=k=>engine.label(p,k),count=d=>Object.keys(d.assignments).length;
const entries=()=>Object.keys(toys).filter(k=>k!='65').concat(Object.keys(p.combos)).sort((a,b)=>toyName(a).localeCompare(toyName(b)));
const kind=k=>toys[k]?.[1]??(p.combos[k]?(engine.width(k,p)===3?'RGB / MX combination':'Mono combination'):'Unknown');
const tone=k=>kind(k)==='RGB'?'rgb':kind(k)==='RGB Addressable'?'mx':'';
const badge=k=>`<span class="badge ${tone(k)}">${esc(kind(k).replace('Mono NoFeedback','Mono · retained').replace('RGB Addressable','RGB · MX'))}</span>`;
function slots(d,project=p){
 const a=Array.from({length:d.outputs},(_,i)=>({n:i+1}));
 for(const [n,k] of Object.entries(d.assignments)){
  if(!a[n-1])continue;
  a[n-1].k=k||'0';
  for(let j=1;j<engine.width(k,project);j++)if(a[+n-1+j])a[+n-1+j].owner=+n;
 }
 return a;
}
function board(d){
 const pins=slots(d).slice(0,32),selected=pins.filter(o=>o.k||o.owner).length;
 const one=(o,i)=>{
  const x=24+(i%16)*20,y=i<16?14:111,sy=i<16?1:-1;
  const color=o.k?'#99f5b9':o.owner?'#bdadff':'#576980';
  return `<g transform="translate(${x},${y})"><path d="M0 0v${sy*(14+i%4*3)}L${(8-i%16)*6} ${sy*38}" stroke="#4e8194" stroke-width="1.3" fill="none"/><rect x="-8" y="-8" width="16" height="16" rx="3" fill="${color}"/><circle r="4.7" fill="#183b50"/><path d="M-2.8 2.8l5.6-5.6" stroke="${color}" stroke-width="1.6"/></g>`;
 };
 return `<svg class="board" role="img" aria-label="${selected} occupied channels among the first ${pins.length}" viewBox="0 0 349 126"><rect x="1" y="1" width="347" height="124" fill="#14283f" stroke="#507192" rx="12"/>${pins.map(one).join('')}<rect x="95" y="44" width="159" height="38" rx="6" fill="#101b33" stroke="#6881a3"/><text x="174" y="68" text-anchor="middle" fill="#bed3e9" font-family="monospace" font-size="13" letter-spacing="1.5">OUT ${String(d.controller_id).padStart(3,'0')}</text><circle cx="32" cy="63" r="4" fill="#83f7b1"/><circle cx="48" cy="63" r="4" fill="#ffd889"/><text x="315" y="67" text-anchor="end" fill="#a7c3dd" font-family="monospace" font-size="10">1–${pins.length}</text></svg>`;
}
function render(){
 el('saved').textContent=saveStatus();
 el('cab').innerHTML=`<div class="overline">Cabinet</div><button data-a="cab">${icon('cab')}<span>${esc(p.name)}</span>${icon('down')}</button>`;
 el('nav').innerHTML='<div class="overline">Workspace</div>'+Object.entries(pages).map(([k,v])=>btn('nav',v,k,k===page?'current':'',k)).join('');
 el('nav').querySelector('.current').setAttribute('aria-current','page');
 el('crumb').innerHTML='Workspace<span>/</span><b>'+pages[page]+'</b>';
 el('actions').innerHTML=btn('import','Import','import')+btn('save','Save project','save')+btn('nav','Generate ZIP','export','primary','export');
 ({ports:wiring,community,tables:library,variables:settings,combos:combinations,templates:templatePage,export:output})[page]();
}
function go(k){
 const entering=!welcome.hidden;
 started=true;welcome.hidden=true;layout.hidden=false;
 page=k;index=0;filter='All';modal.close();render();window.scrollTo(0,0);
 if(entering){main.tabIndex=-1;main.focus()}
}
function pager(items,fn,limit=16){
 const pages=Math.max(1,Math.ceil(items.length/limit));index=Math.max(0,Math.min(index,pages-1));
 return fn(items.slice(index*limit,(index+1)*limit))+`<div class="between pages"><span>${items.length?index*limit+1:0}–${Math.min((index+1)*limit,items.length)} of ${items.length.toLocaleString()}</span><div class="flex">${btn('page','Previous','','',-1,index===0)}${btn('page','Next','','',1,index>=pages-1)}</div></div>`;
}
function wiring(){
 const d=active();
 main.innerHTML=section('Port assignments','Map your cabinet’s toys to physical controller outputs.',btn('addDevice','Add controller','add'))+
 (!d?`<div class="panel empty">Add a controller or import an existing cabinet to begin.${btn('import','Import setup','import')}</div>`:
 `<div class="tabs">${p.devices.map((x,i)=>btn('device',x.name,'ports',i===device?'active':'',i)).join('')}</div>
 <div class="device"><div><span class="overline">${p.example?'Example setup · ':''}Controller ${d.controller_id}</span><h2>${esc(d.name)}</h2><small class="mono">${engine.file(d.controller_id)}</small><div class="flex"><span><strong>${count(d)}</strong> toys</span><span><strong>${slots(d).filter(o=>o.k||o.owner).length} / ${d.outputs}</strong> ports used</span></div></div>${board(d)}</div>
 ${portHelp(d.controller_id)}
 <div class="panel"><div class="tools">${search('Search port or toy')}<div class="tabs" id="filters"></div></div><div id="rows"></div></div><div class="end">${btn('removeDevice','Remove controller','','flat danger')}</div>`);
 if(d)portRows();
}
function portRows(){
 const d=active(),q=el('q').value.trim().toLowerCase();
 el('filters').innerHTML=['All','Assigned','Available'].map(t=>btn('filter',t,'',filter===t?'active':'',t)).join('');
 const list=slots(d).filter(({n,k,owner})=>(filter==='All'||(filter==='Assigned'?!!k:!k&&!owner))&&(!q||String(n).padStart(3,'0').includes(q)||k&&toyName(k).toLowerCase().includes(q)));
 el('rows').innerHTML=pager(list,items=>`<table><thead><tr><th style="width:21%">Port</th><th>Toy</th><th class="hide-sm" style="width:28%">Signal</th><th style="width:22%"></th></tr></thead><tbody>${items.map(({n,k,owner})=>`<tr><td><span class="pin">${String(n).padStart(3,'0')}</span></td><td><span class="flex"><i class="dot ${k?tone(k):'off'}"></i>${k?'<b>'+esc(toyName(k))+'</b>':owner?'<small>RGB · Port '+owner+'</small>':'<span class="muted">Available</span>'}</span></td><td class="hide-sm">${k?badge(k):'—'}</td><td>${k?btn('assign','Edit','edit','flat',n):owner?btn('assign','View','','flat',owner):btn('assign','Assign','add','',n)}</td></tr>`).join('')}</tbody></table>`);
}
function assign(n){
 const d=active(),k=d.assignments[n]??null;
 dialog('Port '+n+' · '+d.name,search('Find a toy','findToy')+'<div class="list" id="toys"></div>'+(k!==null?`<div class="end">${btn('choose','Clear assignment','','danger',0)}</div>`:''));
 const candidates=entries(),occupied=slots(d);
 const update=()=>{
  const q=el('findToy').value.toLowerCase();
  el('toys').innerHTML=candidates.filter(k=>(toyName(k)+' '+kind(k)).toLowerCase().includes(q)).map(x=>{
    const w=engine.width(x,p),bad=w===3&&(n+2>d.outputs||occupied.slice(n,n+2).some(o=>o.k||o.owner&&o.owner!==n));
    return `<button class="row" data-a="choose" data-v="${esc(x)}" ${bad?'disabled':''}><div>${esc(toyName(x))}${bad?'<p>Needs three adjacent ports</p>':''}</div>${x==k?icon('check'):badge(x)}</button>`;
  }).join('')||'<div class="empty">No matching toy</div>';
 };
 el('findToy').oninput=update;update();el('findToy').focus();modal.dataset.port=n;
}


function library(){
 main.innerHTML=section('Games',tables.length.toLocaleString()+' tables · '+db.order.length.toLocaleString()+' ROM names. '+(player?'Edits save to your IC setup.':'Edits save in this browser.'),'<div class="flex">'+btn('vpx','Inspect a VPX table','search')+btn('newGame','New game','add','primary')+'</div>')+
 `<div class="panel"><div class="tools">${search('Find a table, ROM or alias')}<div id="filters" class="tabs"></div></div><div id="rows"></div></div>`;
 tableRows();
}
function tableRows(){
 const q=el('q').value.trim().toLowerCase();
 el('filters').innerHTML=['All','Modified'].map(t=>btn('filter',t,'',filter===t?'active':'',t)).join('');
 const found=tables.filter(t=>(filter==='All'||Object.keys(p.overrides[t.id]||{}).length)&&[t.display,t.rom,...t.aliases].join(' ').toLowerCase().includes(q)).sort((a,b)=>a.display.localeCompare(b.display));
 el('rows').innerHTML=pager(found,items=>items.map(t=>`<button class="row" data-a="table" data-v="${t.id}"><div>${esc(t.display)}<p class="mono">${esc([t.rom,...t.aliases].join(' · '))}</p></div><div class="flex">${Object.keys(p.overrides[t.id]||{}).length?'<span class="badge soft">Edited</span>':''}${icon('right')}</div></button>`).join('')||'<div class="empty">No matching tables</div>');
}
function editTable(id,initial){
 focusTable=id;
 const t=tables.find(t=>t.id==id),source=db.rules[id];
 const order=Object.keys(toys).sort((a,b)=>toyName(a).localeCompare(toyName(b)));
 dialog(t.display,`<div class="stack"><small>${esc([t.rom,...t.aliases].join(' · '))}</small><label class="label">Toy<select id="rule">${order.map(k=>option(k,toyName(k)+(Object.hasOwn(p.overrides[id]||{},k)?' • edited':source[k]?'':' • empty'),initial||1)).join('')}</select></label><small>Database rule</small><pre id="base"></pre><label class="label">Local rule<textarea id="expression" rows="5" spellcheck="false"></textarea></label><small id="ruleHelp"></small><details><summary>Variable names</summary><pre id="ruleVariables"></pre></details><div id="trace"></div></div>`+end('applyRule','Save rule',btn('resetRule','Restore','','flat')));
 const tableVars=p.overrides[id]?.[65]??source[65];
 el('ruleVariables').textContent=(tableVars?'Table\n'+tableVars+'\n\n':'')+
  (p.customVariables?'Custom\n'+p.customVariables+'\n\n':'')+variableList();
 el('rule').onchange=()=>{
  const k=el('rule').value;
  el('base').textContent=source[k]||'No public rule';
  el('expression').value=p.overrides[id]?.[k]??source[k]??'';
  el('ruleHelp').textContent=k==='65'?
   'Enter definitions for this game and its aliases, such as hit=80 I30/hue=Gold. Use @hit@ or @hue@ in a rule. Wrap values containing / in braces.':
   'Use @name@ to reference a variable. An empty rule turns this toy off. Restore uses the database rule.';
 };
 inspectTable(t,source);
 el('rule').onchange();
}
const select=(title,id,options,value,attrs='')=>`<label class="label">${esc(title)}<select id="${id}" ${attrs}>${options.map(([v,t])=>option(v,t,value)).join('')}</select></label>`;
function variableList(){
 return [...engine.cabinetVariables(p)].map(([name,value])=>'@'+name+'@ = '+value).join('\n');
}
function settings(){
 const v=p.variables;
 const setting=(title,k,i)=>select(title,k,db.choices[i],v[k],`data-control="${k}"`);
 const mx=(title,m)=>select(title,'v'+m.variable_id+'-'+m.type_id,db.choices[m.choice],p.mx.find(x=>x.variable_id==m.variable_id&&x.type_id==m.type_id)?.default??m.default,`data-mx="${m.variable_id},${m.type_id},${m.default}"`);
 const group=(title,fields)=>`<section class="panel pad stack"><h2>${title}</h2><div class="grid">${fields.join('')}</div></section>`;
 main.innerHTML=section('Variables','Changes apply to this cabinet. Match the limits of your installed hardware.')+
 '<section class="panel pad stack"><div class="between"><h2>Custom variables</h2>'+btn('editVariables','Edit variables','edit')+'</div>'+
 (p.customVariables?'<pre>'+esc(p.customVariables)+'</pre>':'<p>Define a value once and use @name@ in game rules.</p>')+
 '<details><summary>Built-in variables</summary><pre id="builtIns">'+esc(variableList())+'</pre></details></section>'+
 group('Output options',[check('no_feedback','Generate no-feedback files',v.no_feedback),check('front_no_blink','Remove fade from front buttons',v.front_no_blink),check('pwm','PWM flashers',v.pwm)])+
 group('Motors',[setting('Shaker minimum','shaker_min',0),setting('Shaker maximum','shaker_max',0),setting('Fan minimum','fan_min',0),setting('Fan maximum','fan_max',0)])+
 group('Contactors',[setting('Target duration (ms)','targets_duration',3),setting('Target intensity','targets_intensity',4),setting('Drop duration (ms)','drop_targets_duration',3),setting('Drop intensity','drop_targets_intensity',4)])+
 group('Brightness',[setting('Strobe','strobe_intensity',0),setting('Flasher','alpha_rgb_channel',2),setting('LED strip flasher','alpha_rgb_mx_channel',2),setting('Strobe MX','alpha_strobe_mx_channel',2)])+
 group('Toy duration (ms)',['Chime','Knocker','Bell'].map((title,i)=>mx(title,{variable_id:29+i,type_id:14,choice:1,default:60})))+
 [...new Set(db.mapping.map(m=>m.group))].map(g=>`<details class="panel"><summary>${esc(g)}</summary><div class="grid pad">${db.mapping.filter(m=>m.group===g).map(m=>mx(m.field,m)).join('')}</div></details>`).join('')+
 '<p>Values are saved as you change them. PWM, bell and chime controls are retained in the project. Their effects were not established in the captures.</p>';
}
function combinations(){
 main.innerHTML=section('Combinations','Combine mono toys on one port or RGB and MX toys on three consecutive ports.',btn('combo','New combination','add','primary'))+
 `<div class="panel">${Object.entries(p.combos).map(([id,c])=>`<div class="row"><div><b>${esc(c.name)}</b><p>${esc(c.toys.map(toyName).join(' + '))}</p></div>${btn('combo','Edit','edit','',id)}</div>`).join('')||'<div class="empty">No combinations yet. Create one, then select its name from the port list.</div>'}</div>`;
}
function editCombo(id){
 const c=p.combos[id];
 dialog('Combination',input('cname','Name',c?.name)+`<div class="list">${entries().filter(k=>toys[k]).map(k=>`<div class="row">${check('toy'+k,toyName(k),c?.toys?.map(String).includes(k))}${badge(k)}</div>`).join('')}</div>`+end('applyCombo','Save',id?btn('deleteCombo','Delete','','danger',id):''));
 modal.dataset.combo=id;
}
function templatePage(){
 main.innerHTML=section('Templates','Rules run in order, after local edits. Later templates can use earlier results.',btn('template','New template','add','primary'))+
 `<div class="panel">${p.templates.map((t,i)=>`<div class="row"><div><b>${i+1}. ${esc(toyName(t.toy_id))}</b> · ${esc(t.game_table_id?tables.find(x=>x.id==t.game_table_id)?.display:'All tables')} ${t.is_active?'':'· Inactive'}<p class="mono">${esc(t.template)}</p></div><div class="flex">${btn('up','↑','','',i,i===0)}${btn('down','↓','','',i,i===p.templates.length-1)}${btn('template','Edit','edit','',i)}</div></div>`).join('')||'<div class="empty">Create a rule such as {{ Fire Button }} Cyan to fill RGB Fire Button.</div>'}</div>`;
}
function editTemplate(i){
 const t=p.templates[i]||{toy_id:106,game_table_id:0,template:'{{ Fire Button }} Cyan',only_when_empty:true};
 dialog('Template',`<div class="stack">${select('Target toy','target',entries().filter(k=>toys[k]).map(k=>[k,toyName(k)]),t.toy_id)}
 ${select('Apply to','scope',[[0,'All tables'],...tables.map(t=>[t.id,t.display]).sort((a,b)=>a[1].localeCompare(b[1]))],t.game_table_id||0)}
 <label class="label">Expression<textarea id="tmpl">${esc(t.template)}</textarea></label>
 ${check('enabled','Active',t.is_active)}${check('empty','Only when the target is empty',t.only_when_empty)}${check('required','Require all referenced toys',t.require_all)}</div>`+end('applyTemplate','Save',i!==''?btn('deleteTemplate','Delete','','danger',i):''));
 modal.dataset.template=i;
}
function output(){
 const errors=engine.validate(p);
 const list=p.devices.filter(count).flatMap(d=>(p.variables.no_feedback?[false,true]:[false]).map(m=>engine.file(d.controller_id,m)));
 main.innerHTML=section('Generate files','Review your setup before downloading the configuration ZIP.',btn('build','Download ZIP','export','primary','',!!errors.length))+
 warn((p.example?'This is an example cabinet. ':'')+'Verify wiring, timing and intensity before use. Keep your original files.')+
 [...errors,...p.warnings].map(warn).join('')+
 (!errors.length?'<div class="panel pad stack"><h2>Inspect a table</h2><div id="inspect"></div><div id="preview"></div></div>':'')+
 `<div class="panel"><div class="row"><h2>${esc(p.name)}</h2><span class="badge soft">${list.length} INIs · ${Object.keys(db.assets).length} support files</span></div>${[...list,...Object.keys(db.assets)].map(n=>`<div class="row"><code>${esc(n)}</code></div>`).join('')}</div><p>All ${db.order.length.toLocaleString()} ROM names are included for every configured controller. Unassigned controllers are skipped.</p>`;
 if(!errors.length){
  el('inspect').innerHTML=select('Table and primary ROM','inspectTable',tables.map(t=>[t.id,t.display+' · '+t.rom]).sort((a,b)=>a[1].localeCompare(b[1])),focusTable);
  el('inspectTable').onchange=preview;
  preview();
 }
}
function preview(){
 const id=el('inspectTable').value,t=tables.find(r=>r.id==id),changes=engine.effective(p,id);
 focusTable=t.id;
 el('preview').innerHTML='<small>ROM names · '+esc([t.rom,...t.aliases].join(' · '))+'</small>'+
 p.devices.filter(count).map(d=>{
  const rows=Object.entries(d.assignments).map(([n,k])=>{
   const rule=engine.expression(p,id,k,false,changes);
   const quiet=p.variables.no_feedback?engine.expression(p,id,k,true,changes):rule;
   return '<div class="ruleline"><b>'+esc(n)+' · '+esc(toyName(k))+'</b><code>'+esc(rule)+(quiet!==rule?'<br><small>No-feedback · '+esc(quiet)+'</small>':'')+'</code></div>';
  }).join('');
  return '<details class="panel" '+(d===p.devices.find(count)?'open':'')+'><summary>'+esc(d.name)+'</summary>'+rows+'</details>';
 }).join('');
}
function newDevice(){
 const available=Object.entries(devices).filter(([id])=>!p.devices.some(d=>d.controller_id==id));
 if(!available.length)return say('All supported controller IDs are in use.');
 dialog('Add controller',select('Controller and output count','dev',available.map(([id,[,c]])=>[id,controllerLabel(id)+' · '+c+' outputs · #'+id]),available[0][0])+'<p>Only controller IDs in this catalog are offered.</p>'+end('add','Add controller'));
}
function cabDialog(){
 dialog('Cabinet workspace',input('name','Cabinet name',p.name)+`<p>${player?'Changes save for '+esc(player.username)+'.':'One active cabinet is stored locally.'} Save a project file to keep a separate copy before switching.</p><div class="end">${btn('rename','Rename','edit')}${btn('save','Save project','save','primary')}</div><div class="panel">${btn('new','Set up a cabinet','add','row')}${btn('import','Import an existing setup','import','row')}${btn('demo','Open example cabinet','ports','row')}</div>`);
}
function validateSetup(x){
 if(!Array.isArray(x.devices)||!Array.isArray(x.templates)||!x.variables||!x.overrides)throw Error('Invalid project.');
 if(typeof x.name!=='string'||!Array.isArray(x.mx)||!Array.isArray(x.warnings)||!x.devices.every(d=>Number.isSafeInteger(d.controller_id)&&d.controller_id>0&&Number.isInteger(d.outputs)&&d.outputs>0&&d.outputs<=512&&typeof d.name==='string'&&Object.entries(d.assignments).every(([k,v])=>/^[1-9]\d*$/.test(k)&&+k<=d.outputs&&Number.isSafeInteger(v)&&v>=0)))throw Error('Invalid controller data. Inspect the original files.');
 if(!Object.keys(x.combos).every(k=>/^[1-9]\d*$/.test(k)&&typeof x.combos[k].name==='string'&&Array.isArray(x.combos[k].toys)&&x.combos[k].toys.every(i=>Number.isSafeInteger(i)&&toys[i])))throw Error('Invalid combination data.');
}
function review(x,notes=[],originals=new Map()){
 validateSetup(x);
 const comparison=compareInputs(x,originals);
 const acceptLabel=player?'Use and save for '+player.username:'Use this setup';
 candidate=x;
 const quantity=(n,noun)=>n+' '+noun+(n===1?'':'s');
 const summary=[quantity(x.devices.length,'controller'),quantity(x.devices.reduce((s,d)=>s+count(d),0),'toy assignment'),
  quantity(Object.keys(x.overrides).length,'edited table'),quantity(x.templates.length,'template')];
 const issues=[...new Set([...notes,...x.warnings,...engine.validate(x)])];
 if(!welcome.hidden){
  modal.close();
  const alerts=issues.length?'<details class="notice"><summary>Check '+issues.length+(issues.length===1?' item':' items')+'</summary>'+issues.map(s=>'<p>'+esc(s)+'</p>').join('')+'</details>':'';
  step('Review your setup',comparison+
   '<details><summary>Setup details</summary><p>'+esc(x.name)+'</p><p>'+summary.join(' · ')+'</p></details>'+
   alerts+replacementNotice()+backupButton()+btn('accept',acceptLabel,'check','primary'),importGuide);
  return;
 }
 dialog('Review import',`<h3>${esc(x.name)}</h3><p>${summary.join(' · ')}</p>`+
  comparison+issues.map(warn).join('')+
  replacementNotice()+end('accept',acceptLabel,backupButton()));
}
function importVariables(x,boards){
 const inputs=boards.map(d=>d.ini).filter(Boolean);
 if(!inputs.length)return;
 const builtIns=engine.cabinetVariables(x),custom=[];
 const names=new Set(inputs.flatMap(ini=>Object.keys(ini.variables||{})));
 for(const name of names){
  if(builtIns.has(name))continue;
  const value=inputs[0].variables?.[name];
  if(!inputs.every(ini=>Object.hasOwn(ini.variables||{},name)&&ini.variables[name]===value)){
   x.warnings.push('Conflicting controller values for '+name+'. Check the original INIs.');continue;
  }
  try{
   if(typeof value!=='string'||/[\r\n]/.test(name+value))throw Error();
   const [[key,v]]=engine.customVariables(name+'='+value);
   custom.push(key+'='+v);
  }catch{ x.warnings.push('Check the original INI for variable '+name+'.') }
 }
 if(custom.length)x.customVariables=custom.join('\n');
 // A saved project has one override per game, shared by all boards and aliases.
 const rows=inputs.map(i=>i.tableVariables).filter(Boolean);
 if(!rows.length)return;
 const catalog=checks.materialize(records(x));
 for(const t of catalog.tables){
  const names=[t.rom,...t.aliases];
  const values=new Set(rows.flatMap(r=>names.filter(n=>Object.hasOwn(r,n)).map(n=>r[n])));
  if(!values.size)continue;
  const [value]=values;
  if(values.size!==1||rows.some(r=>!names.some(n=>Object.hasOwn(r,n)))){
   x.warnings.push('Conflicting table variables for '+t.rom+'. Check the original INIs.');continue;
  }
  if(value===(catalog.normalized[t.id]?.[65]??catalog.rules[t.id][65]))continue;
  try{parseDofVariables(value,true);(x.overrides[t.id]??={})[65]=value}
  catch{ x.warnings.push('Check the original table variables for '+t.rom+'.') }
 }
}
async function importFiles(files,current){
 if(!files.length)return;
 if(files.length>256||files.reduce((a,f)=>a+f.size,0)>96*1024**2)throw Error('Select at most 256 files totaling 96 MiB.');
 const items=[],templates=[],originals=new Map();
 for(const file of files){
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(!current())return;
  if(file.name.toLowerCase().endsWith('.json')){
    const obj=JSON.parse(new TextDecoder().decode(bytes));
    if(['dof-game-1','dof-profile-1'].includes(obj.format)){if(files.length!==1)throw Error('Import one contribution at a time.');return inspectRecord(obj,'add')}
    if(obj.format==='dof-studio-1'){
      if(files.length!==1)throw Error('Open a Studio project separately.');
      const x=obj.project;
      if(!Array.isArray(x.devices)||!Array.isArray(x.templates)||!Array.isArray(x.warnings)||!x.name||x.devices.some(d=>!Number.isInteger(d.outputs)||d.outputs>512||d.outputs<1))throw Error('Invalid project');
      return review(x);
    }
    if(obj.type==='config_templates'&&Array.isArray(obj.templates)){templates.push(...obj.templates);continue}
  }
  items.push({name:file.name,bytes});
 }
 const result=items.length?await importer.read(items,(id,muted,bytes)=>originals.set(engine.file(id,muted),bytes)):{devices:[],tables:[],warnings:[]};
 if(!current())return;
 const c=result.cabinet;
 const x=c||result.devices.length?fresh(c?.name||'Imported cabinet'):structuredClone(p);
 if(c){
  Object.assign(x.variables,c.variables);x.mx=c.mx||[];x.combos={...c.combos};
 }
 x.warnings.push(...result.warnings);
 importVariables(x,result.devices);
 for(const d of result.devices){
  const capacity=d.capacity||Math.max(...d.assignments.map(a=>a.port),1);
  if(!Number.isInteger(capacity)||capacity>512||capacity<1)throw Error('Unsupported controller size.');
  x.devices.push({controller_id:d.id,name:d.name,outputs:capacity,assignments:Object.fromEntries(d.assignments.map(a=>[a.port,a.toyId||0]))});
 }
 for(const t of result.tables){
  const table=tables.find(r=>r.rom===t.rom&&r.display===t.table);
  if(!table||!t.config)throw Error('Unknown table export. Check the revision.');
  for(const [k,v] of Object.entries(t.config)){
    const value=v.user;
    if(typeof value!=='string'||value===(db.rules[table.id][k]||'')||(v.public!==undefined&&!value))continue;
    (x.overrides[table.id]??={})[k]=value;
  }
 }
 x.templates.push(...templates.map(t=>({...t,is_active:false})));
 if(templates.length)x.warnings.push('Imported templates start inactive. Review their order and conditions before activation.');
 review(x,[],originals);
}


async function action(a,v){
 const n=Number(v),d=active(),value=id=>el(id).value.trim(),on=id=>el(id).checked;
 switch(a){
 case 'patch':patchGuide();break;
 case 'home':home();break;
 case 'begin':connectionGuide('new');break;
 case 'explore':if(started)cabinetMenu();else browseGames(home);break;
 case 'guide':guideActions.get(v)?.();break;
 case 'advanced':go(v||'ports');break;
 case 'close':modal.close();break;
 case 'newGame':case 'draftGame':case 'profileForm':case 'draftProfile':case 'addRecord':case 'share':case 'downloadRecord':case 'loadWiring':recordAction(a,n);break;
 case 'nav':{
  const inNav=el('nav').contains(document.activeElement);
  go(v);
  if(inNav)el('nav').querySelector('.current').focus({preventScroll:true});
  break;
 }
 case 'about':sourceView();break;
 case 'vpx':inspectVPX();break;
 case 'history':jsonFile('history',db.history);break;
 case 'cab':cabDialog();break;
 case 'save':profile();break;
 case 'rename':if(!value('name'))throw Error('Give your cabinet a name.');p.name=value('name');commit();break;
 case 'new':modal.close();connectionGuide('new',()=>go(page));break;
 case 'demo':review(demo());break;
 case 'accept':useProject(candidate);break;
 case 'import':importGuide();break;
 case 'chooseFiles':el('files').click();break;
 case 'device':device=n;go('ports');break;
 case 'addDevice':newDevice();break;
 case 'add':{
  const id=Number(value('dev')),[name,outputs]=devices[id];
  device=p.devices.push({name,outputs,controller_id:id,assignments:{}})-1;
  persist();go('ports');break;
 }
 case 'removeDevice':dialog('Remove '+d.name+'?',warn('This removes its port assignments from your local cabinet.')+end('confirmDevice','Remove'));break;
 case 'confirmDevice':p.devices.splice(device,1);device=0;persist();go('ports');break;
 case 'assign':assign(n);break;
 case 'choose':{
  const port=modal.dataset.port;
  if(n)d.assignments[port]=n;else delete d.assignments[port];
  commit();break;
 }
 case 'filter':filter=v;index=0;(page==='ports'?portRows:tableRows)();break;
 case 'page':index+=n;(page==='ports'?portRows:tableRows)();el('rows').scrollIntoView({block:'start'});break;
 case 'table':editTable(n);break;
 case 'applyRule':case 'resetRule':{
  const k=value('rule'),id=focusTable,expr=value('expression');
  const inherited=expr===(db.rules[id][k]||'').trim();
  if(a==='applyRule'&&!inherited&&/[\r\n,]/.test(expr))throw Error('Use a single expression without commas or line breaks.');
  if(k==='65'&&a==='applyRule'&&!inherited)parseDofVariables(expr,true);
  const map=p.overrides[id]??={};
  if(a==='resetRule'||inherited)delete map[k];else map[k]=expr;
  if(!Object.keys(map).length)delete p.overrides[id];
  modal.close();persist();if(page==='tables')tableRows();say('Table rule updated');break;
 }
 case 'combo':editCombo(v);break;
 case 'applyCombo':{
  const k=modal.dataset.combo||String(Math.max(1000,...Object.keys(p.combos).map(Number))+1);
  const name=value('cname'),ids=[...modal.querySelectorAll('input:checked')].map(x=>Number(x.id.slice(3)));
  if(!name||/[",\r\n]/.test(name)||ids.length<2)throw Error('Enter a name without commas or quotes and select at least two toys.');
  if(entries().some(id=>id!==k&&toyName(id).toLowerCase()===name.toLowerCase()))throw Error('Choose a unique name.');
  const width=engine.width(ids[0]);
  if(ids.some(id=>engine.width(id)!==width))throw Error('Select only mono toys or only RGB and MX toys.');
  if(modal.dataset.combo&&engine.width(k,p)!==width&&p.devices.some(d=>Object.values(d.assignments).includes(+k)))
   throw Error('Clear the assigned ports before changing the combination width.');
  p.combos[k]={combo:+k,name,toys:ids};commit();break;
 }
 case 'deleteCombo':
  if(p.devices.some(x=>Object.values(x.assignments).some(k=>k==n)))throw Error('Clear this combination from its ports first.');
  delete p.combos[v];commit();break;
 case 'editVariables':
  dialog('Custom variables','<div class="stack"><label class="label">One name=value per line<textarea id="customVariables" rows="8" spellcheck="false" placeholder="hit=80 I30&#10;hue=Gold">'+esc(p.customVariables||'')+'</textarea></label>'+
   '<p>Use @hit@ in a rule such as W42 @hit@. Table Variables take priority for that game. Remove a line to delete it.</p></div>'+end('saveVariables','Save variables'));
  break;
 case 'saveVariables':{
  const text=value('customVariables');
  engine.customVariables(text);
  if(text)p.customVariables=text;else delete p.customVariables;
  commit();break;
 }
 case 'template':editTemplate(v);break;
 case 'applyTemplate':{
  const i=modal.dataset.template;
  if(!value('tmpl')||/[\r\n,]/.test(value('tmpl')))throw Error('Use a single-line template without commas.');
  p.templates[i===''?p.templates.length:+i]={toy_id:Number(value('target')),game_table_id:Number(value('scope'))||null,template:value('tmpl'),is_active:on('enabled'),only_when_empty:on('empty'),require_all:on('required')};commit();break;
 }
 case 'deleteTemplate':p.templates.splice(n,1);commit();break;
 case 'up':case 'down':{
  const j=n+(a==='up'?-1:1);
  [p.templates[n],p.templates[j]]=[p.templates[j],p.templates[n]];commit();break;
 }
 case 'build':{
  dialog('Generating locally','<p id="progress">Preparing rules…</p>');
  modal.oncancel=e=>e.preventDefault();
  modal.querySelector('button').disabled=true;
  try{
   const files=await engine.generate(p,async name=>{el('progress').textContent=name;await new Promise(r=>setTimeout(r,0))});
   download('Kiki-DOF.zip',makeZip(files));
   modal.close();say(files.size+' files prepared. Review before using on hardware.');
  }finally{modal.oncancel=null;modal.querySelector('button').disabled=false}
  break;
 }
 }
}
document.addEventListener('click',e=>{
 const button=e.target.closest('button[data-a]');
 if(button&&!button.disabled)action(button.dataset.a,button.dataset.v??'').catch(e=>say(e.message));
});
document.addEventListener('input',e=>{
 if(e.target.id==='q'){index=0;(page==='ports'?portRows:tableRows)()}
});
document.addEventListener('change',e=>{
 const b=e.target;
 if(b.id==='files'){readSelection([...b.files]);b.value='';return}
 if(page!=='variables'||modal.open)return;
 if(b.dataset.control){const k=b.dataset.control;p.variables[k]=typeof db.defaults[k]==='number'?Number(b.value):b.value}
 else if(b.dataset.mx){
  const [variable_id,type_id,def]=b.dataset.mx.split(',').map(Number);
  p.mx=p.mx.filter(m=>m.variable_id!=variable_id||m.type_id!=type_id);
  if(+b.value!==def)p.mx.push({variable_id,type_id,default:+b.value});
 }else if(['no_feedback','front_no_blink','pwm'].includes(b.id))p.variables[b.id]=b.checked;
 else return;
 el('builtIns').textContent=variableList();
 persist();el('saved').textContent=saveStatus();
});
/*HOSTED_IC*/
if(saved)cabinetMenu();else home();

})(/*ACCOUNT*/null).catch(error=>{
 document.getElementById('welcome').hidden=true;
 document.getElementById('layout').hidden=false;
 document.getElementById('main').textContent='Cannot open Kiki DOF. Use a current browser. '+error.message;
});
