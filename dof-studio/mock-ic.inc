// Local simulation builds only. No HTTP client or IC credentials.
function mockIC(interactive=false){
 const userKey='kiki-dof.mock-player';
 const players=['Sky','River'];
 const username=players.includes(sessionStorage.getItem(userKey))?sessionStorage.getItem(userKey):players[0];
 const key='kiki-dof.mock-setup.'+username;
 const bar=document.createElement('div');
 bar.className='mock-player';
 bar.innerHTML='<label>Local IC simulation <select aria-label="Mock IC player">'+players.map(name=>'<option>'+name+'</option>').join('')+'</select></label> · Browser only';
 document.body.prepend(bar);
 const select=bar.querySelector('select');
 select.value=username;
 select.onchange=()=>{sessionStorage.setItem(userKey,select.value);location.reload()};
 async function request(body){
  const row=JSON.parse(localStorage.getItem(key)||'null')||{username,revision:username+'-0',setup:null};
  if(!body)return row;
  if(sessionStorage.getItem(userKey)!==username&&sessionStorage.getItem(userKey)!==null)throw Error('Player changed');
  if(body.revision!==row.revision)throw Error('Stale setup');
  const revision=username+'-'+(Number(row.revision.split('-')[1])+1);
  localStorage.setItem(key,JSON.stringify({username,revision,setup:body.setup}));
  return {revision};
 }
 request.simulated=interactive;
 return request;
}
