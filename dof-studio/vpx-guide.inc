// The selected table, extracted script and report never enter the cabinet project.
function inspectVPX(){
 dialog('Inspect a VPX table','<div class="stack"><p>Choose the .vbs instead if it overrides the table script. Files are read locally and never run.</p>'+
  '<input id="vpxFile" type="file" accept=".vpx,.vbs" aria-label="Choose a VPX table or VBS script">'+
  '<div id="vpxReport" role="status"></div></div>');
 const picker=el('vpxFile'),output=el('vpxReport');
 picker.onchange=async()=>{
  const file=picker.files[0];if(!file)return;
  picker.disabled=true;output.textContent='Reading the embedded script…';
  try{
   const {games,calls,notes}=await vpxReader.read(file);
   if(!modal.open||!output.isConnected)return;
   const limitations=[
    'E101 means table event 101. DOFOn and DOFOff set its state. DOFPulse briefly activates it.',
    'Static matches only. A call may never run. Table-specific helpers can change its meaning.',
    'Only literal event numbers and simple states are resolved. Variables, expressions and indirect B2S signals need review.',
    'Other files, ROM signals and hardware wiring are outside this report.',...notes
   ];
   const title=games.length?'Game ID hints · '+games.join(', '):'No literal game ID found';
   const ids=new Set(games.map(id=>id.toLowerCase()));
   const matches=tables.filter(t=>[t.rom,...t.aliases].some(id=>ids.has(id.toLowerCase())));
   const explain=c=>{
    const id=c.event===null?'Unknown ID':c.status.startsWith('Indirect')?'B2S '+c.event:'E'+c.event;
    return [id,c.state||'Unknown state',c.name,c.status].join(' · ');
   };
   const where=c=>'Line '+c.line+' · '+c.procedure;
   const review=calls.filter(c=>c.status!=='Literal');
   const summary=calls.length?calls.length+' call sites · '+review.length+' to review':'No recognized calls. ROM effects may still apply.';
   const group=(label,rows)=>rows.length?'<details><summary>'+label+' ('+rows.length+')</summary><div class="vpx-list">'+
    rows.slice(0,100).map(c=>'<div class="history"><b>'+esc(explain(c))+'</b><p>'+esc(where(c))+'</p><pre>'+esc(c.statement)+'</pre></div>').join('')+
    (rows.length>100?'<p>First 100 shown. Save the report for all calls.</p>':'')+'</div></details>':'';
   output.innerHTML='<h3>'+esc(summary)+'</h3><p>'+esc(title)+'</p>'+
    matches.map(t=>btn('table',t.display+' ('+t.rom+')','edit','',t.id)).join('')+
    group('Unresolved or indirect',review)+group('Literal calls',calls.filter(c=>c.status==='Literal'))+
    detail('How to read this report',limitations.join(' '))+
    '<button class="primary" id="saveVPX">Save text report</button>';
   el('saveVPX').onclick=()=>{
    const report=['Kiki DOF · '+file.name,title,summary,...limitations,'',
     ...calls.map(c=>[where(c),explain(c),c.statement,''].join('\n'))].join('\n');
    download('DOF-calls.txt',new Blob([report],{type:'text/plain;charset=utf-8'}));
   };
  }catch(e){output.textContent='Could not read the file. '+e.message}
  finally{picker.disabled=false;picker.value=''}
 };
}
