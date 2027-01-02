// VPX supplies a game identifier and signals. The cabinet maps toys to ports.
const signalNames={L:'Lamp',S:'Coil',W:'Switch',G:'General illumination',E:'Table event'};
const isKiki=t=>[t.rom,...t.aliases].some(id=>/^kiki_/i.test(id));
function gameHelp(t){
 return '<details><summary>How VPX connects</summary>'+
  '<p>DOF looks up this game ID.</p><pre>'+esc(t.rom)+'</pre>'+
  (t.aliases.length?'<p>Same rules for '+esc(t.aliases.join(', '))+'.</p>':'')+
  '<p>Your wiring stays the same. Each game chooses which signals trigger which effects.</p>'+
  (isKiki(t)?'<p>LoadKiki sets the game and version. Kiki sends machine signals automatically. KikiDOF adds custom table events.</p>':
   '<p>In the VPX script, look for cGameName. On ROM tables, the emulator can supply signals without a DOF call.</p>')+
  '</details>';
}
function effectPorts(k){
 return p.devices.flatMap(d=>Object.entries(d.assignments)
  .filter(([,v])=>String(v)===k||p.combos[v]?.toys.some(id=>String(id)===k))
  .map(([n,v])=>connectionLabel(d,+n,v)+(String(v)===k?'':' via '+toyName(v))));
}
function effectItems(keys){
 return keys.map(k=>({id:k,label:toyName(k),search:toyName(k).toLowerCase()}));
}
function gameEffects(t,back,term='',pos=0){
 const rules=db.rules[t.id],changes=engine.effective(p,t.id);
 const effects=effectItems(Object.keys(toys).filter(k=>k!=='65'&&(rules[k]||changes[k])));
 const extra=gameHelp(t)+choice('addEffect','Add an effect','add');
 let position=()=>[];
 if(!effects.length){
  step(t.display,'<p>No effects yet.</p>'+extra+choice('edit','Edit in full editor','edit'),back,
   {edit:()=>{go('tables');editTable(t.id)}});
 }else{
  position=picker(t.display,'Find an effect',effects,back,(effect,filter,index)=>{
   const k=effect.id,rule=changes[k]??rules[k];
   const match=/^([LSWGE])(\d+)$/i.exec((rule||'').trim());
   const signal=match?signalNames[match[1].toUpperCase()]+' '+match[2]+' ('+match[0]+')':rule?'Game rule':'Off';
   const routes=effectPorts(k);
   step(effect.label,'<p>'+esc(t.display)+' · '+esc(signal)+'</p>'+
    '<p>'+esc(routes.join(', ')||'No port assigned')+'</p>'+
    detail('What do the numbers mean?',effect.label+' is toy '+k+' across the catalog. '+
     (match?match[0]+' is this game’s signal.':'The rule depends on the game.')+' Your wiring sets the port.')+
    (match?.[1].toUpperCase()==='E'?detail('Find this event in VPX','Search the table script for '+
     (isKiki(t)?'KikiDOF ':'DOF ')+match[2]+'. The number identifies the event. Check the handler to see what triggers it.'):'')+
    '<details><summary>Rule and output</summary><pre>'+esc(rule||'Off')+'</pre><pre>'+
    esc(engine.expression(p,t.id,k,false,changes))+'</pre></details>'+
    choice('edit','Edit in full editor','edit'),()=>gameEffects(t,back,filter,index),{
     edit:()=>{go('tables');editTable(t.id,k)}
    });
  },term,pos,extra);
 }
 guideActions.set('addEffect',()=>addEffectGuide(t,()=>gameEffects(t,back,...position()),back));
}

