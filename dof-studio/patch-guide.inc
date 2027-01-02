function patchGuide(){
 step('Patch existing configs',
  '<p>Drop a DOF ZIP or labeled controller INIs. Use installed files to keep local edits.</p>'+
  '<div id="dropFiles">'+btn('chooseFiles','Choose files','import','primary')+
  '<small>or drop here</small></div><small>Include matching cabinet JSON for combinations and limits. Include DirectOutputShapes.xml for shape effects. Files stay on this device.</small>',
  home);
 const drop=el('dropFiles');
 drop.ondragover=e=>{e.preventDefault();drop.classList.add('active')};
 drop.ondragleave=()=>drop.classList.remove('active');
 drop.ondrop=e=>{e.preventDefault();readSelection([...e.dataTransfer.files])};
 drop.dataset.patch='true';
}
async function patchFiles(files){
 step('Checking files','<p id="patchWait">Reading controller layouts…</p>',patchGuide);
 const token=el('patchWait');
 try{
  if(files.length>256||files.reduce((n,f)=>n+f.size,0)>96*1024**2)throw Error('Choose at most 256 files totaling 96 MiB.');
  const items=await Promise.all(files.map(async f=>({name:f.name,bytes:new Uint8Array(await f.arrayBuffer())})));
  const patcher=dofPatcher(base);
  async function review(settings,previous){
   try{
    const plan=await patcher.prepare(items,settings);
    if(!previous.isConnected)return;
    step(plan.needed.length?'Cabinet limits':'Review patch','<div class="patch-panel"></div>',patchGuide);
    const panel=el('paths').firstChild;
    if(plan.needed.length){
     patchLimits(panel,plan,base.defaults,v=>review(v,panel));return;
    }
    patchReview(panel,patcher,plan,output=>{
     download('DOF-game-patch.zip',makeZip(new Map([...output].map(([name,f])=>[name,f.bytes]))));
     step('Patch prepared','<p>Close VPX. If using a new export, install it first. Extract the patch into the same active DOF config folder.</p>'+
      '<p>Keep your original files to undo the patch. Reapply after your next DOF refresh.</p>'+choice('again','Patch another setup'),home,{again:patchGuide});
    });
   }catch(e){if(previous.isConnected){patchGuide();say(e.message)}}
  }
  await review({},token);
 }catch(e){if(token.isConnected){patchGuide();say(e.message)}}
}
