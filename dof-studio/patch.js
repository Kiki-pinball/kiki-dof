'use strict';
// Use byte offsets throughout. Decode labels for matching only. Existing lines
// (including legacy ANSI comments) never pass through a UTF-8 encoder.
function indexDofIni(bytes){
 const sections=new Map(),decoder=new TextDecoder(),rows=new Map(),variables=new Map();
 let section=null,eol='';
 const start=bytes[0]===239&&bytes[1]===187&&bytes[2]===191?3:0;
 if(bytes.includes(0))throw Error('Choose a plain text DOF INI.');
 for(let pos=start;pos<bytes.length;){
  const from=pos;
  while(pos<bytes.length&&bytes[pos]!==10&&bytes[pos]!==13)pos++;
  const end=pos;
  if(bytes[pos]===13)pos++;
  if(bytes[pos]===10)pos++;
  if(!eol&&pos>end)eol=decoder.decode(bytes.subarray(end,pos));
  const line=decoder.decode(bytes.subarray(from,end)),text=line.trim();
  if(/^\[.+\]$/.test(text)){
   if(section)section.end=from;
   const key=text.toLowerCase();
   if(sections.has(key)&&['[config dof]','[tablevariables]'].includes(key))throw Error('Duplicate '+text);
   section={from,end:bytes.length};sections.set(key,section);continue;
  }
  if(!section||!text||/^[#;]/.test(text))continue;
  const map=section===sections.get('[config dof]')?rows:section===sections.get('[tablevariables]')?variables:null;
  if(!map)continue;
  const comma=line.indexOf(',');
  if(comma<1)throw Error('Expected a labeled DOF row near byte '+from);
  const name=line.slice(0,comma).trim(),key=name.toLowerCase();
  if(map.has(key))throw Error('Duplicate ID '+name);
  map.set(key,{from,end,line,name,value:line.slice(comma+1)});
 }
 if(!sections.has('[config dof]'))throw Error('Missing [Config DOF].');
 return {rows,variables,sections,eol:eol||'\r\n'};
}

function previewDofRows(index,game,value){
 return [game.rom,...game.aliases].map(rom=>{
  const key=rom.toLowerCase(),old=index.rows.get(key),vars=index.variables.get(key);
  const name=old?.name||rom,table=game.rules[65]||'';
  const conflict=old&&old.value!==value||vars&&(vars.value!==table||vars.name!==name);
  return {rom,old,vars,line:name+','+value,table:table?name+','+table:'',
   state:conflict?'conflict':!old||table&&!vars?'add':'same'};
 });
}
if(typeof module!=='undefined')module.exports={indexDofIni,previewDofRows};
