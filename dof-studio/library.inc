const checks=registry(base);
const {stableId}=checks;
function records(project){
 const local=project.records||[];
 if(!local.length)return base.records;
 // A previously saved draft can become a published game between visits.
 // Keep the local rules and stable IDs without claiming the same ROM twice.
 const ids=new Set(local.filter(r=>r.rules).flatMap(r=>[r.rom,...r.aliases]).map(id=>id.toLowerCase()));
 const published=base.records.filter(r=>!local.some(x=>x.format===r.format&&
  (x.slug===r.slug||x.name.toLowerCase()===r.name.toLowerCase()))&&!(r.rules&&ids.has(r.rom.toLowerCase())));
 return [...published.map(r=>r.aliases?.some(a=>ids.has(a.toLowerCase()))?
  {...r,aliases:r.aliases.filter(a=>!ids.has(a.toLowerCase()))}:r),...local];
}
function rebuild(project){
 db=checks.materialize(records(project));
 tables=db.tables;engine=createEngine(db);
 if(!tables.some(t=>t.id==focusTable))focusTable=tables[0].id;
}
let pending;
const slugify=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
function community(){
 const list=records(p);
 main.innerHTML=section('Community library','Games and wiring profiles',btn('newGame','New game','add','primary'))+
 '<div class="panel pad stack"><h2>Contribute a file</h2><p>Review the JSON before sharing. Only the selected contribution is exported.</p><div class="flex">'+btn('profileForm','Create wiring profile','ports')+btn('import','Import a contribution','import')+'</div></div>'+
 ['Additional games','Wiring profiles'].map((title,i)=>'<section class="panel"><div class="row"><h2>'+title+'</h2></div>'+list.map((r,j)=>{
  if(!!r.rules!==!i)return '';
  const id=stableId(r.slug);
  const file=esc(r.slug)+'.json';
  const source=base.records.some(x=>x.format===r.format&&x.slug===r.slug)&&!p.records?.includes(r)?'<a target="_blank" rel="noreferrer" href="https://github.com/Kiki-pinball/kiki-dof/blob/main/database/'+(i?'profiles':'tables')+'/'+file+'">'+file+'</a>':file;
  return '<div class="row"><div><b>'+esc(r.name)+'</b><p>'+esc(r.rom||r.controllers.length+' controllers')+' · '+source+'</p></div><div class="flex">'+(i?btn('loadWiring','Use profile','','',j):btn('table','Edit rules','edit','',id))+btn('share','Review JSON','export','',j)+'</div></div>';
 }).join('')+'</section>').join('')+
 '<p>After reviewing a game, save its rules in the editor and return here to export it. Drafts and edits stay in your project.</p>';
}
function inspectRecord(record,mode){
 checks.verify(record);
 if(mode==='add')checks.validate([...records(p),record]);
 pending=record;
 const target=record.rules?'database/tables/':'database/profiles/';
 dialog(mode==='add'?'Add to this project':'Review contribution','<p>'+target+esc(record.slug)+'.json</p><pre>'+esc(JSON.stringify(record,null,2))+'</pre>'+warn('Check all expressions and port numbers. Sharing this file does not include unrelated project data.')+
 end(mode==='add'?'addRecord':'downloadRecord',mode==='add'?'Add to project':'Download JSON'));
}
function recordAction(a,n){
 const list=records(p),r=list[n],val=id=>el(id).value.trim();
 switch(a){
 case 'newGame':dialog('New game','<div class="stack">'+input('gName','Game title')+input('gRom','Primary ROM or game ID')+input('gAlias','Aliases separated by commas')+input('gSlug','Filename without .json (optional)')+'</div>'+end('draftGame','Review game'));break;
 case 'draftGame':inspectRecord({format:'dof-game-1',slug:val('gSlug')||slugify(val('gName')),name:val('gName'),rom:val('gRom'),aliases:val('gAlias').split(',').map(s=>s.trim()).filter(Boolean),rules:{}},'add');break;
 case 'profileForm':dialog('Create a wiring profile',input('gName','Public profile name')+input('gSlug','Filename without .json (optional)')+warn('Only current controller numbers and standard toy assignments are included. Motor settings, private rules and templates are excluded.')+end('draftProfile','Review profile'));break;
 case 'draftProfile':inspectRecord({format:'dof-profile-1',name:val('gName'),slug:val('gSlug')||slugify(val('gName')),controllers:p.devices.filter(count).map(d=>({id:d.controller_id,ports:{...d.assignments}}))},'add');break;
 case 'addRecord':{
  const next={...p,records:[...(p.records||[]),pending]};
  rebuild(next);p=next;persist();go('community');if(pending.rules)editTable(stableId(pending.slug));break;
 }
 case 'loadWiring':review({...structuredClone(p),devices:checks.toDevices(r)},['This replaces the wiring only. Check your current variables against the new layout.']);break;
 case 'share':{
  const out=structuredClone(r);
  if(out.rules){
   Object.assign(out.rules,p.overrides[stableId(r.slug)]||{});
   for(const k of Object.keys(out.rules))if(!out.rules[k])delete out.rules[k];
   if(!Object.keys(out.rules).length)throw Error('Save at least one toy rule first.');
  }
  inspectRecord(out,'share');break;
 }
 case 'downloadRecord':jsonFile(pending.slug,pending);modal.close();break;
 }
}
rebuild(p);
