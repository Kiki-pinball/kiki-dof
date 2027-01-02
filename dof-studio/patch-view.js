// Shared by the local Gadget document and the browser. All filenames and
// original row contents are text, never HTML.
function patchPortName({first,last,label}){
 if(first===last)return 'Port '+first+' · '+label;
 return 'Ports '+first+'–'+last+' · '+label;
}
function patchWiring(root,plan,preferences){
 const list=document.createElement('details');
 const heading=document.createElement('summary');
 heading.textContent=preferences.wiringLabel||plan.boards.length+' controller files · View wiring';
 list.append(heading);
 for(const board of plan.boards){
  const name=document.createElement('b'),ports=document.createElement('p');
  name.textContent=board.name;
  ports.textContent=board.wiring.map(patchPortName).join('\n');
  list.append(name,ports);
 }
 (preferences.wiringRoot||root).append(list);
}
function patchReview(root,patcher,plan,commit,preferences={}){
 const element=(parent,tag,text,cls)=>{
  const el=document.createElement(tag);
  if(text!==undefined)el.textContent=text;
  if(cls)el.className=cls;
  parent.append(el);return el;
 };
 function details(parent,title){
  const section=element(parent,'details');
  element(section,'summary',title);return section;
 }
 root.replaceChildren();
 const selected=new Set(preferences.selected||patcher.games.map(g=>g.slug)),replace=new Set();
 const checks=[];
 function toggle(parent,set,id,title){
  const label=element(parent,'label',undefined,'patch-option'),box=element(label,'input');
  box.type='checkbox';box.checked=set.has(id);
  element(label,'span',title);
  box.onchange=()=>{if(box.checked)set.add(id);else set.delete(id);update()};
  return box;
 }
 patchWiring(root,plan,preferences);
 if(plan.mixed)element(root,'p','Different config revisions detected. Check that these files belong together.','patch-warning');
 for(const game of patcher.games){
  const group=element(root,'div',undefined,'patch-game');
  toggle(group,selected,game.slug,game.name).value=game.slug;
  const rows=plan.boards.flatMap(b=>b.rows.filter(r=>r.slug===game.slug).map(r=>({...r,board:b})));
  const conflicts=rows.filter(r=>r.state==='conflict');
  const count=rows.filter(r=>r.state==='add'||r.state==='update').length;
  let title=count+' changes'+(conflicts.length?' · '+conflicts.length+' kept by default':'')+' · View details';
  if(preferences.reviewTitle)title=preferences.reviewTitle(count,conflicts.length);
  const summary=details(group,title);
  for(const row of conflicts){
   const box=toggle(summary,replace,row.key,(row.old||row.vars?'Replace differing rows for ':'Restore missing rows for ')+row.rom+' in '+row.board.name);
   checks.push([game.slug,box]);
  }
  let current;
  for(const row of rows){
   if(current!==row.board){
    current=row.board;
    const ports=details(summary,current.name+' · Proposed rules by port');
    element(ports,'pre',current.wiring.map((output,i)=>patchPortName(output)+'  →  '+row.outputs[i]).join('\n'));
   }
   const old=[row.old?.line,row.vars?.line].filter(Boolean).join('\n');
   const next=[row.line,row.table].filter(Boolean).join('\n');
   element(summary,'b',row.rom+' · '+row.state);
   element(summary,'pre',row.state==='same'?old:(old?'Current\n'+old+'\n':'')+'Proposed\n'+next);
  }
 }
 const status=element(root,'p'),action=element(root,'button','Download patch ZIP','primary');
 action.type='button';
 const error=element(root,'p','','patch-warning');error.setAttribute('role','alert');
 function update(){
  for(const [slug,box] of checks)box.disabled=!selected.has(slug);
  const rows=plan.boards.flatMap(b=>b.rows).filter(r=>selected.has(r.slug));
  const changes=rows.filter(r=>r.state==='add'||r.state==='update'||r.state==='conflict'&&replace.has(r.key));
  if(preferences.label)action.textContent=preferences.label(changes.length);
  const issues=[...new Set(changes.filter(r=>r.issue).map(r=>r.rom+' · '+r.issue))];
  const kept=rows.filter(r=>r.state==='conflict'&&!replace.has(r.key)).length;
  error.textContent=issues.join('\n');
  const edits=changes.filter(r=>r.old||r.vars).length;
  if(!rows.length)status.textContent='Select a game.';
  else if(!changes.length&&!kept)status.textContent='Already up to date';
  else if(preferences.summary)status.textContent=preferences.summary(changes.length-edits,edits,kept);
  else status.textContent=(changes.length-edits)+' additions · '+edits+' replacements · '+kept+' conflicts kept';
  action.disabled=!!issues.length||!rows.length||(!changes.length&&!preferences.allowUnchanged);
 }
 action.onclick=async()=>{
  try{
   const output=patcher.apply(plan,selected,replace);
   await commit(output,[...selected],[...replace]);
  }catch(e){error.textContent=e.message}
 };
 update();
}
function patchLimits(root,plan,defaults,submit,preferences={}){
 root.replaceChildren();
 if(preferences.wiringRoot)patchWiring(root,plan,preferences);
 const p=document.createElement('p');
 p.textContent=preferences.help||'These limits are missing from the INIs. Confirm them for your cabinet or go back and include your cabinet JSON.';
 root.append(p);
 const form=document.createElement('form');
 for(const key of plan.needed){
  const choices=plan.choices[key];
  const label=document.createElement('label'),input=document.createElement(choices?'select':'input');
  label.className='label';label.textContent=key.replaceAll('_',' ');
  input.required=true;input.name=key;
  if(choices){
   input.add(new Option('Select milliseconds',''));
   for(const [value,title] of choices)input.add(new Option(title,value));
  }else{
   input.type='number';input.min=0;input.max=48;input.placeholder='Studio default '+defaults[key];
  }
  label.append(input);form.append(label);
 }
 const button=document.createElement('button');button.textContent=preferences.label||'Review with these limits';button.className='primary';
 form.append(button);form.onsubmit=e=>{
  e.preventDefault();submit(Object.fromEntries([...form.querySelectorAll('input,select')].map(i=>[i.name,Number(i.value)])));
 };
 root.append(form);
}
