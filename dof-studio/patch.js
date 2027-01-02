'use strict';
// Use byte offsets throughout. Decode labels for matching only. Existing lines
// (including legacy ANSI comments) never pass through a UTF-8 encoder.
function indexDofIni(bytes,targets){
 const sections=new Map(),decoder=new TextDecoder(),rows=new Map(),variables=new Map();
 let section=null,eol='',otherRows=0;
 const start=bytes[0]===239&&bytes[1]===187&&bytes[2]===191?3:0;
 if(bytes.includes(0))throw Error('Choose a plain text DOF INI.');
 for(let pos=start;pos<bytes.length;){
  const from=pos;
  while(pos<bytes.length&&bytes[pos]!==10&&bytes[pos]!==13)pos++;
  const end=pos;
  if(bytes[pos]===13)pos++;
  if(bytes[pos]===10)pos++;
  if(!eol&&pos>end)eol=decoder.decode(bytes.subarray(end,pos));
  const line=decoder.decode(bytes.subarray(from,end)),text=line.trim();
  if(/^\[.+\]$/.test(text)){
   if(section)section.end=from;
   const key=text.toLowerCase();
   if(sections.has(key)&&['[config dof]','[tablevariables]'].includes(key))throw Error('Duplicate '+text);
   section={from,end:bytes.length};sections.set(key,section);continue;
  }
  if(!section||!text||/^[#;]/.test(text))continue;
  const map=section===sections.get('[config dof]')?rows:section===sections.get('[tablevariables]')?variables:null;
  if(!map)continue;
  const comma=line.indexOf(',');
  if(comma<1)throw Error('Expected a labeled DOF row near byte '+from);
  const name=line.slice(0,comma).trim(),key=name.toLowerCase();
  if(targets&&!targets.has(key)){
   if(map===rows)otherRows++;
   continue;
  }
  if(map.has(key))throw Error('Duplicate ID '+name);
  map.set(key,{from,end,line,name,value:line.slice(comma+1)});
 }
 if(!sections.has('[config dof]'))throw Error('Missing [Config DOF].');
 return {rows,variables,sections,start,otherRows,eol:eol||'\r\n'};
}

function previewDofRows(index,game,value){
 return [game.rom,...game.aliases].map(rom=>{
  const key=rom.toLowerCase(),old=index.rows.get(key),vars=index.variables.get(key);
  const name=old?.name||rom,table=game.rules[65]||'';
  const same=old&&old.value===value&&(table?vars?.value===table&&vars.name===name:!vars);
  return {rom,old,vars,line:name+','+value,table:table?name+','+table:'',
   state:same?'same':old||vars?'conflict':'add'};
 });
}
if(typeof module!=='undefined')module.exports={indexDofIni,previewDofRows};

// Only named records participate. Never render the upstream catalog or modify
// a Studio project to create a patch.
function dofPatcher(base){
 const node=typeof module!=='undefined';
 const importer=(node?require('./import-core.js'):dofImporter)(base);
 const parse=node?require('./records.js').parseVariables:parseDofVariables;
 const games=base.records.filter(r=>r.rules);
 const targets=new Set(games.flatMap(g=>[g.rom,...g.aliases]).map(s=>s.toLowerCase()));
 const tables=games.map(g=>({...g,id:g.slug,community:true}));
 const engine=(node?require('./engine.js').createEngine:createEngine)({...base,tables,
  rules:Object.fromEntries(games.map(g=>[g.slug,g.rules])),normalized:{},buttons:{},dimmed:{}});
 const palette=new Set(base.palette.split('\r\n').map(l=>l.split('=')[0].toLowerCase()));
 const toys=new Map(Object.entries(base.toys).map(([id,t])=>[t[0].toLowerCase(),+id]));
 const encoder=new TextEncoder();
 function dependencies(row,ini,shapes,table){
  const vars=new Map([...Object.entries(ini.variables),...parse(table,true)]);
  const colors=new Set(Object.keys(ini.colors).filter(x=>ini.colors[x]).map(x=>x.toLowerCase()));
  const active=new Set(),checked=new Set();
  function inspect(text){
   for(const [,key] of text.matchAll(/@([^@]+)@/g)){
    if(!vars.get(key))throw Error('Missing variable @'+key+'@.');
    if(active.has(key))throw Error('Circular reference to @'+key+'@.');
    if(checked.has(key))continue;
    active.add(key);
    inspect(vars.get(key));
    active.delete(key);
    checked.add(key);
   }
   for(const word of text.replace(/@[^@]+@/g,'').split(/[\s/,]+/)){
    const lower=word.toLowerCase();
    if(/^SHP.+/i.test(word)&&!shapes.has(lower.slice(3)))throw Error('Check shape '+word.slice(3)+'. Include DirectOutputShapes.xml.');
    if(!colors.has(lower)&&(palette.has(lower)||/^[CLS]/.test(word)&&palette.has(lower.slice(1))))
     throw Error('Missing cabinet color '+word+'.');
   }
  }
  inspect(row);
 }
 async function prepare(files,settings={}){
  let cabinet=null,shapes=new Set(),total=0;
  const inputs=[],seen=new Set(),layouts=new Map();
  for(const f of files){
   if(/\.json$/i.test(f.name)){
    if(cabinet)throw Error('Choose one matching cabinet JSON.');
    const obj=JSON.parse(new TextDecoder().decode(f.bytes));
    cabinet=obj.format==='dof-studio-1'?obj.project:obj;
    if(!(obj.format==='dof-studio-1'||obj.type==='cabinet')||!Array.isArray(cabinet.devices))throw Error('Choose a cabinet export or Studio project.');
    continue;
   }
   for(const file of /\.zip$/i.test(f.name)?await importer.unzip(f.bytes,true):[f]){
    total+=file.bytes.length;
    if(total>96*1024**2)throw Error('Controller files exceed 96 MiB.');
    if(/^DirectOutputShapes\.xml$/i.test(file.name)){
     shapes=new Set([...new TextDecoder().decode(file.bytes).matchAll(/<Name>\s*([^<]+)<\/Name>/gi)].map(m=>m[1].trim().toLowerCase()));
    }else inputs.push(file);
   }
  }
  if(!inputs.length)throw Error('Choose labeled controller INIs or a DOF ZIP.');
  const boards=[],needed=new Set();
  for(const {name,bytes} of inputs){
   try{
    const ini=importer.parseIni({name,bytes}),id=ini.id;
    const variant=id+'/'+ini.noFeedback;
    if(seen.has(variant))throw Error('Duplicate controller file.');
    seen.add(variant);
    if(!ini.capacity)throw Error('Unknown controller '+id+'.');
    const signature=JSON.stringify(ini.labels);
    if(layouts.has(id)&&layouts.get(id)!==signature)throw Error('Normal and no-feedback ports differ.');
    layouts.set(id,signature);
    const matches=cabinet?.devices.filter(d=>+d.controller_id===id);
    if(cabinet&&matches.length!==1)throw Error('No unique matching controller in cabinet JSON.');
    const assignments={};
    const p={variables:{...base.defaults,...settings,...cabinet?.variables},mx:cabinet?.mx||[],combos:cabinet?.combos||{},templates:[],overrides:{}};
    const supplied=matches?.[0]?.assignments;
    if(cabinet&&!supplied)throw Error('Missing cabinet assignments.');
    if(supplied)for(const [port,k] of Object.entries(supplied)){
     if(!+k)continue;
     if(engine.label(p,k).trim().toLowerCase()!==ini.labels[port-1]?.toLowerCase())throw Error('Cabinet port '+port+' does not match the INI.');
     assignments[port]=+k;
    }
    ini.labels.forEach((label,i)=>{
     if(!label)return;
     const toy=supplied?assignments[i+1]:toys.get(label.toLowerCase());
     if(!toy)throw Error('Unknown output "'+label+'" at port '+(i+1)+'. Include matching cabinet JSON for combinations.');
     assignments[i+1]=toy;
    });
    const d={controller_id:id,outputs:ini.capacity,name:ini.name,assignments};
    p.devices=[d];
    const used=Object.values(assignments).flatMap(k=>p.combos[k]?.toys||[k]).map(Number);
    const active=k=>used.includes(k)&&!engine.mutedToy(k,ini.noFeedback);
    if(active(14)&&games.some(g=>g.rules[14])&&engine.knockerDuration(p)==null){
     if(settings.knocker_duration==null)needed.add('knocker_duration');
     else p.mx=[...p.mx,{...engine.durations.Knocker,default:settings.knocker_duration}];
    }
    const errors=engine.validate(p);
    if(errors.length)throw Error(errors[0]);
    for(const [k,keys] of [[15,['shaker_min','shaker_max']],[32,['fan_min','fan_max']],[19,['strobe_intensity']]]){
     if(active(k))for(const key of keys)if(cabinet?.variables?.[key]==null&&settings[key]==null)needed.add(key);
    }
    if(!cabinet){
     for(const [prefix,k] of [['C','alpha_rgb_channel'],['L','alpha_rgb_mx_channel'],['S','alpha_strobe_mx_channel']]){
      const pair=Object.entries(ini.colors).find(([x,v])=>x.startsWith(prefix)&&ini.colors[x.slice(1)]?.slice(0,7)===v.slice(0,7)&&/^#[\da-f]{8}$/i.test(v));
      if(pair)p.variables[k]=pair[1].slice(-2).toUpperCase();
     }
    }
    const index=indexDofIni(bytes,targets),{ports}=engine.portLayout(p,d);
    // VPX libDOF skips the whole ROM list without this section, including mono rows.
    if(!index.sections.has('[colors dof]'))throw Error('Missing [Colors DOF]. Use the complete original INI so VPX can find the game rules.');
    // One RGB expression can occupy three physical ports or contain three
    // comma-separated channel rules. Keep the grouping from the renderer.
    const wiring=Object.entries(assignments).map(([port,k])=>({
     first:+port,last:+port+engine.width(k,p)-1,label:ini.labels[port-1]
    }));
    const rows=games.flatMap(g=>{
     const cells=engine.renderCells(p,ports,g.slug,ini.noFeedback);
     const value=cells.join(','),outputs=cells.filter((_,i)=>ports[i]);
     let issue='';
     try{dependencies(value,ini,shapes,g.rules[65]||'')}catch(e){issue=e.message}
     return previewDofRows(index,g,value).map(r=>({...r,key:name+'/'+r.rom,slug:g.slug,issue,outputs}));
    });
    boards.push({name,bytes,index,ini,rows,assignments,wiring});
   }catch(e){throw Error(name+' — '+e.message)}
  }
  return {boards,needed:[...needed],choices:{knocker_duration:base.choices[engine.durations.Knocker.choice]},mixed:new Set(boards.map(b=>b.ini.version)).size>1};
 }
 function apply(plan,selected=new Set(games.map(g=>g.slug)),replace=new Set()){
  if(plan.needed.length)throw Error('Confirm cabinet limits first.');
  const output=new Map();
  for(const board of plan.boards){
   const {bytes,index,rows,name}=board;
   const edits=[],add=[],vars=[];
   for(const r of rows){
    if(!selected.has(r.slug)||r.state==='same'||r.state==='conflict'&&!replace.has(r.key))continue;
    if(r.issue)throw Error(name+' / '+r.rom+' — '+r.issue);
    for(const [old,line,extra] of [[r.old,r.line,add],[r.vars,r.table,vars]]){
     if(!old){if(line)extra.push(line);continue}
     if(old.line!==line)edits.push({from:old.from,end:old.end,text:line});
    }
   }
   const config=index.sections.get('[config dof]'),tv=index.sections.get('[tablevariables]');
   function insert(pos,lines){
    if(!lines.length)return;
    const sep=pos!==index.start&&![10,13].includes(bytes[pos-1])?index.eol:'';
    edits.push({from:pos,end:pos,text:sep+lines.join(index.eol)+index.eol});
   }
   if(vars.length&&!tv)vars.unshift('[TableVariables]');
   insert(tv?tv.end:config.from,vars);
   insert(config.end,add);
   if(!edits.length)continue;
   let pos=0,size=0;
   const chunks=[],undo=[];
   for(const e of edits.sort((a,b)=>a.from-b.from)){
    if(/[^\x20-\x7e\r\n]/.test(e.text))throw Error('Use ASCII for new DOF rules.');
    const data=encoder.encode(e.text);
    const before=bytes.subarray(pos,e.from);
    size+=before.length;
    undo.push({from:size,length:data.length,old:bytes.slice(e.from,e.end)});
    chunks.push(before,data);
    size+=data.length;pos=e.end;
   }
   const result=new Uint8Array(size+bytes.length-pos);
   pos=0;
   for(const chunk of chunks){result.set(chunk,pos);pos+=chunk.length}
   result.set(bytes.subarray(bytes.length-(result.length-pos)),pos);
   output.set(name,{bytes:result,undo});
  }
  return output;
 }
 return {prepare,apply,games};
}
if(typeof module!=='undefined')module.exports.dofPatcher=dofPatcher;
