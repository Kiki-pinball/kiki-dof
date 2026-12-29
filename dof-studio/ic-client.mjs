// Only the hosted build supplies fetch. Tests inject an in-process IC handler.
export function icWorkspace(request){
 return async body=>{
  const options={method:body?'PUT':'GET',credentials:'include',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'};
  if(typeof globalThis.AbortSignal?.timeout==='function')options.signal=AbortSignal.timeout(15000);
  if(body){
   options.headers={'Content-Type':'application/json'};
   options.body=JSON.stringify(body);
  }
  const response=await request('https://ic.kiki-pinball.com/api/dof/setup',options);
  if(!response.ok)throw Object.assign(Error(response.status===401?'Sign in on Kiki IC and reopen your setup.':
    response.status===409?'The player or saved setup changed.':'IC setup unavailable.'),{status:response.status});
  const row=await response.json();
  if(typeof row?.revision!=='string'||!row.revision||(!body&&
    (typeof row.username!=='string'||!row.username||row.setup!==null&&row.setup?.format!=='dof-studio-1')))
   throw Error('Invalid IC response.');
  return row;
 };
}
