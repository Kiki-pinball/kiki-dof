// Compiled only into the connected site. The IC host owns sign-in and sign-out.
if(account){
 const signin='https://ic.kiki-pinball.com/#start';
 const link=account.simulated?'':'<a id="icSignin" href="'+signin+'" target="_blank" rel="noopener noreferrer">Open Kiki IC ↗</a>';
 const buttons=document.querySelectorAll('[data-ic]');
 function showAccount(){
  for(const button of buttons){
   button.hidden=false;
   button.textContent=player?'IC · '+player.username:'Use Kiki login';
   button.onclick=player?manage:()=>connect();
  }
  el('workspaceKind').textContent=player?'Kiki IC workspace':'Offline workspace';
 }
 function manage(){
  dialog('Kiki IC · '+player.username,'<div class="stack"><p>'+esc(saveStatus())+'</p>'+
   '<p>Closing this setup returns to your browser project.'+(account.simulated?'':' Sign out separately on Kiki IC.')+'</p>'+
   link+btn('save','Download a copy','save')+'<button id="leaveIC">Close IC setup</button></div>');
  el('leaveIC').disabled=writing;
  el('leaveIC').onclick=()=>location.reload();
 }
 async function connect(expected){
  dialog('Kiki IC','<p id="icChecking" role="status">Checking sign-in…</p>');
  const current=el('icChecking');
  const active=()=>modal.open&&current.isConnected;
  try{
   const row=await account();
   if(!active())return;
   if(expected!==row.revision){
    dialog('Kiki IC · '+row.username,'<div class="stack"><p>'+
     (row.setup?'Restore your saved setup?':account.simulated?'Start a simulated setup?':'Start a private setup?')+'</p>'+
     '<p>Imports and edits save to this player. Your browser project stays separate.</p>'+
     '<button class="primary" id="openIC">Open IC setup</button>'+
     (started?btn('save','Download browser project','save'):'')+'</div>');
    el('openIC').onclick=()=>connect(row.revision);
    return;
   }
   const next=row.setup?row.setup.project:fresh();
   validateSetup(next);
   rebuild(next);
   player={username:row.username,revision:row.revision};
   p=next;candidate=null;pending=null;device=0;index=0;filter='All';
   saved=started=!!row.setup;
   showAccount();updateSaveStatus();
   if(started)cabinetMenu();else home();
  }catch(error){
   if(!active())return;
   const signedOut=error.status===401;
   dialog('Kiki IC','<div class="stack">'+(signedOut?
    '<p>DOF and IC share one Kiki login. Sign in on Kiki IC, then return here.</p>'+link:
    '<p>Could not open IC. Your browser setup is unchanged.</p>')+
    '<button id="checkIC">Check again</button></div>');
   el('checkIC').onclick=()=>connect();
  }
 }
 showAccount();
 const lock=document.createElement('dialog');
 lock.oncancel=e=>e.preventDefault();
 lock.id='icLock';lock.hidden=true;
 lock.innerHTML='<p role="status"></p><button id="retryIC">Check again</button><button id="closeIC">Return to local setup</button>';
 document.body.append(lock);
 el('closeIC').onclick=()=>location.reload();
 let checkNumber=0;
 function cover(){
  checkNumber++;
  lock.hidden=false;
  if(!lock.open)lock.showModal();
  document.body.classList.add('ic-locked');
  lock.querySelector('p').textContent='Checking Kiki IC…';
  el('retryIC').hidden=true;
 }
 async function resume(){
  if(!player||document.hidden||writing)return;
  cover();
  const check=checkNumber;
  try{
   const row=await account();
   if(check!==checkNumber)return;
   if(row.revision===player.revision){
    lock.close();lock.hidden=true;document.body.classList.remove('ic-locked');return;
   }
  }catch{if(check!==checkNumber)return}
  lock.querySelector('p').textContent='Check your Kiki login or reopen your setup.';
  el('retryIC').hidden=false;
 }
 el('retryIC').onclick=resume;
 document.addEventListener('visibilitychange',()=>{
  if(!player)return;
  if(document.hidden)cover();else resume();
 });
 window.addEventListener('pageshow',e=>{if(e.persisted&&player)resume()});
 window.addEventListener('focus',()=>{
  if(!player&&modal.open&&el('icSignin')&&el('checkIC'))connect();
  else if(player)resume();
 });
 window.addEventListener('beforeunload',e=>{
  if(player&&(writing||saveFailed)){e.preventDefault();e.returnValue=true}
 });
 afterSave=()=>{
  if(el('leaveIC'))el('leaveIC').disabled=false;
  if(!lock.hidden)resume();
 };
}
