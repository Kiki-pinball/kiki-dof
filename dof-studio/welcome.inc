const welcome=el('welcome'),layout=el('layout');
const brand=welcome.querySelector('.logo');
layout.querySelector('.logo').innerHTML=brand.innerHTML;
let started=saved;
function replacementNotice(){
 return started?warn('This replaces your current setup.'):'';
}
function backupButton(){
 return started?btn('save','Save current','save'):'';
}
function useProject(next){
 rebuild(next);
 p=next;candidate=null;device=0;started=true;persist();
 if(!welcome.hidden){cabinetMenu();return}
 go('ports');
 if(!active())newDevice();
 else if(!saved&&!writing)say('Save a project file before closing.');
}
function importGuide(){
 const html='<div class="stack">'+
  '<p>Choose cabinet JSON and ZIP.</p>'+
  '<div id="dropFiles">'+btn('chooseFiles','Choose files','import','primary')+
  '<small>or drop here</small></div>'+
  '<details><summary>Other files</summary>'+
  '<p><b>Existing cabinet</b> — Include separate table and template exports for personal edits. Imported templates start off.</p>'+
  '<p><b>ZIP or INI only</b> — Labeled files recover port assignments. Check combinations, settings and rules manually.</p>'+
  '<p><b>Saved Kiki project</b> — Open the project JSON by itself.</p></details>'+
  '<small>'+(player?'Only the confirmed setup saves for '+esc(player.username)+'.':'Files stay local.')+'</small></div>';
 if(welcome.hidden)dialog('Import my setup',html);
 else step('Import setup',html,home);
 const drop=el('dropFiles');
 drop.ondragover=e=>{e.preventDefault();drop.classList.add('active')};
 drop.ondragleave=()=>drop.classList.remove('active');
 drop.ondrop=e=>{e.preventDefault();drop.classList.remove('active');readSelection([...e.dataTransfer.files])};
}
async function readSelection(files){
 if(!files.length)return;
 if(el('dropFiles')?.dataset.patch)return patchFiles(files);
 dialog('Checking files','<p role="status">Reading your setup…</p>');
 const panel=el('msg');
 try{
  await importFiles(files,()=>modal.open&&el('msg')===panel);
 }catch(e){
  if(modal.open&&el('msg')===panel){
   modal.close();
   importGuide();
   const message=e instanceof SyntaxError?'Choose a valid JSON export.':e.message;
   if(welcome.hidden)say(message);
   else el('stepError').textContent=message;
  }
 }
}
function compareInputs(x,originals){
 if(!originals.size)return '';
 const check=createEngine(checks.materialize(records(x)));
 if(check.validate(x).length)return warn('Resolve the setup issues before comparing INI files.');
 const total=originals.size,differences=[];
 let matching=0;
 const enc=new TextEncoder(),cache=new Map();
 for(const d of x.devices.filter(count)){
  for(const muted of x.variables.no_feedback?[false,true]:[false]){
   const name=check.file(d.controller_id,muted),original=originals.get(name);
   if(!original)continue;
   const generated=enc.encode(check.render(x,d,muted,undefined,cache));
   if(original.length===generated.length&&original.every((v,i)=>v===generated[i]))matching++;
   else differences.push(name+' differs');
   originals.delete(name);
  }
 }
 for(const name of originals.keys())differences.push(name+' would not be generated');
 const summary=total===1?(matching?'Your INI matches':'Your INI differs'):
  matching+' of '+total+' imported INIs match exactly';
 if(!differences.length)return '<div class="comparison">'+summary+'</div>';
 return '<details class="notice"><summary>'+summary+'</summary><ul>'+
  differences.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul>'+
  'Check the database revision, personal edits and inactive templates.</details>';
}
