// Shared by the offline browser editor and command-line review checks.
function registry(db) {
 const stableId=slug=>Array.from(slug).reduce((v,c)=>(Math.imul(v,31)+c.charCodeAt(0))>>>0,7)+100000;
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
 function exact(x,keys){
  check(object(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k)),'Unexpected or missing fields. Share only game or wiring data.');
 }
 function verify(r) {
  const game=r?.format==='dof-game-1';
  check(game||r?.format==='dof-profile-1','Unsupported contribution type.');
  exact(r,game?['format','name','slug','rom','aliases','rules']:['format','name','slug','controllers']);
  check(typeof r.name==='string'&&r.name.trim()===r.name&&r.name.length>0&&r.name.length<=96&&!/[\x00-\x1f]/.test(r.name),'Enter a display name of 1–96 characters.');
  check(typeof r.slug==='string'&&/^[a-z0-9]+(-[a-z0-9]+)*$/.test(r.slug)&&r.slug.length<=64&&!/^(con|prn|nul|aux|com\d|lpt\d)$/.test(r.slug),'Use a short filename with lowercase letters, numbers and internal hyphens.');
  if(game){
   check(!/^\d+$/.test(r.slug),'Use a filename with at least one letter. Numeric names identify existing games.');
   check(Array.isArray(r.aliases)&&r.aliases.length<=32,'Use up to 32 aliases.');
   const ids=new Set(db.order.map(x=>x.toLowerCase()));
   for(const k of [r.rom,...r.aliases]){
    check(typeof k==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(k),'Use a ROM identifier without spaces or punctuation other than . _ -');
    check(!ids.has(k.toLowerCase()),'Duplicate ROM or alias • '+k);ids.add(k.toLowerCase());
   }
   check(object(r.rules),'Expected a toy-to-rule mapping.');
   for(const [k,v] of Object.entries(r.rules)){
    check(/^[1-9]\d*$/.test(k)&&db.toys[k]&&k!=='65','Unsupported toy ID '+k);
    check(typeof v==='string'&&v.trim()&&v.length<=131072&&!/[,\x00-\x1f]/.test(v)&&!v.includes('{{')&&!/@allrgb@/i.test(v),'Use one nonempty rule per toy, without commas, templates or line breaks.');
    if(/^@rgb(split|simple)@/i.test(v))check(db.toys[k][1].startsWith('RGB')&&v.split('|').length===3,'Split RGB rules need three channels on an RGB toy.');
   }
  }else{
   check(Array.isArray(r.controllers)&&r.controllers.length>0,'Add at least one wired controller.');
   const ids=new Set();
   for(const c of r.controllers){
    exact(c,['id','ports']);
    check(Number.isInteger(c.id)&&db.devices[c.id]&&!ids.has(c.id),'Invalid or repeated controller.');ids.add(c.id);
    check(object(c.ports)&&Object.keys(c.ports).length,'Omit empty controllers.');
    let last=0;
    for(const [port,k] of Object.entries(c.ports)){
     check(Number.isInteger(k)&&db.toys[k]&&k!==65,'Use standard toys. Combinations and unresolved assignments cannot be shared.');
     check(/^[1-9]\d*$/.test(port)&&+port>last,'Overlapping or invalid port '+port);
     last=+port+(db.toys[k][1].startsWith('RGB')?2:0);
     check(last<=db.devices[c.id][1],'Assignment exceeds controller capacity.');
    }
   }
  }
  return r;
 }
 function validate(records){
  const roms=new Set(),files=new Set(),names=new Set(db.tables.map(t=>'dof-game-1/'+t.display.toLowerCase()));
  for(const r of records){
   verify(r);
   const key=r.format+'/'+r.slug,name=r.format+'/'+r.name.toLowerCase();
   check(!files.has(key)&&!names.has(name),'Duplicate filename or display name.');files.add(key);names.add(name);
   if(r.rules)for(const id of [r.rom,...r.aliases]){
    check(!roms.has(id.toLowerCase()),'Duplicate ROM or alias • '+id);roms.add(id.toLowerCase());
   }
  }
 }
 const toDevices=r=>r.controllers.map(({id,ports})=>({controller_id:id,outputs:db.devices[id][1],name:db.devices[id][0],assignments:{...ports}}));
 // Both the browser and command-line generator use the same game IDs and mappings.
 function materialize(records=db.records){
  validate(records);
  const next={...db,tables:db.tables.slice(),order:db.order.slice(),rules:{...db.rules},assets:{...db.assets}};
  const games=records.filter(r=>r.rules);
  if(!games.length)return next;
  const mapping='tablemappings.xml';
  const bytes=Uint8Array.from(atob(db.assets[mapping]),c=>c.charCodeAt(0));
  let xml=new TextDecoder().decode(bytes).split('</TableNameMappings>')[0];
  for(const r of games){
   const id=stableId(r.slug);
   check(!next.rules[id],'ID collision. Choose a different filename.');
   next.tables.push({id,display:r.name,rom:r.rom,aliases:r.aliases,community:true});
   next.order.push(r.rom,...r.aliases);
   next.rules[id]=r.rules;
   const title=r.name.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
   xml+='<Mapping><TableName>'+title+'</TableName><RomName>'+r.rom+'</RomName></Mapping>\r\n';
  }
  const result=new TextEncoder().encode(xml+'</TableNameMappings>\r\n');
  let str='';
  for(let i=0;i<result.length;i+=8192)str+=String.fromCharCode(...result.subarray(i,i+8192));
  next.assets[mapping]=btoa(str);
  return next;
 }
 return {verify,validate,toDevices,stableId,materialize};
}
if(typeof module!=='undefined')module.exports=registry;
