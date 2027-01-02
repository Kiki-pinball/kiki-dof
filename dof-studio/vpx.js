// Read just the CFB directory, allocation metadata and GameStg/GameData.
// All lengths and chains come from the selected file and are bounded before allocation.
const vpxReader=(()=>{
 const end=0xfffffffe,free=0xffffffff,MiB=1024*1024;
 const view=bytes=>new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 function check(ok,message='Invalid or incomplete VPX container.'){
  if(!ok)throw Error(message);
 }
 async function gameData(file){
  async function read(at,size){
   check(at>=0&&at+size<=file.size);
   const data=new Uint8Array(await file.slice(at,at+size).arrayBuffer());
   check(data.length===size);return data;
  }
  const header=view(await read(0,512));
  check(header.getUint32(0)===0xd0cf11e0&&header.getUint32(4)===0xa1b11ae1,
   'Choose a VPX compound file with an embedded table script.');
  const u=i=>header.getUint32(i,true),sector=2**header.getUint16(30,true);
  check([512,4096].includes(sector)&&header.getUint16(28,true)===65534&&header.getUint16(32,true)===6&&u(56)===4096);
  const count=Math.floor(file.size/sector)-1,per=sector/4;
  const valid=id=>id>=0&&id<count;
  async function block(id){
   check(valid(id));return read((id+1)*sector,sector);
  }
  const fat=[],fatCount=u(44),cache=new Map();
  check(fatCount>0&&fatCount<=Math.min(count,131072));
  function append(table,at,slots){
   for(let i=0;i<slots&&fat.length<fatCount;i++){
    const id=table.getUint32(at+i*4,true);
    check(valid(id));fat.push(id);
   }
  }
  append(header,76,109);
  const difat=new Set();
  for(let id=u(68);fat.length<fatCount;){
   check(!difat.has(id)&&difat.size<u(72));difat.add(id);
   const next=view(await block(id));
   append(next,0,per-1);id=next.getUint32(sector-4,true);
  }
  async function link(id){
   const n=Math.floor(id/per);
   check(n<fat.length);
   if(!cache.has(n)){
    check(cache.size*sector<8*MiB);
    cache.set(n,view(await block(fat[n])));
   }
   return cache.get(n).getUint32(id%per*4,true);
  }
  async function chain(id,size,limit,mini){
   check(size===null||Number.isSafeInteger(size)&&size>=0&&size<=limit,'VPX stream exceeds the local analysis limit.');
   const step=mini?64:sector,seen=new Set(),pieces=[];
   while(id!==end){
    const offset=pieces.length*step;
    check(!seen.has(id)&&offset<(size??limit));seen.add(id);
    if(mini){
     check((id+1)*64<=mini.pool.length&&(id+1)*4<=mini.fat.byteLength);
     pieces.push(mini.pool.subarray(id*64,id*64+64));
     id=mini.fat.getUint32(id*4,true);
    }else{
     pieces.push(await block(id));id=await link(id);
    }
   }
   check(size===null||pieces.length===Math.ceil(size/step));
   const out=new Uint8Array(size??pieces.length*step);
   pieces.forEach((p,i)=>out.set(p.subarray(0,out.length-i*step),i*step));
   return out;
  }
  const dir=view(await chain(u(48),null,8*MiB));
  function entry(i){
   const at=i*128;
   check(at+128<=dir.byteLength);
   const d=n=>dir.getUint32(at+n,true),length=dir.getUint16(at+64,true);
   check(length>=2&&length<=64&&length%2===0);
   let name='';
   for(let j=0;j<length-2;j+=2)name+=String.fromCharCode(dir.getUint16(at+j,true));
   return {name:name.toLowerCase(),type:dir.getUint8(at+66),left:d(68),right:d(72),child:d(76),
    first:d(116),size:d(120)+(sector===4096?d(124)*2**32:0)};
  }
  function find(parent,name,type){
   const todo=[parent.child],seen=new Set();
   while(todo.length){
    const n=todo.pop();if(n===free)continue;
    check(!seen.has(n));seen.add(n);
    const e=entry(n);
    if(e.name===name&&e.type===type)return e;
    todo.push(e.left,e.right);
   }
   throw Error('No GameStg/GameData stream found in this file.');
  }
  const root=entry(0);check(root.type===5);
  const game=find(find(root,'gamestg',1),'gamedata',2);
  if(game.size>=4096)return chain(game.first,game.size,16*MiB);
  const pool=await chain(root.first,root.size,16*MiB);
  const miniFat=await chain(u(60),u(64)*sector,2*MiB);
  return chain(game.first,game.size,4096,{pool,fat:view(miniFat)});
 }
 function extract(data){
  const v=view(data);
  for(let at=0;at+8<=data.length;){
   const size=v.getUint32(at,true),tag=String.fromCharCode(...data.subarray(at+4,at+8));
   check(size>=4&&at+4+size<=data.length,'Unsupported or truncated VPX record.');
   if(tag==='ENDB')break;
   if(tag==='CODE'){
    check(at+12<=data.length);
    const length=v.getUint32(at+8,true);
    check(length>0&&length<=4*MiB&&at+12+length<=data.length&&(size===4||size===8+length),
     'The script is empty, incomplete or larger than 4 MiB.');
    return decodeScript(data.subarray(at+12,at+12+length));
   }
   at+=4+size;
  }
  throw Error('No embedded script found. External scripts are not read.');
 }

 function decodeScript(bytes){
  check(!bytes.some(b=>b<9||b>13&&b<32),'The script is not readable plain text.');
  try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
  catch{return new TextDecoder('windows-1252').decode(bytes)}
 }

 // Mask quoted strings before splitting statements or looking for function names.
 function mask(line){
  let out='',quoted=false;
  for(const ch of line){
   if(ch==='"')quoted=!quoted;
   if(!quoted&&ch==="'")break;
   out+=quoted||ch==='"'?'~':ch;
  }
  return out;
 }
 function args(text){
  let s=text.trim(),depth=0,start=0;
  const result=[],outer=s.startsWith('(');
  if(outer)s=s.slice(1);
  for(let i=0;i<s.length;i++){
   if(s[i]==='(')depth++;
   if(s[i]===')'){
    if(!depth){result.push(s.slice(start,i).trim());return result}
    depth--;
   }
   if(!depth&&s[i]===','){result.push(s.slice(start,i).trim());start=i+1}
  }
  if(outer||depth)return [];
  result.push(s.slice(start).trim());return result;
 }
 function analyze(script){
  const calls=[],games=new Set(),notes=new Set(),profiles=new Map();
  let proc='',pending='',start=0;
  const lines=script.split(/\r\n?|\n/);
  check(lines.length<=250000,'Too many script lines for this reader.');
  for(let i=0;i<lines.length;i++){
   const source=lines[i];
   check(source.length+pending.length<32768,'Script line too long for this reader.');
   if(!pending)start=i+1;
   const raw=pending+source,code=mask(raw);
   if(/\s_\s*$/.test(code)){pending=raw.slice(0,code.lastIndexOf('_'));continue}
   pending='';
   let offset=0;
   for(const part of code.split(':')){
    const original=raw.slice(offset,offset+part.length).trim();offset+=part.length+1;
    if(/^\s*Rem\b/i.test(part))break;
    const decl=/^\s*(?:(?:Public|Private|Static|Default)\s+)*(?:Sub|Function|Property\s+\w+)\s+(\w+)/i.exec(part);
    if(decl){proc=decl[1];continue}
    if(/^\s*End\s+(Sub|Function|Property)\b/i.test(part)){proc='';continue}
    if(/\b(?:ExecuteGlobal|Execute|Eval|GetTextFile)\b/i.test(part))notes.add('Dynamic code or external scripts referenced. Their contents were not analyzed.');
    const game=/^(?:Const\s+)?cGameName\s*=\s*"([\w.-]+)"$/i.exec(original);
    const constant=/^(?:(?:Public|Private)\s+)?Const\s+(\w+)\s*=\s*"([\w.-]+\/[\w./-]+)"$/i.exec(original);
    if(!proc&&constant)profiles.set(constant[1].toLowerCase(),constant[2]);
    const kiki=/^(?:Call\s+)?LoadKiki\s*\(?\s*(?:"([\w./-]+)"|(\w+))\s*\)?$/i.exec(original);
    if(game)games.add(game[1]);
    if(kiki){
     const profile=kiki[1]||profiles.get(kiki[2].toLowerCase());
     if(profile)games.add('kiki_'+profile.replaceAll('/','-').toLowerCase());
    }
    const pattern=/\b(SoundFXDOFALT|SoundFXDOF|KikiDOF|DOFALT|DOF|B2SSetData)\b/ig;
    let match,n=0;
    while((match=pattern.exec(part))){
     check(++n<=64&&calls.length<10000,'Too many calls for this reader.');
     const name=match[1],tail=part.slice(pattern.lastIndex);
     if(/^\s*=/.test(tail)||!tail.trim())continue;
     const params=args(tail.split(/\bElse\b/i,1)[0]),index=/^SoundFX/i.test(name)?1:0;
     const event=params[index],state=params[index+1],indirect=/^B2S/i.test(name);
     const id=/^\d{1,9}$/.test(event)?Number(event):null;
     const value=/^(DOFOn|DOFOff|DOFPulse|[012])$/i.test(state)?state:null;
     calls.push({line:start,procedure:proc||'Table script',name,event:id,state:value,
      status:indirect?(id===null||!value?'Indirect B2S · unresolved / dynamic':'Indirect B2S signal'):
       id===null||!value?'Unresolved / dynamic':'Literal',
      statement:original.slice(0,320)+(original.length>320?'…':'')});
    }
   }
  }
  if(pending)notes.add('The last continuation is incomplete.');
  return {games:[...games],calls,notes:[...notes]};
 }
 async function read(file){
  if(!/\.vbs$/i.test(file.name))return analyze(extract(await gameData(file)));
  check(file.size>0&&file.size<=4*MiB,'Choose a nonempty script up to 4 MiB.');
  return analyze(decodeScript(new Uint8Array(await file.arrayBuffer())));
 }
 return {analyze,read};
})();
if(typeof module!=='undefined')module.exports=vpxReader;
