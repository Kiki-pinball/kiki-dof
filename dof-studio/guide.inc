// Each screen has an explicit way back. Only the final confirmation changes a cabinet.
const guideActions=new Map();
function step(title,content,back,actions={}){
 modal.close();
 layout.hidden=true;
 welcome.hidden=false;
 welcome.classList.toggle('guided',!!back);
 welcome.querySelector('[data-a="about"]').hidden=!!back;
 el('stepBack').hidden=!back;
 el('stepBack').onclick=back||null;
 el('welcomeTitle').textContent=title;
 el('paths').innerHTML=content;
 el('stepError').textContent='';
 guideActions.clear();
 for(const [name,run] of Object.entries(actions))guideActions.set(name,run);
 window.scrollTo(0,0);
 el('welcomeTitle').focus();
}
const choice=(name,label,ico='right',cls='')=>btn('guide',label,ico,cls,name);
const advanced=(target='ports')=>btn('advanced','Full editor','','quiet',target);
const detail=(name,text)=>'<details><summary>'+esc(name)+'</summary><p>'+esc(text)+'</p></details>';
function home(){
 step('Where to begin?',
  btn('patch','Patch existing configs','export','primary')+
  btn('import','Import my setup','import')+
  btn('begin','Set up a cabinet','add')+
  btn('explore',started?'Resume setup':'Browse games','','quiet'));
 for(const b of el('paths').querySelectorAll('button:not(.quiet)'))b.insertAdjacentHTML('beforeend',icon('right'));
}
function cabinetMenu(){
 step(p.name,btn('patch','Patch existing configs','export')+choice('cabinet','Cabinet view','tables','primary')+choice('wiring','My connections','ports')+
  choice('games','Browse games','tables')+choice('files','Save files','save')+
  advanced(),home,{
   cabinet:cabinetEditor,wiring:connections,games:()=>browseGames(cabinetMenu),files:saveMenu
  });
 if(!saved&&!writing)el('stepError').textContent='Save your project before closing.';
}
function saveMenu(){
 const issues=engine.validate(p);
 step('Save files',btn('save','Save my project','save','primary')+
  (issues.length?detail('Why is ZIP unavailable?',issues[0])+advanced():choice('generate','Generate a ZIP','export')),
  cabinetMenu,{generate:()=>{
   step('Generate a ZIP', '<p>Check your wiring and limits before use.</p>'+
    (p.example?'<p>Example only. Do not install.</p>':'')+
    (p.warnings.length?detail('Review notes',p.warnings.join(' ')):'')+
    btn('build','Download ZIP','export','primary')+advanced('export'),saveMenu);
  }});
}
// Controller IDs determine the output files. Presentation order is independent.
const controllers=Object.entries(devices).sort(([,a],[,b])=>a[0].localeCompare(b[0],'en',{numeric:true}));
const isArtNet=id=>Number(id)===100;
const controllerName=(id,name=devices[id][0])=>isArtNet(id)?name.replace(/^Artnet\b/i,'Art-Net'):name;
// The catalog sets the DOF range. A number can refer to a physical output,
// a firmware mapping, or a channel in a lighting system.
const ledWizGuide={
 title:'What is a LedWiz?',
 about:'A LedWiz switches cabinet devices on and off. A port is one numbered output on the board.',
 where:'Match the LedWiz number in your setup, then read the output number beside the wire.'
};
const stripGuide={
 title:'What is WS2811?',
 about:'WS2811 lights can change color individually. A DOF port can control a whole strip or matrix.',
 where:'In Cabinet.xml, find the LedWizEquivalent for this controller. Match the toy name to its LedWizEquivalentOutputNumber. Use that number, even if the strip starts at a different pixel.'
};
const relayGuide={
 title:'What is a SainSmart relay board?',
 about:'A relay acts like an on/off switch. A port is the number of the relay controlling your device.',
 where:'Find the relay connected to your device. For example, enter 4 for relay 4.'
};
const controllerGuides={
 1:ledWizGuide,2:ledWizGuide,
 8:{
  title:'What is an FRDM-KL25Z?',
  about:'This board runs software called firmware. A port is an output number that the firmware maps to a pin.',
  where:'Check the output list for your firmware. If you use Pinscape firmware, choose Pinscape and check its output list.'
 },
 11:{
  title:'What is a PinOne?',
  about:'PinOne Main and Mini control cabinet devices. A port is a numbered output, such as the one that lights the Start button.',
  where:'Find the device in the PinOne configuration tool’s output test list. Use its output number. The button switch has a separate input number.'
 },
 19:{
  title:'What is a PAC Drive?',
  about:'A PAC Drive switches devices on and off. A port is one of its 16 numbered outputs.',
  where:'Follow the device wire to the PAC Drive. Match its terminal to the output number on the board diagram.'
 },
 20:{
  title:'What is a PacLED64?',
  about:'A PacLED64 controls LED brightness. A port is one of 64 LED channels.',
  where:'Find the LED connector in the PacLED64 wiring diagram. Use the channel number for the connected wire.'
 },
 27:{
  title:'What is an I-PAC Ultimate I/O?',
  about:'This board reads buttons and controls lights. A DOF port is a numbered LED output.',
  where:'Check the LED connector in the Ultimate I/O wiring diagram. The switch input for the same button has a separate label.'
 },
 30:stripGuide,31:stripGuide,
 40:relayGuide,41:relayGuide,
 51:{
  title:'What is Pinscape?',
  about:'Pinscape turns a KL25Z board into a cabinet controller. A port is an output number assigned in Pinscape.',
  where:'Open Output Ports in the Pinscape Config Tool. Find the connected pin or expansion board output and enter its row number.'
 },
 70:{
  title:'What is Philips Hue?',
  about:'DOF sends colors through the Hue Bridge. Each light uses three ports, one each for red, green and blue.',
  where:'Find the light ID on your Hue Bridge. Multiply the ID by 3 to get the blue port. Red is two numbers lower and green is one lower. Light 3 uses ports 7–9.'
 },
 80:{
  title:'What is PinControl 1?',
  about:'PinControl 1 switches cabinet devices. A port is a numbered output on the board.',
  where:'Match the connected terminal to the output number on the PinControl 1 wiring diagram.'
 },
 85:{
  title:'What is PinControl 2?',
  about:'PinControl 2 controls lights and other cabinet devices. A port is the output number DOF uses for that device.',
  where:'Check the PinControl 2 output map for your connector. The range shown here includes more numbers than the board has terminals.'
 },
 90:{
  title:'What is Dude’s Cab?',
  about:'Dude’s Cab reads inputs and controls cabinet devices. A port is a numbered output in its configuration.',
  where:'Find the device in the Dude’s Cab output settings. Use the output number for the light or motor, even if its switch has another number.'
 },
 100:{
  title:'What is Art-Net?',
  about:'Art-Net sends lighting commands over a network. DOF uses it only for devices set up that way. Each port is a DMX channel. If your light is wired to a PinOne, choose PinOne instead.',
  where:'Check the light’s DMX address in your lighting setup. Each group of 512 channels is called a universe. Match the universe and enter the assigned channel.'
 },
 120:{
  title:'What is Pinscape Pico?',
  about:'Pinscape Pico runs on a Raspberry Pi Pico. A port is a numbered output you assign in the configuration tool.',
  where:'Open the output list in the Pinscape Pico Config Tool. Find your device and enter its output number. The GPIO number identifies the physical pin.'
 }
};
function controllerHelp(id){
 const guide=controllerGuides[id];
 return guide?detail(guide.title,guide.about):'';
}
function portHelp(id,width){
 const guide=controllerGuides[id];
 if(!guide)return '';
 const rgb=width===3?' Enter the first of the three consecutive '+(isArtNet(id)?'DMX channels':'DOF ports')+' for red, green and blue.':'';
 return controllerHelp(id)+detail('Where do I look?',guide.where+rgb);
}
function controllerMaker(id){
 // A firmware or protocol can work with hardware from multiple makers.
 const photo=base.controllerPhotos.find(x=>x.ids.includes(Number(id)));
 const profile={
  11:'Cleveland Software Design (CSD)',
  30:'Multiple makers, including Cleveland Software Design',31:'Multiple makers, including Cleveland Software Design',
  51:'Firmware by Michael J. Roberts (MJR)',
  100:'Multiple makers, including Chauvet DJ',
  120:'Raspberry Pi · Firmware by Michael J. Roberts'
 }[id];
 return profile||photo?.maker;
}
function controllerLabel(id){
 const maker=controllerMaker(id);
 return controllerName(id)+(maker?' · '+maker:'');
}
function controllerGrid(available,chosen){
 const names={
  1:'LED-Wiz 1',2:'LED-Wiz 2',11:'PinOne 1 · Main or Mini',19:'PAC Drive 1',20:'PacLED64 1',
  27:'I-PAC Ultimate I/O 1',40:'SainSmart USB relay 1',41:'SainSmart USB relay 2',51:'Pinscape 1 · KL25Z',
  70:'Philips Hue Bridge 1',80:'PinControl 1 · Unit 1',85:'PinControl 2 · Unit 1',
  90:'Dude’s Cab 1',120:'Pinscape Pico 1'
 };
 return '<div id="firstController" class="controller-grid" role="radiogroup" aria-label="Controller" aria-describedby="controllerHint">'+
  available.map(([id])=>{
   const maker=({30:'Example · Cleveland Software Design',31:'Example · Cleveland Software Design',
    100:'Example · Chauvet DJ DMX-AN2'})[id]||controllerMaker(id);
   return '<label class="controller-card">'+
    '<input type="radio" name="controller" value="'+id+'" aria-labelledby="controllerName'+id+'"'+(chosen===id?' checked':'')+'>'+
    '<span class="controller-images"></span>'+
    '<span id="controllerName'+id+'"><strong>'+esc(names[id]||controllerName(id))+'</strong>'+
    (maker?'<small>'+esc(maker)+'</small>':'')+'</span></label>';
  }).join('')+'</div>';
}
function setupControllerGrid(grid){
 const radios=Array.from(grid.querySelectorAll('input'));
 for(const radio of radios){
  const pictures=radio.nextElementSibling;
  const photos=base.controllerPhotos.filter(photo=>photo.ids.includes(Number(radio.value)));
  if(!photos.length)pictures.textContent='Photo unavailable';
  for(const photo of photos){
   const img=document.createElement('img');
   img.alt=photo.label+' · '+photo.alt;
   const unavailable=()=>{
    const label=document.createElement('span');
    label.textContent=photo.label+' · Photo unavailable';
    img.replaceWith(label);
   };
   pictures.append(img);
   img.onerror=unavailable;
   if(photo.src)img.src=photo.src;else unavailable();
  }
 }
 // Keep native Tab, Space and arrow-key behavior. Enter selects without advancing.
 grid.onkeydown=e=>{
  if(!['Enter','Home','End'].includes(e.key)||!radios.includes(e.target))return;
  e.preventDefault();
  const next=e.key==='Home'?radios[0]:e.key==='End'?radios.at(-1):e.target;
  next.focus();next.click();
 };
 grid.querySelector(':checked')?.closest('label').scrollIntoView({block:'nearest'});
}
function controllerChoices(project,existing){
 return controllers.filter(([id])=>project.devices.some(d=>d.controller_id===Number(id))===existing);
}
function connections(){
 const rows=p.devices.flatMap(d=>Object.entries(d.assignments).map(([port,k])=>
  '<li>'+esc(toyName(k))+' · '+esc(connectionLabel(d,+port,k))+'</li>'));
 const existing=controllerChoices(p,true).length;
 step('My connections',(rows.length?'<details><summary>View connections ('+rows.length+')</summary><ul>'+rows.join('')+'</ul></details>':'')+
  (existing?choice('add','Add a connection','add','primary'):'')+
  (controllerChoices(p,false).length?choice('another',existing?'Add another controller':'Add a controller','ports',existing?'':'primary'):'')+
  advanced(),cabinetMenu,{
   add:()=>connectionGuide('existing',connections),
   another:()=>connectionGuide('another',connections)
  });
}
function connectionLabel(d,port,k){
 const unit=isArtNet(d.controller_id)?'DMX channel':'Port';
 const range=engine.width(k,p)===3?'s '+port+'–'+(port+2):' '+port;
 return controllerName(d.controller_id,d.name)+' · '+unit+range;
}

