// The Missing Midnight. Install this file in a NEW, private spreadsheet.
// Run setup once in the editor. Never copy the teacher key into the website.
const STORE = PropertiesService.getScriptProperties();
const ANSWERS = [[1,0],[2,1],[1,2],[0,1],[2,0],[1,'120'],[2,0],['FRIENDS']];
const LAST = ANSWERS.length;
const COLS = ['Madrid','Scotland','Japan','Rome','China','New York','Edinburgh','Final'];
function setup(){
  const book=SpreadsheetApp.getActiveSpreadsheet();
  if(!book)throw Error('Open Apps Script from Extensions in the spreadsheet.');
  const secret=STORE.getProperty('key')||Utilities.getUuid().replace(/-/g,'').slice(0,16);
  STORE.setProperties({book:book.getId(),key:secret});
  const tab=book.getSheetByName('Midnight · Host')||book.insertSheet('Midnight · Host');
  tab.getRange(1,1,3,2).setValues([['The Missing Midnight','Private · do not share'],['Host key',secret],['Results','One tab per completed session']]);
  tab.getRange('A1:B1').setBackground('#102f43').setFontColor('#ffffff').setFontWeight('bold');
  tab.setColumnWidths(1,2,260);
}
function doGet(){return ContentService.createTextOutput('The Missing Midnight · use the game page to play.')}
function doPost(e){
  let out;
  try{
    const body=e.postData.contents;
    if(body.length>1500)throw Error('Too large');
    out=handle_(JSON.parse(body));
  }catch(err){out={error:'The server could not complete this request. Retry or ask the host to check Apps Script.',retry:true}}
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
function playerList_(props){
  return Object.keys(props).filter(k=>k.startsWith('p_')).map(k=>JSON.parse(props[k]));
}
function evaluate_(p,r){
  let hits=0,attempted=0,marks=[],raw=[];
  ANSWERS.slice(0,r).forEach((key,i)=>{
    const entry=p.rounds[i+1];
    key.forEach((v,j)=>{
      const given=entry?entry[j]:null, ok=given===v;
      hits+=Number(ok);attempted+=Number(!!entry);
      marks.push(entry?Number(ok):'');
      raw.push(given===null?'':typeof given==='number'?'ABC'[given]:i===5?given.split('').map(c=>'ABC'[c]).join(''):given);
    });
  });
  return {hits,attempted,marks,raw};
}
function view_(meta,props,token,host){
  const r=Math.min(meta.stage,LAST), n=ANSWERS.slice(0,r).flat().length;
  const counts=Array(n).fill(0), totals=Array(n).fill(0);
  let me=null;
  const board=playerList_(props).map(p=>{
    const a=evaluate_(p,r);
    a.marks.forEach((v,i)=>{if(v!==''){counts[i]+=v;totals[i]++}});
    const mine=!host&&p.id===token;
    if(mine)me=p.rounds;
    return {name:p.name,score:a.hits*100,done:!!p.rounds[r],mine};
  }).sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name));
  if(!host&&!me)return {error:'Your place was not found. Please rejoin.',expired:true};
  return {stage:meta.stage,room:meta.room,saved:!!meta.saved,board,me,counts:host?counts:null,totals:host?totals:null};
}
function handle_(req){
  const action=req.action, host=['open','advance','new','save','host'].includes(action);
  if(!host&&!['join','submit','poll'].includes(action))return {error:'Unknown operation.'};
  const lock=LockService.getScriptLock(), write=!['poll','host'].includes(action);
  if(write&&!lock.tryLock(6000))return {error:'The post office is busy. Please retry.',retry:true};
  try{
    let props=STORE.getProperties();
    if(!props.key||!props.book)return {error:'Run setup in Apps Script first.'};
    if(host&&props.key!==req.key)return {error:'Check your private host key.'};
    if(!host&&!/^[a-f0-9]{32}$/.test(String(req.token)) )return {error:'Invalid player ID.'};
    let m=JSON.parse(props.game||'null');
    if((action==='open'&&!m)||(action==='new'&&m&&m.stage===LAST+1&&req.room===m.room&&m.saved)){
      const last=m&&m.room;
      let room;
      do{room=String(Math.floor(100000+Math.random()*900000))}while(room===last);
      m={room,stage:0,stamp:Date.now(),saved:false};
      props={book:props.book,key:props.key,game:JSON.stringify(m)};
      STORE.setProperties(props,true);
    }
    if(!m||(action!=='open'&&action!=='new'&&req.room!==m.room))return {error:'Room not found. Check the six digits or ask your host.',expired:true};
    const id='p_'+req.token;
    let p=!host&&props[id]?JSON.parse(props[id]):null;
    if(action==='join'&&!p){
      if(m.stage!==0)return {error:'This room has already started. Use your original browser to reconnect.'};
      const name=String(req.name||'').trim().replace(/ +/g,' ');
      if(!/^[A-Za-zА-Яа-яЁё0-9][ A-Za-zА-Яа-яЁё0-9._-]{0,17}$/.test(name))return {error:'Use 1–18 letters or digits. Start with a letter or digit.'};
      const players=playerList_(props);
      if(players.some(x=>x.name.toLowerCase()===name.toLowerCase()))return {error:'This nickname is taken. Try another.'};
      if(players.length>=30)return {error:'This room already has 30 players.'};
      p={name,id:req.token,rounds:{}};
      STORE.setProperty(id,props[id]=JSON.stringify(p));
    }
    if(action==='submit'){
      if(!p)return {error:'Please rejoin.',expired:true};
      if(req.stage===m.stage&&m.stage>=1&&m.stage<=LAST&&!p.rounds[m.stage]){
        const vals=req.answers, key=ANSWERS[m.stage-1];
        if(!Array.isArray(vals)||vals.length!==key.length||!vals.every((v,j)=>{
          if(typeof key[j]==='number')return [0,1,2].includes(v);
          return typeof v==='string'&&v.split('').sort().join('')===key[j].split('').sort().join('');
        }))return {error:'Complete the whole letter first.'};
        p.rounds[m.stage]=vals;
        STORE.setProperty(id,props[id]=JSON.stringify(p));
      }
    }
    if(action==='advance'&&req.stage===m.stage&&m.stage<=LAST){
      if(!playerList_(props).length)return {error:'Wait for at least one player.'};
      m.stage++;
      STORE.setProperty('game',JSON.stringify(m));
    }
    if((action==='advance'||action==='save'||action==='open')&&m.stage===LAST+1&&!m.saved){
      try{
        exportResults_(props,m);
        m.saved=true;STORE.setProperty('game',JSON.stringify(m));
      }catch(err){console.error(err)}
    }
    return view_(m,props,req.token,host);
  }finally{if(write)lock.releaseLock()}
}
function exportResults_(props,m){
  const book=SpreadsheetApp.openById(props.book);
  const title='Room '+m.room+' · '+m.stamp;
  const tab=book.getSheetByName(title)||book.insertSheet(title);
  const q=COLS.flatMap((x,i)=>ANSWERS[i].map((_,j)=>x+' '+(j+1)));
  const header=['Place','Nickname','Points','Correct','Attempted','Score / 15','Accuracy',...q,...q.map(x=>'Choice · '+x)];
  const rows=playerList_(props).map(p=>({name:p.name,...evaluate_(p,LAST)})).sort((a,b)=>b.hits-a.hits||a.name.localeCompare(b.name));
  let rank=0;
  const data=rows.map((p,i)=>{
    if(!i||p.hits!==rows[i-1].hits)rank=i+1;
    return [rank,p.name,p.hits*100,p.hits,p.attempted,p.hits/15,p.attempted?p.hits/p.attempted:'',...p.marks,...p.raw];
  });
  const width=header.length;
  if(tab.getMaxColumns()<width)tab.insertColumnsAfter(tab.getMaxColumns(),width-tab.getMaxColumns());
  tab.getRange(2,2,data.length,1).setNumberFormat('@');
  tab.getRange(1,1,data.length+1,width).setValues([header,...data]);
  tab.getRange(1,1,1,width).setBackground('#102f43').setFontColor('#ffffff').setFontWeight('bold');
  tab.getRange(2,6,data.length,2).setNumberFormat('0.0%');
  tab.setFrozenRows(1);tab.setFrozenColumns(2);tab.setColumnWidths(1,width,145);tab.setColumnWidth(2,185);
  SpreadsheetApp.flush();
}
