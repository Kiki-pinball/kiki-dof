function sourceView(){
 dialog('Source & history', '<div class="stack"><a href="https://github.com/Kiki-pinball/kiki-dof" target="_blank" rel="noreferrer">Kiki-pinball/kiki-dof</a>'+
   '<details><summary>Generator code</summary><pre id="engineCode"></pre></details>'+
   '<label class="label">Config Tool history · r'+db.revision+'<input id="historyQuery" type="search" placeholder="Game, contributor, comment or revision"></label>'+
   '<small id="historyCount"></small><div class="list" id="historyRows"></div>'+
   btn('history','Download history JSON','export')+'</div>');
 el('engineCode').textContent=createEngine.toString()+'\n'+makeZip.toString();
 const query=el('historyQuery'),rows=el('historyRows');
 let limit=25;
 function filterHistory(){
  const q=query.value.trim().toLowerCase();
  const matches=db.history.rows.filter(r=>r.join(' ').toLowerCase().includes(q));
  el('historyCount').textContent=Math.min(limit,matches.length)+' of '+matches.length;
  rows.innerHTML=matches.slice(0,limit).map(([version,author,reviewer,game,note,date])=>
   '<article class="history"><b>'+esc(game)+'</b><p>'+esc(note)+'</p><small>r'+esc(version)+' · '+esc(date)+
   '<br>Submitted by '+esc(author)+' · Approved by '+esc(reviewer)+'</small></article>').join('');
  if(limit<matches.length){
   const more=document.createElement('button');
   more.textContent='Show more';
   more.onclick=()=>{limit+=25;filterHistory()};
   rows.append(more);
  }
 }
 query.oninput=()=>{limit=25;rows.scrollTop=0;filterHistory()};
 filterHistory();
}

function inspectTable(t,source){
 const id=t.id, expression=el('expression'), select=el('rule');
 el('trace').innerHTML='<details><summary>Output and wiring</summary><small id="route"></small><pre id="result"></pre>'+
   '<small>L = lamp · S = coil · W = switch · G = general illumination · E = table event</small></details>'+
   (t.community?'':'<details><summary>Table JSON</summary><small>database/tables/'+id+'.json · Only the selected rule changes.</small><pre id="tableSource"></pre>'+btn('exportTable','Download table JSON','export')+'</details>');
 function trace(){
  const k=select.value,raw=expression.value.trim();
  const unchanged=raw===(source[k]||'').trim();
  const selected={...p.overrides[id]};
  if(unchanged)delete selected[k];else selected[k]=raw;
  const overrides={...p.overrides,[id]:selected};
  const draft={...p,overrides},changes=engine.effective(draft,id);
  const routes=[];
  for(const d of p.devices)for(const [port,toy] of Object.entries(d.assignments)){
   if(String(toy)!==k&&!p.combos[toy]?.toys.some(member=>String(member)===k))continue;
   const last=Number(port)+engine.width(toy,p)-1;
   routes.push(d.name+' · '+(last==port?'port '+port:'ports '+port+'–'+last)+(String(toy)===k?'':' via '+toyName(toy)));
  }
  el('route').textContent=k==='65'?'Table variables':routes.join(', ')||'No direct port assigned';
  const result=k==='65'?(unchanged?db.normalized[id]?.[k]??raw:raw):
    engine.expression(draft,id,k,false,changes);
  el('result').textContent=result||'Off';
  if(t.community)return;
  const rules={...source};
  if(!unchanged){if(raw)rules[k]=raw;else delete rules[k]}
  const data={...t,rules};
  el('tableSource').textContent=JSON.stringify(data,null,2);
  const link=modal.querySelector('[data-a="exportTable"]');
  link.disabled=!unchanged&&/[\r\n,]/.test(raw);
  if(k==='65'&&!unchanged){
   try{parseDofVariables(raw,true)}catch(e){link.disabled=true;el('result').textContent=e.message}
  }
  link.onclick=()=>jsonFile(String(id),data);
 }
 const selectToy=select.onchange;
 select.onchange=()=>{selectToy();trace()};
 expression.oninput=trace;
}
