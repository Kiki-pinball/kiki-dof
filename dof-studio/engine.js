'use strict';
function createEngine(db) {
  const {toys,devices,rules,order}=db;
  const parseVariables=typeof module!=='undefined'?require('./records.js').parseVariables:parseDofVariables;
  const durations=Object.fromEntries(['Chime','Knocker','Bell'].map((name,i)=>[name,{variable_id:29+i,type_id:14,choice:1,default:60}]));
  const matches=(entry,field)=>entry.variable_id==field.variable_id&&entry.type_id==field.type_id;
  const knockerDuration=p=>p.mx.find(m=>matches(m,durations.Knocker))?.default;
  const defaults=parseVariables(db.variables.join('\n'));
  function customVariables(text=''){
    const custom=parseVariables(text);
    for(const name of custom.keys())if(defaults.has(name))
      throw Error('@'+name+'@ is a built-in variable. Use its cabinet setting or a table override.');
    return custom;
  }
  const names=new Map(Object.entries(toys).map(([k,t])=>[t[0].toLowerCase(),k]));
  const roms=new Map(),tables=new Map();
  for(const t of db.tables) {
    tables.set(String(t.id),t);
    for(const r of [t.rom,...t.aliases])roms.set(r,String(t.id));
  }
  const width=(id,p)=>toys[p?.combos?.[id]?.toys?.[0]??id]?.[1].startsWith('RGB')?3:1;
  const mutedToy=(id,noFeedback)=>noFeedback&&toys[id][1]==='Mono';
  const label=(p,id)=>toys[id]?.[0]||p.combos?.[id]?.name||('Unknown toy '+id);
  const file=(id,muted=false)=>'directoutputconfig'+(+id===1?'':id)+(muted?'.nofeedback':'')+'.ini';
  const cr='\r\n';
  function validate(p) {
    const errors=[],seen=new Set(),v=p.variables;
    try{customVariables(p.customVariables)}catch(e){errors.push(e.message)}
    let count=0;
    for(const d of p.devices){
      const id=d.controller_id;
      if(!Number.isSafeInteger(id)||id<=0||!devices[id]||seen.has(id)||devices[id]?.[1]!==d.outputs)
        errors.push('Check the controller number and capacity of '+d.name+'.');
      seen.add(id);
      let last=0;
      for(const [port,k] of Object.entries(d.assignments)){
        count++;
        if(!Number.isInteger(+port)||+port<=last||+port+width(k,p)-1>d.outputs)
          errors.push(d.name+' • Port '+port+' overlaps another assignment or is out of range.');
        if(k==65||(!toys[k]&&!p.combos?.[k]))errors.push(d.name+' • Resolve port '+port+' before generating.');
        last=+port+width(k,p)-1;
      }
    }
    if(!count)errors.push('Assign at least one port.');
    for(const [k,c] of Object.entries(p.combos||{})){
      if(!/^[1-9]\d*$/.test(k)||toys[k]||!c.name||/[",\r\n]/.test(c.name)||!Array.isArray(c.toys)||!c.toys.length||c.toys.some(x=>!toys[x]||width(x)!==width(k,p)||x==65))
        errors.push('Use a named combination of either mono or three-channel toys. Check '+c.name+'.');
    }
    for(const n of ['fan','shaker'])if(+v[n+'_min']>+v[n+'_max'])errors.push('Check '+n+' minimum and maximum.');
    for(const [k,x] of Object.entries(db.defaults)){
      const value=v[k];
      if(typeof x==='number'&&(!Number.isInteger(value)||value<0||value>(k.endsWith('duration')?300:48)))errors.push('Invalid '+k);
      if(typeof x==='string'&&!/^[0-9a-f]{2}$/i.test(value))errors.push('Invalid brightness value.');
    }
    for(const x of p.mx){
      const field=db.mapping.find(m=>matches(x,m))||Object.values(durations).find(m=>matches(x,m));
      if(!field||!db.choices[field.choice].some(([id])=>id==x.default))errors.push('Check MX setting '+x.variable_id+'.');
    }
    for(const [id,entries] of Object.entries(p.overrides)){
      if(!tables.has(id))errors.push('Unknown table '+id);
      for(const [k,x] of Object.entries(entries)){
        if(k==='65'&&x!==rules[id]?.[k]){
          try{parseVariables(x,true)}catch(e){errors.push('Table '+(tables.get(id)?.rom||id)+' - '+e.message)}
        }
        if(!toys[k]||typeof x!=='string'||/[\r\n,]/.test(x))errors.push('Review override '+id+' / '+k+'.');
      }
    }
    for(const t of p.templates){
      if(!t.is_active)continue;
      if(!toys[t.toy_id]||t.toy_id==65||(t.game_table_id&&!tables.has(String(t.game_table_id)))||!t.template||/[\r\n,]/.test(t.template)||
        [...t.template.matchAll(/\{\{([^{}]+)\}\}/g)].some(m=>!names.has(m[1].trim().toLowerCase()))) errors.push('Check template for '+label(p,t.toy_id)+'.');
    }
    return [...new Set(errors)];
  }
  function effective(p,id) {
    const raw=rules[id], changes={...p.overrides[id]};
    const get=k=>changes[k]??raw[k]??'';
    for(const t of p.templates){
      if(!t.is_active||(t.game_table_id&&t.game_table_id!=id)||(t.only_when_empty&&get(t.toy_id)))continue;
      let missing=false;
      const value=t.template.replace(/\{\{([^{}]+)\}\}/g,(_,token)=>{
        const part=get(names.get(token.trim().toLowerCase()));
        if(!part)missing=true;
        return part;
      });
      if(!missing||!t.require_all){
        // A repeated bare trigger following a timed version adds no second pulse.
        const parts=value.split('/').map(x=>x.trim()).filter(Boolean);
        changes[t.toy_id]=parts.filter((s,i)=>!parts.slice(0,i).some(v=>v===s||v.startsWith(s+' '))).join('/');
      }
    }
    return changes;
  }
  const colors=db.palette.split(cr).map(l=>l.split('='));
  const colorLookup=new Map(colors.map(([k])=>[k.toLowerCase(),k]));
  function cabinetVariables(p){
    const v=p.variables;
    const vars=new Map(defaults);
    vars.set('t',v.targets_duration+' I'+v.targets_intensity);
    vars.set('dt',v.drop_targets_duration+' I'+v.drop_targets_intensity);
    const groups=new Map();
    for(const m of db.mapping){
      const code=p.mx.find(e=>e.variable_id==m.variable_id&&e.type_id==m.type_id)?.default??m.default;
      const x=db.choices[m.choice].find(([i])=>i==code)[1];
      const name=db.mxVariables[m.variable_id];
      if(!vars.has(name))throw Error('Missing variable for '+m.group);
      if(!groups.has(name))groups.set(name,[]);
      groups.get(name).push(m.field==='Color'?(v.alpha_strobe_mx_channel==='FF'?'':'S')+x:m.field+x);
    }
    for(const [name,tokens] of groups)vars.set(name,tokens.join(' '));
    return vars;
  }
  function header(p){
    const v=p.variables,alpha={C:v.alpha_rgb_channel,L:v.alpha_rgb_mx_channel,S:v.alpha_strobe_mx_channel};
    let head='[version]'+cr+'version='+db.revision+cr+'mindofversion=0.8'+cr+cr+'[Colors DOF]'+cr;
    for(const [k,col] of colors){
      head+=k+'='+col+cr;
      for(const [prefix,a] of Object.entries(alpha))if(a!=='FF')head+=prefix+k+'='+col.slice(0,7)+a+cr;
    }
    const tv=new Map(db.tableVars.split(cr).filter(Boolean).map(l=>[l.split(',')[0],l]));
    for(const [id,values] of Object.entries(p.overrides)){
      if(!Object.hasOwn(values,65))continue;
      const t=tables.get(id);
      for(const r of [t.rom,...t.aliases])values[65]?tv.set(r,r+','+values[65]):tv.delete(r);
    }
    head+=cr+'[TableVariables]'+cr+[...tv.values()].join(cr)+cr+cr+'[Variables DOF]'+cr;
    const vars=[...customVariables(p.customVariables),...cabinetVariables(p)].map(([name,value])=>name+' = '+value);
    return head+vars.join(cr)+cr+cr+'[Config DOF]'+cr;
  }
  function expression(p,id,k,muted,changes){
    k=String(k);
    const combo=p.combos?.[k];
    if(combo){
      const parts=combo.toys.slice().reverse().map(t=>expression(p,id,t,muted,changes));
      if(width(k,p)===1)return parts.filter(x=>x!=='0').join('/')||'0';
      // A color expression consumes three outputs. Explicit RGB channels occupy three fields.
      const active=parts.filter(x=>x&&x!=='0'&&x!=='0,0,0');
      if(!active.length)return '0,0,0';
      if(!active.some(x=>x.includes(',')))return active.join('/');
      const channels=active.map(x=>x.split(','));
      if(channels.some(row=>row.length!==3))
        throw Error(combo.name+' uses both split channels and color rules for '+tables.get(String(id)).rom+'. Use one RGB format for this game.');
      return [0,1,2].map(i=>channels.map(row=>row[i]).filter(x=>x!=='0').join('/')||'0').join(',');
    }
    const rgb=width(k)===3, v=p.variables;
    const raw=(changes[k]??rules[id][k]??'');
    const edited=tables.get(String(id))?.community||Object.hasOwn(changes,k)&&raw!==(rules[id][k]??'');
    if(mutedToy(k,muted))return '0';
    let s=raw.trim().replace(/^\/+|\/+$/g,'');
    const known=edited?null:db.normalized[id]?.[k];
    if(!raw&&!known)return rgb?'0,0,0':'0';
    if(['1','2','3'].includes(k)){
      if(!edited)return (v.front_no_blink?known:db.buttons[id]?.[k])??s;
      if(v.front_no_blink)s=s.replace(/\s+(?:m|fu|fd)\d+\b/gi,'');
    }
    if(k==='14'){
      const dur=knockerDuration(p)??durations.Knocker.default;
      return known?known.replace(/ I60(?=\/|$)/g,' I'+dur):s.split('/').map(x=>x+' I'+dur).join('/');
    }
    if(k==='19'&&v.strobe_intensity!==48)return s.split('/').map(x=>x+' I'+v.strobe_intensity).join('/');
    if(k==='15'||k==='32'){
      const n=k==='15'?'shaker':'fan';
      return s.replace(/I(\d+)/g,(_,x)=>'I'+Math.max(v[n+'_min'],Math.min(v[n+'_max'],+x)));
    }
    if(!rgb)return s||'0';
    const mx=toys[k][1]==='RGB Addressable';
    const a=mx?(k==='82'?v.alpha_strobe_mx_channel:v.alpha_rgb_mx_channel):v.alpha_rgb_channel;
    const pref=mx?(k==='82'?'S':'L'):'C';
    if(!edited){
      const dim=db.dimmed[id]?.[k];
      if(a!=='FF'&&dim)return dim.replace(/(#[0-9a-f]{6})(B0|70|90)\b/gi,(_,hex)=>hex+a);
      return known??raw.trim();
    }
    if(/^@rgb(split|simple)@/i.test(s)){
      const split=/^@rgbsplit@/i.test(s);
      return s.replace(/^@rgb\w+@\s*/i,'').split('|').map(t=>t.trim()+(split?' nobool':'')).join(',');
    }
    if(a!=='FF'&&(mx||(+k>=20&&+k<=27)))s=s.replace(/(^|[\s/])([a-z_]+|#[0-9a-f]{6})(?=\s|\/|$)/ig,(_,sp,x)=>sp+(x[0]==='#'?x+a:colorLookup.has(x.toLowerCase())?pref+colorLookup.get(x.toLowerCase()):x));
    return s;
  }
  function portLayout(p,d){
    const labels=[],ports=[];
    let next=1;
    for(const [port,k] of Object.entries(d.assignments)){
      while(next<+port){ports.push(null);next++}
      labels[port-1]=label(p,k);
      ports.push(k);next=+port+width(k,p);
    }
    return {ports,labels};
  }
  function renderCells(p,ports,id,muted,changes=effective(p,id)){
    return ports.map(k=>k?expression(p,id,k,muted,changes):'0');
  }
  const renderRow=(...args)=>renderCells(...args).join(',');
  function render(p,d,muted=false,base=header(p),cache=new Map()){
    const {ports,labels}=portLayout(p,d);
    const lines=[base+'# "Rom",'+Array.from(labels,x=>'"'+(x||'')+'"').join(',')];
    const computed=new Map();
    for(const rom of order){
      const id=roms.get(rom);
      if(!cache.has(id))cache.set(id,effective(p,id));
      if(!computed.has(id))computed.set(id,renderRow(p,ports,id,muted,cache.get(id)));
      lines.push(rom+','+computed.get(id));
    }
    return lines.join(cr)+cr;
  }
  async function generate(p,step=()=>{}){
    const errors=validate(p);
    if(errors.length)throw Error(errors[0]);
    const result=new Map(),base=header(p),cache=new Map();
    for(const d of p.devices)if(Object.keys(d.assignments).length){
      for(const muted of p.variables.no_feedback?[false,true]:[false]){
        const n=file(d.controller_id,muted);
        await step(n);
        result.set(n,new TextEncoder().encode(render(p,d,muted,base,cache)));
      }
    }
    for(const [n,s] of Object.entries(db.assets))result.set(n,Uint8Array.from(atob(s),x=>x.charCodeAt(0)));
    return result;
  }
  return {durations,knockerDuration,width,mutedToy,label,file,validate,customVariables,cabinetVariables,expression,effective,portLayout,renderCells,renderRow,render,generate};
}
// Standard stored ZIP. Output is made in memory and never written to a DOF folder.
function makeZip(files){
  const table=Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
  const parts=[],directory=[];let offset=0,size=0;
  const u16=n=>[n&255,n>>>8&255],u32=n=>[...u16(n),...u16(n>>>16)];
  for(const [name,data] of files){
    const id=new TextEncoder().encode(name);
    let sum=-1;
    for(const b of data)sum=(sum>>>8)^table[(sum^b)&255];
    const info=[20,0,0,8,0,0,0,0,33,0,...u32(~sum),...u32(data.length),...u32(data.length),...u16(id.length),0,0];
    const local=new Uint8Array([80,75,3,4,...info,...id]);
    const record=new Uint8Array([80,75,1,2,20,0,...info,...Array(10).fill(0),...u32(offset),...id]);
    parts.push(local,data);directory.push(record);size+=record.length;offset+=local.length+data.length;
  }
  return new Blob([...parts,...directory,new Uint8Array([80,75,5,6,0,0,0,0,...u16(files.size),...u16(files.size),...u32(size),...u32(offset),0,0])],{type:'application/zip'});
}
if(typeof module!=='undefined')module.exports={createEngine,makeZip};