// Read literal identifiers only. Never evaluate pasted VBScript.
function scriptGameId(line){
 const profile=/^LoadKiki\s+"([a-z0-9_.-]+(?:\/[a-z0-9_.-]+)+)"\s*(?:'.*)?$/i.exec(line);
 if(profile)return 'kiki_'+profile[1].replaceAll('/','-').toLowerCase();
 const name=/^(?:Const\s+)?cGameName\s*=\s*"([a-z0-9_.-]+)"\s*(?:'.*)?$/i.exec(line);
 if(name)return name[1];
 if(/^[a-z0-9][a-z0-9._-]*$/i.test(line)&&!/^LoadKiki$/i.test(line))return line;
 throw Error('Paste a game ID or a line with a quoted game name.');
}
function addGameGuide(back){
 let title='',line='';
 function identify(){
  step('Add a game',input('gameTitle','Game title',title)+input('gameId','Game ID or VPX script line',line)+
   '<details><summary>Where do I look?</summary><p>Paste a line like one of these from the VPX script.</p>'+
   '<pre>Const cGameName = "acd_170"</pre><pre>LoadKiki "MYGAME_LE/1.15.0"</pre>'+
   '<p>Include the Kiki version. Each version has its own game ID.</p></details>'+
   choice('identify','Continue','right','primary'),back,{identify:()=>{
    title=el('gameTitle').value.trim();line=el('gameId').value.trim();
    const rom=scriptGameId(line);
    const existing=tables.find(t=>[t.rom,...t.aliases].some(id=>id.toLowerCase()===rom.toLowerCase()));
    if(existing)return step('Already in your library','<p>'+esc(existing.display)+' · '+esc(rom)+'</p>'+
     choice('openGame','View effects'),identify,{openGame:()=>gameEffects(existing,back)});
    if(!title)return say('Enter a game title.');
    const slug=('game-'+slugify(rom)).slice(0,64).replace(/-+$/,'');
    const record={format:'dof-game-1',name:title,slug,rom,aliases:[],rules:{}};
    addEffectGuide({id:stableId(slug),display:title,rom,aliases:[]},identify,back,record);
   }});
 }
 identify();
}
function singleSignal(line,kiki){
 if(/^[LSWGE]\d+$/i.test(line))return line.toUpperCase();
 const event=/^(KikiDOF|DOF|DOFALT)\s+(\d+)\s*,\s*(?:DOFPulse|DOFOn|DOFOff)\s*(?:'.*)?$/i.exec(line);
 if(!event)throw Error('Enter one signal such as S15 or paste one DOF call.');
 if(!kiki&&/^KikiDOF$/i.test(event[1]))throw Error('Check the game ID. KikiDOF needs a Kiki game.');
 return 'E'+event[2];
}
function addEffectGuide(t,back,gameBack,record){
 const rules=db.rules[t.id]||{};
 const preview=record?createEngine(checks.materialize([...records(p),record])):engine;
 const changes=preview.effective(p,t.id);
 const items=effectItems(Object.keys(toys).filter(k=>k!=='65'&&engine.width(k)===1&&
  !rules[k]&&!Object.hasOwn(changes,k))).sort((a,b)=>a.label.localeCompare(b.label));
 function choose(query='',start=0){
  picker('Which effect?', 'Search for a flipper or slingshot',items,back,(effect,q,index)=>{
   let line='';
   function trigger(){
    const call=isKiki(t)?'KikiDOF':'DOF';
    step(effect.label,input('trigger','Signal or VPX script line',line)+
     detail('Machine signals', (isKiki(t)?'Kiki sends these automatically. Use the factory manual. ':'')+
      'S = coil, L = lamp, W = switch, G = general illumination. Check the number for this game.')+
     '<details><summary>Custom table events</summary><p>Check the script for an existing event first.</p>'+
     '<p>Example for a left slingshot hit in the VPX script</p><pre>'+call+' 103, DOFPulse</pre>'+
     '<p>This sends E103. Check that 103 is free before adding a new event. This tool does not edit the VPX file.</p></details>'+
     choice('reviewEffect','Review','right','primary'),()=>choose(q,index),{reviewEffect:()=>{
      line=el('trigger').value.trim();
      const signal=singleSignal(line,isKiki(t)),k=effect.id;
      const next={...p,overrides:{...p.overrides,[t.id]:{...p.overrides[t.id],[k]:signal}}};
      if(record)next.records=[...(p.records||[]),record];
      if(preview.effective(next,t.id)[k]!==signal)
       return say('A template changes this signal. Review the template in the full editor.');
      const routes=effectPorts(k);
      step('Does this match?', '<p>'+esc(t.display)+'<br>'+esc(t.rom)+'</p>'+
       '<p class="connection">'+esc(signal)+' → '+esc(effect.label)+'</p>'+
       '<p>'+esc(routes.join(', ')||'No port assigned yet.')+'</p>'+
       choice('saveEffect','Save to my project','save','primary'),trigger,{saveEffect:()=>{
        if(record)rebuild(next);
        p=next;started=true;persist();
        gameEffects(t,gameBack,effect.label);
        if(!saved)say('Save your project before closing.');
       }});
     }});
   }
   trigger();
  },query,start,detail('Which effects are listed?','Unused single-channel effects. Use the full editor for RGB lights or to change an existing rule.'));
 }
 choose();
}
