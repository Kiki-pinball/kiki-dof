// Local, read-only profile importer. No web requests or cabinet access.
function dofImporter(catalog) {
  const devices=catalog.devices, toys=catalog.toys;
  const names=new Map(Object.entries(toys).map(([k,[name]])=>[name.trim().toLowerCase(),k]));
  const requireOK=(ok,msg)=>{if(!ok)throw Error(msg)};
  const fileRE=/^(?:directoutputconfig|ledcontrol)(\d*)(\.nofeedback)?\.ini$/i;
  const base=s=>s.split(/[\\/]/).pop();
  const decode=b=>{try{return new TextDecoder('utf-8',{fatal:true}).decode(b)}catch{return new TextDecoder('windows-1252').decode(b)}};
  const table=Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
  function crc32(b){let n=-1;for(const v of b)n=(n>>>8)^table[(n^v)&255];return (~n)>>>0}
  async function unzip(b,includeShapes=false) {
    const d=new DataView(b.buffer,b.byteOffset,b.byteLength);
    const u16=p=>d.getUint16(p,true),u32=p=>d.getUint32(p,true);
    requireOK(b.length>=22,'Truncated ZIP.');
    let p=b.length-22;
    while(p>=Math.max(0,b.length-65557)&&!(u32(p)===0x06054b50&&p+22+u16(p+20)===b.length))p--;
    requireOK(p>=0&&u32(p)===0x06054b50&&u16(p+4)===0&&u16(p+6)===0,'Expected a standard single ZIP.');
    const count=u16(p+10), out=[];
    requireOK(count<=1024,'Too many ZIP entries.');
    p=u32(p+16);let total=0;
    for(let i=0;i<count;i++){
      requireOK(u32(p)===0x02014b50,'Invalid ZIP directory.');
      const flags=u16(p+8),method=u16(p+10),crc=u32(p+16),size=u32(p+20),expected=u32(p+24),nl=u16(p+28),at=u32(p+42);
      const name=base(decode(b.subarray(p+46,p+46+nl)));
      p+=46+nl+u16(p+30)+u16(p+32);
      if(!fileRE.test(name)&&!(includeShapes&&/^DirectOutputShapes\.xml$/i.test(name)))continue;
      requireOK(!(flags&1)&&[0,8].includes(method)&&u32(at)===0x04034b50,'Unsupported ZIP entry.');
      total+=expected;requireOK(expected<=32*1024**2&&total<=96*1024**2,'ZIP exceeds import limit.');
      const start=at+30+u16(at+26)+u16(at+28);
      requireOK(start+size<=b.length,'Truncated ZIP.');
      let data=b.subarray(start,start+size);
      if(method===8){
        const rd=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
        data=new Uint8Array(expected);let n=0;
        while(true){const r=await rd.read();if(r.done)break;if(n+r.value.length>expected){await rd.cancel();throw Error('Invalid ZIP size.')}data.set(r.value,n);n+=r.value.length}
        requireOK(n===expected,'Truncated INI.');
      }
      requireOK(data.length===expected&&crc32(data)===crc,'INI checksum mismatch.');
      out.push({name,bytes:data});
    }
    requireOK(out.length,'No DirectOutput INI files in ZIP.');
    return out;
  }
  function header(s) {
    const labels=[];let i=0;
    while(i<s.length){
      const m=/^\s*"((?:[^"]|"")*)"\s*(,|$)/.exec(s.slice(i));
      requireOK(m,'Unexpected INI port labels. Use the original cabinet export.');
      labels.push(m[1].replace(/""/g,'"').trim());i+=m[0].length;
    }
    requireOK(labels.shift()?.toLowerCase()==='rom','Missing ROM column.');
    return labels;
  }
  function parseIni(file){
    const m=base(file.name).match(fileRE);
    requireOK(m,'Unsupported INI filename. Keep original names.');
    const text=decode(file.bytes);
    const sections={};let section='';
    for (const line of text.split(/[\r\n]+/)){
      if(/^\[.+\]\s*$/.test(line)){section=line.trim().toLowerCase();continue}
      if(section==='[config dof]'){
        if(!line.trim())continue;
        requireOK(line.trim().startsWith('#'),'No labeled header. Port assignments cannot be inferred safely.');
        sections.labels=header(line.trim().slice(1));break;
      }
      if(section==='[tablevariables]'&&line.includes(',')&&!line.trimStart().startsWith('#')){
        const i=line.indexOf(',');
        (sections[section]??=Object.create(null))[line.slice(0,i).trim()]=line.slice(i+1).trim();
      }
      if(['[variables dof]','[version]','[colors dof]'].includes(section)&&line.includes('=')){
        const i=line.indexOf('=');
        (sections[section]??=Object.create(null))[line.slice(0,i).trim()]=line.slice(i+1).trim();
      }
    }
    requireOK(sections.labels,'Missing [Config DOF] port header.');
    const id=Number(m[1]||1);
    return {id,name:devices[id]?.[0]||'Controller '+id,capacity:devices[id]?.[1]||null,labels:sections.labels,
      noFeedback:!!m[2],version:sections['[version]']?.version||null,variables:sections['[variables dof]']||{},tableVariables:sections['[tablevariables]'],colors:sections['[colors dof]']||{}};
  }
  function fromJson(obj){
    if(obj.type==='cabinet'&&Array.isArray(obj.devices))return obj;
    if(obj.controller&&obj.ports)return {type:'device',devices:[{controller_id:obj.controller,assignments:obj.ports}]};
    if(obj.type==='table_config'&&obj.config&&obj.table)return {type:'table',devices:[],table:obj};
    if(obj.type==='table_config_all'&&obj.configs&&typeof obj.configs==='object')return {type:'tables',devices:[],tables:obj.configs};
    throw Error('Select a cabinet, device, or table export.');
  }
  async function read(files,onIni){
    let size=0,expanded=0;
    const result={format:'kiki-dof-import-v1',sources:[],devices:[],tables:[],warnings:[]};
    const warnings=new Set(),byId=new Map(),inis=new Map(),native=[];
    const warn=m=>warnings.add(m);
    function assignment(port,id,original,combos={}){
      const item=toys[id],combo=Object.hasOwn(combos,id)?combos[id]:null;
      const label=item?.[0]||combo?.name||original||('Unknown '+id);
      if(!item&&!combo)warn('Unresolved assignment “'+label+'”. Check the cabinet export for combined toys.');
      return {port,toyId:id==null?null:Number(id),label,category:item?.[1]||(combo?'Combination':'Unknown')};
    }
    function addDevice(d){
      requireOK(Number.isSafeInteger(d.id)&&d.id>0,'Invalid controller number.');
      requireOK(!byId.has(d.id),'Duplicate controller '+d.id+'. Import one cabinet at a time.');
      if(!devices[d.id])warn('Controller '+d.id+' is outside the tested catalog. Verify its identity.');
      const occupied=new Set();
      for(const p of d.assignments){
        requireOK(Number.isInteger(p.port)&&p.port>0&&(!d.capacity||p.port<=d.capacity),'Port outside the controller range.');
        requireOK(!occupied.has(p.port),'Duplicate port on controller '+d.id+'.');
        occupied.add(p.port);
      }
      byId.set(d.id,d);result.devices.push(d);
    }
    for(const file of files){
      const name=base(file.name),b=file.bytes;
      size+=b.length;requireOK(size<=96*1024**2,'Input exceeds 96 MiB.');
      result.sources.push(name);
      if(/\.json$/i.test(name)){
        const obj=JSON.parse(decode(b));
        requireOK(!/"(?:api_?key|token|password|secret|session|email)"\s*:/i.test(JSON.stringify(obj)),'Export contains account fields. Use a clean configuration export.');
        if(obj.format==='kiki-dof-import-v1'){
          requireOK(files.length===1,'Open a saved profile separately.');
          for(const key of ['devices','tables','sources','warnings'])requireOK(Array.isArray(obj[key]),'Incomplete migration profile.');
          for(const d of obj.devices){
            requireOK(Array.isArray(d.assignments)&&['cabinet','device','ini'].includes(d.source),'Invalid profile controller.');
            addDevice(d);
          }
          obj.warnings=[...new Set([...obj.warnings,...warnings])];
          return obj;
        }
        native.push(fromJson(obj));continue;
      }
      const items=/\.zip$/i.test(name)?await unzip(b):[file];
      for(const item of items){
        expanded+=item.bytes.length;requireOK(expanded<=96*1024**2,'Combined INIs exceed 96 MiB.');
        const ini=parseIni(item);
        const pair=inis.get(ini.id)||{},k=ini.noFeedback?'muted':'normal';
        requireOK(!pair[k],'Duplicate INI for controller '+ini.id+'. Select one setup.');
        pair[k]=ini;inis.set(ini.id,pair);
        onIni?.(ini.id,ini.noFeedback,item.bytes);
      }
    }
    requireOK(native.filter(x=>x.type==='cabinet').length<=1,'Select only one cabinet.');
    for(const n of native){
      if(n.type==='table'){result.tables.push(n.table);continue}
      if(n.type==='tables'){
        for(const [key,value] of Object.entries(n.tables)){
          result.tables.push(Array.isArray(n.tables)?value:{exportKey:key,value});
        }
        if(!Object.keys(n.tables).length)warn('Empty bulk export. Only modified tables are included.');
        else warn('Bulk table entries retained for review. Confirm personal overrides before migration.');
        continue;
      }
      if(n.type==='cabinet'){
        const {devices:controllers,...settings}=n;
        result.cabinet=settings;
        if(!controllers.length)warn('No controllers in this cabinet.');
      } else warn('Device exports omit cabinet-wide settings.');
      for(const d of n.devices){
        const id=Number(d.controller_id);
        requireOK(d.assignments&&typeof d.assignments==='object','Invalid device assignments.');
        const list=Object.entries(d.assignments).filter(([,id])=>Number(id)!==0).map(([p,id])=>{
          requireOK(Number.isSafeInteger(+id)&&+id>0,'Invalid toy ID.');
          return assignment(+p,+id,null,n.combos||{});
        });
        addDevice({id,name:d.name||devices[id]?.[0]||'Controller '+id,capacity:d.outputs||devices[id]?.[1]||null,source:n.type,assignments:list});
      }
    }
    const versions=new Set();
    for(const [id,pair] of inis){
      const ini=pair.normal||pair.muted;
      if(!pair.normal)warn('Only no-feedback output for controller '+id+'. Verify muted assignments.');
      if(pair.normal&&pair.muted&&JSON.stringify(pair.normal.labels)!==JSON.stringify(pair.muted.labels))warn('No-feedback labels differ on controller '+id+'.');
      for(const variant of Object.values(pair))if(variant.version)versions.add(variant.version);
      const found=byId.get(id);
      if(found){
        const spot=new Map(found.assignments.map(p=>[p.port,p.label]));
        if(ini.labels.some((v,i)=>v!==(spot.get(i+1)||''))||found.assignments.some(a=>ini.labels[a.port-1]!==a.label))warn('Controller '+id+' differs between JSON and INI. Retained JSON.');
      } else {
        warn('INI labels recover the output layout. Check the physical controller, combinations, templates and personal overrides against the original setup.');
        const assignments=ini.labels.flatMap((v,i)=>v?[assignment(i+1,names.get(v.toLowerCase()),v)]:[]);
        addDevice({id,name:ini.name,capacity:ini.capacity,source:'ini',assignments});
      }
      const device=byId.get(id);
      device.ini={version:ini.version,noFeedbackFile:!!pair.muted,labels:ini.labels,variables:ini.variables,tableVariables:ini.tableVariables,colors:ini.colors};
    }
    if(versions.size>1)warn('Mixed revisions. Check that the files belong together.');
    requireOK(result.sources.length>0,'Choose files first.');
    result.warnings=[...warnings];result.devices.sort((a,b)=>a.id-b.id);
    return result;
  }
  return {read,unzip,parseIni};
}
if(typeof module!=='undefined')module.exports=dofImporter;