// Keep long catalogs searchable without putting the whole list on screen.
function picker(title,hint,items,back,pick,query='',offset=0,extra='',photos=false){
 const size=photos?4:3;
 step(title,'<input id="lookup" type="search" autocomplete="off" placeholder="'+esc(hint)+'" aria-label="'+esc(hint)+'">'+
  '<div id="matches"></div>'+extra,back);
 const box=el('lookup'),list=el('matches');
 if(photos)list.classList.add('photos');
 box.value=query;
 function refresh(){
  const words=box.value.toLowerCase().trim().split(/\s+/);
  const found=items.filter(x=>words.every(w=>x.search.includes(w)));
  const visible=found.slice(offset,offset+size);
  list.innerHTML=visible.map((x,i)=>photos?
   '<button type="button" class="photo-card" data-a="guide" data-v="item'+i+'"><img src="'+x.src+'" alt="'+esc(x.alt)+'"><span>'+esc(x.label)+'</span></button>':
   btn('guide',x.label,'right','match','item'+i)).join('')||
   '<p role="status">No matches. Try a shorter name.</p>';
  if(found.length>size)list.insertAdjacentHTML('beforeend','<div class="page-controls">'+
   btn('guide','Previous','','quiet','previous',!offset)+
   (photos?'<small aria-live="polite">'+(offset/size+1)+' of '+Math.ceil(found.length/size)+'</small>':'')+
   btn('guide','Next','','quiet','next',offset+size>=found.length)+'</div>');
  visible.forEach((x,i)=>guideActions.set('item'+i,()=>pick(x,box.value,offset)));
 }
 function move(by){
  offset+=by;refresh();
  list.querySelector('button')?.focus();
 }
 guideActions.set('previous',()=>move(-size));
 guideActions.set('next',()=>move(size));
 box.oninput=()=>{offset=0;refresh()};
 refresh();
 return ()=>[box.value,offset];
}
function connectionGuide(mode,back=home,fromMap){
 const replace=mode==='new';
 const draft=fromMap?.draft||(replace?fresh():structuredClone(p));
 const existing=mode==='existing';
 let changing=false;
 const choicesForStep=()=>fromMap||changing?controllers:controllerChoices(draft,existing);
 const state=layoutState(draft);
 let controller,selected=fromMap?.item,port='',chosen='';
 function controllerStep(){
  const available=choicesForStep();
  const useGrid=replace&&!changing;
  const title=changing?'Change controller':replace?'Start with any controller':existing||fromMap?'Which controller?':'Add a controller';
  const hint=fromMap||changing?esc(selected.label):replace?'Add more later.':existing?'Choose one you’ve already added.':'Only unused controllers are listed.';
  const placeholder=existing&&!changing?'Your controllers':'Choose controller';
  const cancel=()=>{chosen=String(controller.controller_id);changing=false;portStep()};
  const chooser=useGrid?controllerGrid(available,chosen):
   '<select id="firstController" aria-label="Controller" aria-describedby="controllerHint"><option value="">'+placeholder+'</option>'+
   available.map(([id])=>option(id,controllerLabel(id),chosen)).join('')+'</select>';
  step(title,'<p id="controllerHint">'+hint+'</p>'+chooser+
   '<div id="controllerHelp"'+(chosen?'':' hidden')+'>'+controllerHelp(chosen)+'</div>'+
   btn('guide','Continue','right','primary','continue',!chosen)+
   choice('photos','Identify by photo','camera')+
   choice('help','Help me choose','','quiet'),changing?cancel:back,{
    photos:()=>photoGuide(),
    continue:()=>{
     const id=Number(chosen);
     if(!available.some(([key])=>Number(key)===id))return;
     const [name,outputs]=devices[id];
     if(controller?.controller_id!==id)port='';
     controller=draft.devices.find(d=>d.controller_id===id)||{controller_id:id,name,outputs,assignments:{}};
     if(fromMap||changing){changing=false;portStep()}else toyStep();
    },
    help:()=>step('Which one first?',
     '<p>Pick a familiar light or motor. Follow its wire to the controller.</p>'+
     detail('Two identical boards?','Match the number to your existing DOF setup. You can add Ledwiz 2 before Ledwiz 1.')+
     detail('Can’t find yours?',existing&&!changing?'Go back to My connections and choose Add another controller.':
      'Check the name in your existing DOF setup. If it’s missing here, don’t guess. You can still browse games.')+
     choice('browse','Browse games','tables','quiet'),controllerStep,{browse:()=>browseGames(controllerStep)})
   });
  const selector=el('firstController');
  if(useGrid)setupControllerGrid(selector);
  selector.onchange=e=>{
   chosen=e.target.value;
   el('controllerHelp').innerHTML=controllerHelp(chosen);
   el('controllerHelp').hidden=!chosen;
   el('paths').querySelector('[data-v="continue"]').disabled=!chosen;
  };
 }
 function photoGuide(filter='',start=0){
  const available=choicesForStep();
  const items=base.controllerPhotos.map(photo=>{
   const ids=photo.ids.filter(id=>available.some(([key])=>Number(key)===id));
   const terms=[photo.label,photo.maker,photo.credit,photo.aliases,...ids.map(controllerLabel)].join(' ').toLowerCase();
   return {...photo,ids,search:terms+' '+terms.replace(/[^a-z0-9 ]/g,'')};
  }).filter(photo=>photo.ids.length&&photo.src);
  picker('Identify by photo','Search by name or maker',items,controllerStep,(photo,q,index)=>{
   const actions={};
   const choices=photo.ids.map(id=>{
    actions['select'+id]=()=>{chosen=String(id);controllerStep()};
    return choice('select'+id,'Choose '+controllerName(id),'right',photo.ids.length===1?'primary':'');
   });
   const credit=photo.maker===photo.credit?'Photo source':'Photo · '+photo.credit;
   step(photo.label,(photo.maker?'<p class="board-maker">'+esc(photo.maker)+'</p>':'')+
    '<img class="board-photo" src="'+photo.src+'" alt="'+esc(photo.alt)+'">'+
    (photo.note?'<p>'+esc(photo.note)+'</p>':'')+detail('What to look for',photo.alt)+choices.join('')+
    '<a class="photo-credit" href="'+esc(photo.source)+'" target="_blank" rel="noreferrer">'+esc(credit)+' ↗</a>',
    ()=>photoGuide(q,index),actions);
  },filter,start,'',true);
 }
 function toyStep(){
  state.connectLabel='Connect to '+controllerName(controller.controller_id,controller.name);
  cabinetStep(draft,state,controllerStep,item=>{
   if(selected?.id!==item.id)port='';
   selected=item;
   portStep();
  },()=>{
   function save(){
    if(!draft.devices.includes(controller))draft.devices.push(controller);
    draft.positions=state.layout;
    useProject(draft);
   }
   if(replace&&started)step('Replace setup?',replacementNotice()+backupButton()+
    choice('replace','Replace setup','check','primary'),toyStep,{replace:save});
   else save();
  });
 }
 function outputName(){
  return selected.id===1?'Start button light':selected.label;
 }
 function portStep(){
  const width=engine.width(selected.id,draft),last=controller.outputs-width+1;
  const network=isArtNet(controller.controller_id);
  const unit=network?'DMX channel':'port';
  step('Which '+unit+(width===3?' comes first?':'?'),
   '<p>'+esc(controllerName(controller.controller_id,controller.name))+' · '+esc(outputName())+'</p>'+
   '<input id="portNumber" type="number" min="1" max="'+last+'" inputmode="numeric" aria-label="'+(network?'DMX channel':'Port number')+'" placeholder="1–'+last+'">'+
   choice('review','Review connection','right','primary')+
   portHelp(controller.controller_id,width)+
   choice('changeController','Change controller','','quiet'),
   fromMap?controllerStep:toyStep,{changeController:()=>{changing=true;controllerStep()},review:()=>{
    const n=Number(el('portNumber').value);
    if(!Number.isInteger(n)||n<1||n>last)return say('Enter a '+unit+' from 1 to '+last+'.');
    if(slots(controller,draft).slice(n-1,n-1+width).some(s=>s.k!==undefined||s.owner))return say('Already in use. Check the '+unit+' number.');
    port=n;confirmStep();
   }});
  el('portNumber').value=port;
  el('portNumber').oninput=()=>{port=el('portNumber').value;el('stepError').textContent=''};
 }
 function confirmStep(){
  const replacing=replace&&started;
  step('Does this look right?',
   '<p class="connection">'+esc(outputName())+'<br>'+esc(connectionLabel(controller,port,selected.id))+'</p>'+
   (replacing?replacementNotice()+backupButton():'')+
   choice('confirm',replacing?'Replace setup':'Save connection','check','primary'),portStep,{
    confirm:()=>{
     if(!fromMap&&state.history.length)draft.positions=state.layout;
     controller.assignments[port]=selected.id;
     if(!draft.devices.includes(controller))draft.devices.push(controller);
     useProject(draft);
    }
   });
 }
 controllerStep();
}
function browseGames(back,query='',offset=0){
 const items=tables.map(t=>({table:t,label:t.display+' · '+t.rom,search:[t.display,t.rom,...t.aliases].join(' ').toLowerCase()}))
  .sort((a,b)=>a.label.localeCompare(b.label));
 const position=picker('Find a game','Game name or ROM',items,back,(game,q,start)=>{
  gameEffects(game.table,()=>browseGames(back,q,start));
 },query,offset,btn('vpx','Inspect a VPX table','search')+choice('addGame','Add a game','add')+advanced('tables'));
 guideActions.set('addGame',()=>addGameGuide(()=>browseGames(back,...position())));
}
