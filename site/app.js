'use strict';
const $=id=>document.getElementById(id);
const app=$('app'), nav=$('nav'), modal=$('info');
const esc=v=>String(v).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const art=i=>(window.INLINE_ART||[])[i]||'images/'+i+'.webp';
const stageCount=8, alphabet='ABC', api=window.MIDNIGHT_API.trim();
let mode='home',state=null,auth={},busy=false,revision=0,pollTimer,noticeTimer,sub=0,choice=[null,null],tiles=[];
const param=new URLSearchParams(location.search),initialRoom=(param.get('room')||'').replace(/[^0-9]/g,'').slice(0,6);
const session={get(k){try{return localStorage.getItem('mp:'+k)}catch{}},put(k,v){try{localStorage.setItem('mp:'+k,v)}catch{}}};
function rand(){return [...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('')}
function button(action,text,cls='',off=false){return '<button type="button" data-act="'+action+'" class="'+cls+'" '+(off?'disabled':'')+'>'+text+'</button>'}
function say(msg){clearTimeout(noticeTimer);$('notice').textContent=msg;if(msg)noticeTimer=setTimeout(()=>say(''),6500)}
function show(content){$('body').innerHTML=content;if(!modal.open)modal.showModal()}
function dismiss(){if(modal.open)modal.close()}
function scene(i,extra='',compact=false){return '<div class="scene '+(compact?'compact':'')+'"><img src="'+art(i)+'" alt="'+esc(i>0&&i<8?archive[i-1].alt:i===8?'Gold fireworks above the clock tower.':'A fox with a sealed letter in the snow.')+'">'+extra+'</div>'}
function route(r){return '<div class="route" aria-label="Stage '+r+' of 8">'+Array.from({length:8},(_,i)=>'<span class="'+(i<r-1?'past':i===r-1?'active':'')+'"></span>').join('')+'</div>'}
function links(d){return [d.source,d.more].filter(Boolean).map(a=>'<a href="'+a[1]+'" rel="noopener noreferrer" target="_blank">'+a[0]+'</a>').join(' · ')}
function stamp(d){return '<span class="stamp">'+d.word.slice(0,d.idx)+'<b>'+d.word[d.idx]+'</b>'+d.word.slice(d.idx+1)+'</span>'}
function home(){
 mode='home';state=null;auth={};revision++;clearTimeout(pollTimer);dismiss();say('');nav.innerHTML=button('rules','How to play','link');app.className='';
 app.innerHTML=`<section class="cover panel"><div class="photo"><img src="${art(0)}" alt="A fox carrying a sealed envelope on the snowy rooftops"><div class="postmark">31 DEC &nbsp; · &nbsp; 23:59</div></div>
 <div class="intro stack"><div class="eyebrow">A New Year’s Eve mystery</div><h1>The Missing<br><em>Midnight</em></h1>
 <p class="lead">The clock has stopped. A fox drops seven letters from the city archive at your feet. Someone has torn the last word out of the clockmaker’s note.</p>
 <div class="rule"></div><p>Investigate seven traditions. Collect the letters hidden in the postmarks and restart the clock.</p>
 <div class="actions">${window.INLINE_ART?button('solo','Play solo','primary'):button('join','Join a room','primary')+button('solo','Play solo')}</div></div></section>
 <div class="foot">${window.INLINE_ART?'<span class="small">Solo edition</span>':button('host','Host a game','link')}<span class="small">✦</span>${button('sources','Archive sources','link')}</div>`;
 window.scrollTo(0,0);
}
function rules(){show(`<div class="stack"><h2>How to play</h2><p>${window.INLINE_ART?'Open seven letters at your own pace. Each one contains two clues.':'Join with your six-digit room code and a nickname. Your host opens each of seven letters for everyone at once. In solo mode you set the pace.'}</p><p>Read the witness account. Tap a marker, select an answer or put events in order. You can go back before you seal the letter. Sealed answers are final.</p><p>Each correct answer earns <strong>100 points</strong>. The last word is worth another 100. The maximum is <strong>1,500</strong>. Equal scores share a place. There is no speed bonus.</p><p>All seven stamps will be available in the final puzzle. During a live game, open the ranking to check your place.</p><p class="small">In a live game the class sees your nickname and score. Your teacher receives your answers. Use a nickname, never personal details. Return in the same browser if disconnected.</p></div>`)}
function sources(){show('<div class="stack"><h2>Archive sources</h2><p>The letters and the clockmaker are fictional. The illustrations are artistic interpretations. These references document the traditions and the different versions of the stories.</p>'+archive.map(d=>'<div class="tight"><h3>'+d.place+'</h3>'+links(d)+'</div>').join('')+'</div>')}
function entrance(host){
 mode=host?'hostForm':'joinForm';nav.innerHTML=button('home','Home','link');
 const setup=!api;
 app.innerHTML=`<section class="panel narrow">${scene(0,'',true)}<div class="pad stack"><div class="eyebrow">${host?'For the teacher':'Midnight Post'}</div><h2>${host?'Open the archive':'Join a room'}</h2>
 ${setup?`<p>Live play needs a Google Apps Script connection. You can play the entire mystery solo now.</p>
 <details class="tight" ${host?'open':''}><summary>Настройка для преподавателя</summary><p lang="ru">Возьмите папку google из архива игры. В новой Google Таблице откройте Apps Script, вставьте Code.gs и запустите setup. Разверните веб-приложение, затем вставьте его адрес /exec в config.js на сайте. Ключ ведущего появится на листе Midnight · Host.</p></details>${button('solo','Play solo','primary block')}`:
 `<form id="enter" class="stack">${host?`<p>Enter the private key from your spreadsheet to create or resume the room.</p><label>Host key<input required type="password" id="key" maxlength="80" autocomplete="off"></label>`:
 `<label>Room code<input required id="room" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" placeholder="Six digits" value="${initialRoom}" autocomplete="off"></label><label>Nickname<input id="nickname" maxlength="18" placeholder="e.g. NorthStar" autocomplete="off" value="${esc(session.get('nickname')||'')}"></label><p class="small">The group sees your nickname and score. Your host receives your answers. Choose a nickname without personal details.</p>`}
 <button class="primary block" type="submit">${host?'Open room':'Join room'}</button></form>`}
 ${button('home','Back to the start','link')}</div></section>`;
 window.scrollTo(0,0);
}
function ranking(){
 let rank=0;
 return '<div class="board">'+(state.board.map((p,i)=>{
 if(!i||state.board[i-1].score!==p.score)rank=i+1;
 return '<div class="rank '+(p.mine?'mine':'')+'"><b>'+(state.stage?rank:'·')+'</b><span class="name">'+esc(p.name)+(p.mine?' (you)':'')+(p.done&&state.stage<9?' <span class="pill">✓</span>':'')+'</span><strong>'+p.score+(state.stage>0&&(p.done||state.stage===9)?' <small>· '+Math.round(p.score/Math.min(state.stage*2,15))+'%</small>':'')+'</strong></div>'}).join('')||'<p>Waiting for the first player…</p>')+'</div>';
}
function boardPanel(){return `<section class="panel pad stack"><div class="line"><h3>${state.stage===0?'Players':state.stage===9?'Final ranking':'Live ranking'}</h3><span class="tag" id="nplayers">${state.board.length} joined</span></div><div id="ranking">${ranking()}</div></section>`}
function myscore(){return state.board.find(p=>p.mine)?.score||0}
function navbar(){
 nav.innerHTML=mode==='host'?'<span class="badge">Room '+state.room+'</span>'+button('leave','Exit','link'):mode==='solo'?'<span class="small">Solo</span>'+button('leave','Exit','link'):button('ranking','<span id="myscore">'+myscore()+'</span> pts · Rank','badge')+button('leave','Exit','link');
}
function lobby(){app.innerHTML=`<div class="duo"><section class="panel">${scene(0)}<div class="pad stack"><div class="eyebrow">Room ${state.room} · 23:59</div><h2>The Missing Midnight</h2><p>Seven letters. One missing word. Find a partner and predict what a sailor’s watch might have to do with New Year’s Eve.</p><div class="wait">Waiting for the host to start</div>${button('rules','How to play','link')}</div></section>${boardPanel()}</div>`}
function solo(){
 state={stage:1,me:{},board:[{name:'You',mine:true,score:0}]};mode='solo';fresh();
}
function fresh(){
 dismiss();choice=[null,null];sub=0;tiles=[];render();window.scrollTo(0,0)
}
function render(){
 app.className='play';navbar();
 if(mode==='host')return hostView();
 const r=state.stage;
 if(r===0)return lobby();
 if(r===9)return results();
 if(state.me[r])return feedback();
 if(r===8)return lockView();
 letter();
}
function letter(){
 const r=state.stage,d=archive[r-1],q=d.q[sub],pins=Array.isArray(q[2]),order=q[2]==='order',v=choice[sub],seq=v||'';
 const markers=pins?q[2].map(([x,y],i)=>`<button type="button" data-act="pick${i}" class="pin" style="left:${x}%;top:${y}%" aria-label="${alphabet[i]} · ${q[1][i]}" aria-pressed="${v===i}">${alphabet[i]}</button>`).join(''):'';
 const options=q[1].map((t,i)=>`<button type="button" class="choice" data-act="pick${i}" aria-pressed="${order?seq.includes(i):v===i}"><i>${order?(seq.includes(i)?seq.indexOf(i)+1:'·'):alphabet[i]}</i>${t}</button>`).join('');
 const ready=order?seq.length===3:v!==null;
 app.innerHTML=route(r)+`<div class="duo"><section class="panel">${scene(r,markers,!pins)}<div class="pad stack"><div class="eyebrow">Letter 0${r} / 07 &nbsp; · &nbsp; ${d.place}</div><h2>${d.title}</h2><blockquote>“${d.note}”</blockquote></div></section>
 <section class="panel pad stack" id="task"><div class="line"><span class="eyebrow">Clue ${sub+1} of 2</span><span class="small">${mode==='solo'?myscore()+' pts':'Room '+state.room}</span></div><h3>${q[0]}</h3>
 ${pins?'<p class="small">Select a marker on the picture or its label below.</p>':''}
 ${order?'<p class="small">Tap each event in turn. Tap a numbered event again to remove it.</p>':''}
 <div class="tight">${options}</div><div class="actions">${sub?button('back','Back'):''}${button(sub?'submit':'second',sub?'Seal letter':'Next clue','primary',!ready)}</div><p class="small">${sub?'Sealing submits both answers.':'You can review this answer before sealing.'}</p></section></div>`;
}
function choose(i){
 const q=archive[state.stage-1].q[sub];
 if(q[2]==='order'){const s=choice[sub]||'';choice[sub]=s.includes(i)?s.replace(i,''):s+i}
 else choice[sub]=i;
 const y=window.scrollY;letter();window.scrollTo(0,y);
 if(window.innerWidth<=760&&Array.isArray(q[2])&&y<100)$('task').scrollIntoView({block:'nearest'});
}
function lockView(){
 const word=tiles.map(i=>archive[i].word[archive[i].idx]).join('');
 app.innerHTML=route(8)+`<div class="duo"><section class="panel">${scene(0,'',true)}<div class="pad stack"><div class="eyebrow">The clockmaker’s note</div><h2>One minute left</h2><blockquote>“I built this clock to remind you who you make time for. Bring the seven seals together. Tonight, raise a glass to old …”</blockquote></div></section>
 <section class="panel pad stack"><h3>Recover the missing word</h3><p>Tap the seven stamped letters in order. The final word is worth 100 points.</p><div class="seal" aria-live="polite">${word.padEnd(7,'·')}</div>
 <div class="tiles">${archive.map((d,i)=>button('tile'+i,d.word[d.idx],'tile',tiles.includes(i))).join('')}</div><div class="actions">${button('undo','Undo','',!tiles.length)}${button('clear','Clear','',!tiles.length)}</div>${button('submit','Turn the key','primary block',tiles.length!==7)}
 <details><summary>Inspect the postmarks</summary><div class="tight">${archive.map(d=>'<div class="line"><span>'+d.place+'</span>'+stamp(d)+'</div>').join('')}</div></details></section></div>`;
}
function answerText(q,v){return q[2]==='order'?v.split('').map(i=>q[1][i]).join(' · '):q[1][v]}
function explanation(d,a){
 return d.q.map((q,j)=>`<div class="answer tight"><p class="small">${q[0]}</p><div class="${a?(a[j]===d.key[j]?'good':'bad'):'gold'}">${a?(a[j]===d.key[j]?'Correct · +100':'Your choice · '+answerText(q,a[j])):'Clue '+(j+1)}</div><strong>${answerText(q,d.key[j])}</strong><p>${d.why[j]}</p></div>`).join('')
}
function feedback(){
 const r=state.stage,a=state.me[r],d=archive[r-1],fin=r===8,points=100*a.filter((v,j)=>v===(fin?finalWord:d.key[j])).length;
 app.innerHTML=route(r)+`<div class="duo"><section class="panel">${scene(fin?8:r,'',true)}<div class="pad stack"><div class="line"><span class="eyebrow">${fin?'The clock strikes twelve':d.place+' · filed'}</span><span class="scoreline">+${points} pts</span></div>
 ${fin?'<h2>Happy New Year!</h2><p>Your toast sets the hands in motion. The fox carries the last invitation to an old friend.</p>':'<h2>'+d.title+'</h2><div class="line"><span class="small">Postmark recovered</span>'+stamp(d)+'</div><p class="fragment">'+fragments[r-1]+'</p>'}
 </div></section><section class="panel pad stack">${fin?`<h3>${points?'You unlocked the clock.':'The fox found the missing word.'}</h3><p>Your word was <strong>${esc(a[0])}</strong>. The note reads “Tonight, raise a glass to old <strong>FRIENDS</strong>.”</p>`:explanation(d,a)}
 <div class="answer tight"><div class="eyebrow">Discuss</div><h3>${fin?'Which custom would you take home, and what would you change about it?':d.ask}</h3></div>
 ${mode==='solo'?button('next',fin?'See results':r===7?'Open the final note':'Open next letter','primary block'):'<div class="wait">Waiting for your host</div>'+button('ranking','See live ranking','block')}
 ${fin?'':'<div class="small">'+links(d)+'</div>'}</section></div>`;
}
function results(){
 const me=state.me,pts=myscore(),attempts=Object.values(me).flat().length;
 const rank=state.board.findIndex(p=>p.score===pts)+1;
 app.innerHTML=`<div class="duo"><section class="panel">${scene(8,'',true)}<div class="pad stack"><span class="eyebrow">00:00 &nbsp; · &nbsp; 1 January</span><h2>Midnight restored</h2><div class="summary">${pts} / 1,500</div><p>${pts/100} correct &nbsp; · &nbsp; ${15-attempts} skipped &nbsp; · &nbsp; ${Math.round(pts/15)}% overall</p>
 ${mode==='solo'?button('solo','Play again','primary block'):'<h3>Place '+rank+' of '+state.board.length+'</h3>'}
 ${button('home','Return home','block')}</div></section><div class="stack">${mode==='solo'?'':boardPanel()}<section class="panel pad stack"><h3>Your archive</h3>
 ${archive.map((d,i)=>`<details><summary>${d.place} · ${me[i+1]?me[i+1].filter((x,j)=>x===d.key[j]).length+' / 2':'Skipped'}</summary><div class="stack">${explanation(d,me[i+1])}<div class="small">${links(d)}</div></div></details>`).join('')}
 <details><summary>Final word · ${me[8]?Number(me[8][0]===finalWord)+' / 1':'Skipped'}</summary><p>${me[8]?'Your word was '+esc(me[8][0])+'. ':''}The missing word was FRIENDS.</p></details></section></div></div>`;
}
function roomLink(){
 const u=new URL(location.href);u.search='';u.hash='';u.searchParams.set('room',state.room);return u.href;
}
function qr(){
 if(location.protocol==='file:')return '<p>Open the published page to share the QR code.</p>';
 try{
 const code=new LocalQR(-1,0);code.addData(roomLink());code.make();const n=code.getModuleCount();let path='';
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(code.isDark(y,x))path+='M'+x+' '+y+'h1v1h-1z';
 return '<div class="qr"><svg role="img" aria-label="Join this room" viewBox="-4 -4 '+(n+8)+' '+(n+8)+'" shape-rendering="crispEdges"><rect x="-4" y="-4" width="100%" height="100%" fill="white"/><path fill="#041a2c" d="'+path+'"/></svg></div>';
 }catch{return '<p>Share the room link below.</p>'}
}
function nDone(){return state.board.filter(p=>p.done).length}
function stats(){
 const r=state.stage;
 if(!r)return '';
 const start=r===9?0:(r-1)*2;
 const tries=state.totals.reduce((v,n)=>v+n,0),hits=state.counts.reduce((v,n)=>v+n,0);
 const group='<p class="small">Group accuracy · '+(tries?Math.round(100*hits/tries)+'%':'No answers yet')+'</p>';
 return group+state.counts.slice(start).map((v,k)=>{
 const n=k+start,total=state.totals[n],pct=total?Math.round(100*v/total):0;
 return `<div class="tight"><div class="line small"><span>${n===14?'Final word':archive[Math.floor(n/2)].place+' · '+(n%2+1)}</span><span>${v}/${total} correct ${total?' · '+pct+'%':''}</span></div><div class="bar"><div style="width:${pct}%"></div></div></div>`
 }).join('');
}
function hostView(){
 const r=state.stage,d=archive[r-1];
 const action=button('advance',!r?'Start together':r===7?'Open the final note':r===8?'Finish & save results':'Open next letter','primary block',!state.board.length);
 app.innerHTML=`<div class="duo"><section class="panel">
 ${!r?`<div class="pad center stack"><span class="eyebrow">Scan to join</span><h2>The Missing Midnight</h2><div class="code">${state.room}</div>${qr()}<p class="small wrap">${esc(roomLink())}</p>${button('copy','Copy invitation link','link')}${action}</div>`:
 r===9?`${scene(8,'',true)}<div class="pad stack"><h2>Midnight restored</h2><p class="${state.saved?'good':'bad'}">${state.saved?'Results saved to Google Sheets.':'Saving failed. Retry before starting another room.'}</p>${state.saved?button('new','Create a new room','primary block'):button('save','Retry saving','primary block')}<div class="tight" id="stats">${stats()}</div></div>`:
 `${scene(r===8?0:r,'',true)}<div class="pad stack"><div class="eyebrow">${r===8?'Final puzzle':'Letter '+r+' of 7'}</div><h2>${r===8?'The clockmaker’s note':d.place+' · '+d.title}</h2>
 <p id="progress">${nDone()} of ${state.board.length} submitted</p>${action}<div class="stack" id="stats">${stats()}</div><details class="stack"><summary>Reveal answers &amp; discuss</summary>${d?explanation(d)+'<h3>'+d.ask+'</h3>':'<h3>FRIENDS</h3><p>Which custom would you take home? Why?</p>'}</details></div>`}
 </section><div class="stack">${boardPanel()}<div class="line"><div class="small" id="sync">${r===9?'Room closed':'Live · updates automatically'}</div>${r===9?'':button('refresh','Refresh','link')}</div></div></div>`;
}
function refreshParts(){
 if($('myscore'))$('myscore').textContent=myscore();
 for(const id of ['ranking','liveboard'])if($(id))$(id).innerHTML=ranking();
 if($('nplayers'))$('nplayers').textContent=state.board.length+' joined';
 if($('progress'))$('progress').textContent=nDone()+' of '+state.board.length+' submitted';
 if($('stats'))$('stats').innerHTML=stats();
 if($('sync'))$('sync').textContent='Updated '+new Date().toLocaleTimeString();
 const advance=document.querySelector('[data-act="advance"]');if(advance)advance.disabled=!state.board.length;
}
function active(){return ['host','player'].includes(mode)&&state&&state.stage<9}
function schedule(){
 clearTimeout(pollTimer);
 if(active()&&!document.hidden)pollTimer=setTimeout(()=>network(mode==='host'?'host':'poll',{},true),(mode==='host'?4100:6500)+Math.random()*2100);
}
let polling=false;
async function network(action,extra={},quiet=false){
 if(busy||(quiet&&polling))return;
 if(!quiet){busy=true;revision++;say('');document.body.setAttribute('aria-busy','true');document.querySelectorAll('#app button, #info button').forEach(b=>{if(!b.disabled){b.dataset.busy='1';b.disabled=true}});const go=action==='poll'||action==='host'?null:document.querySelector('#enter button, [data-act="submit"], [data-act="advance"], [data-act="save"], [data-act="new"]');if(go){go.dataset.original=go.innerHTML;go.textContent='Connecting…'}}
 else polling=true;
 clearTimeout(pollTimer);
 const rev=revision, packet={action,...auth,...extra};
 try{
  let result;
  for(let attempt=0;attempt<2;attempt++){
   const control=new AbortController(),timer=setTimeout(()=>control.abort(),18000);
   try{
    const res=await fetch(api,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},credentials:'omit',cache:'no-store',redirect:'follow',body:JSON.stringify(packet),signal:control.signal});
    result=await res.json();
    if(!result.retry||quiet||attempt)break;
   }catch(e){if(quiet||attempt)throw e}
   finally{clearTimeout(timer)}
   if(rev!==revision)return;
   await new Promise(resolve=>setTimeout(resolve,650+Math.random()*1300));
  }
  if(rev!==revision)return;
  if(result.error){
   if(result.expired&&active()){home()}
   say(result.error);return;
  }
  if(!Array.isArray(result.board)||!Number.isInteger(result.stage))throw Error('Invalid game response');
  const before=state?.stage;
  const previously=state?.me?.[before];
  if(action==='open'){mode='host';auth={key:packet.key,room:result.room}}
  if(action==='new')auth.room=result.room;
  if(action==='join'){mode='player';auth={room:result.room,token:packet.token};session.put('nickname',result.board.find(x=>x.mine)?.name||'');session.put('id'+result.room,packet.token)}
  state=result;
  if(before!==result.stage||!!previously!==!!result.me?.[result.stage]||action==='save'||action==='new'){
    fresh();
    if(action==='submit'&&before!==result.stage&&!result.me[before])say('The host closed that letter before your answers arrived.');
  }else refreshParts();
 }catch(e){
  if(rev===revision)say(quiet?'Connection interrupted. Reconnecting…':'Could not connect. Check your network and the public /exec address, then retry.');
 }finally{
  if(quiet)polling=false;
  else{
   busy=false;document.body.removeAttribute('aria-busy');
   document.querySelectorAll('[data-busy]').forEach(b=>{b.disabled=false;delete b.dataset.busy;if(b.dataset.original){b.innerHTML=b.dataset.original;delete b.dataset.original}});
   if(mode==='host'&&state&&state.stage===0)refreshParts()
  }
  if(rev===revision)schedule();
 }
}
function sendAnswers(){
 const r=state.stage;
 const a=r===8?[tiles.map(i=>archive[i].word[archive[i].idx]).join('')]:choice.slice();
 if(a.includes(null)||r===8&&a[0].length!==7||r===6&&a[1].length!==3)return;
 if(mode==='player')return network('submit',{stage:r,answers:a});
 state.me[r]=a;state.board[0].score+=a.filter((v,j)=>v===(r===8?finalWord:archive[r-1].key[j])).length*100;fresh()
}
document.addEventListener('submit',e=>{
 if(e.target.id!=='enter')return;
 e.preventDefault();
 if(mode==='hostForm')network('open',{key:$('key').value.trim()});
 else{
 const room=$('room').value,name=$('nickname').value.trim(),old=session.get('id'+room);
 if(!name&&!old)return say('Enter a nickname first.');
 const token=old||rand();session.put('id'+room,token);
 network('join',{room,name,token})
 }
});
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]');if(!b||b.disabled||busy)return;
 const a=b.dataset.act;
 if(a.startsWith('pick'))return choose(+a.slice(-1));
 if(a.startsWith('tile')){tiles.push(+a.slice(-1));lockView();return}
 switch(a){
 case 'home':home();break;
 case 'leave':if(state.stage===9)return home();show('<div class="stack"><h3>Leave this screen?</h3><p>'+(mode==='solo'?'Your solo progress will be lost.':mode==='host'?'The room stays open. Use the host key to return.':'Rejoin with the same code in this browser. Only sealed answers are saved.')+'</p>'+button('home','Leave','block')+button('cancel','Stay','primary block')+'</div>');break;
 case 'cancel':dismiss();break;
 case 'rules':rules();break;
 case 'sources':sources();break;
 case 'join':entrance(false);break;
 case 'host':entrance(true);break;
 case 'solo':solo();break;
 case 'second':case 'back':sub=a==='second'?1:0;letter();window.scrollTo(0,0);if(sub&&window.innerWidth<=760)$('task').scrollIntoView({block:'nearest'});break;
 case 'submit':sendAnswers();break;
 case 'next':state.stage++;fresh();break;
 case 'clear':tiles=[];lockView();break;
 case 'undo':tiles.pop();lockView();break;
 case 'ranking':show('<div class="stack"><h2>Room '+state.room+'</h2><div id="liveboard">'+ranking()+'</div><p class="small">Equal scores share a place. A tick marks a sealed letter. Percentages include all questions opened so far.</p>'+button('refresh','Refresh','block')+'</div>');break;
 case 'copy':navigator.clipboard?.writeText(roomLink()).then(()=>say('Invitation copied.')).catch(()=>say('Select and copy the link under the QR code.'));if(!navigator.clipboard)say('Select and copy the link under the QR code.');break;
 case 'refresh':network(mode==='host'?'host':'poll');break;
 case 'advance':
 if(state.stage>0&&nDone()<state.board.length){
 show('<div class="stack"><h3>Close this round?</h3><p>'+(state.board.length-nDone())+' player(s) still have unsealed answers. These will count as skipped.</p>'+button('cancel','Keep waiting','primary block')+button('force','Close round','block')+'</div>');break;
 }
 case 'force':dismiss();network('advance',{stage:state.stage});break;
 case 'save':case 'new':network(a);break;
 }
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&active()&&!busy&&!polling)network(mode==='host'?'host':'poll',{},true)});
document.querySelector('.stars').innerHTML=Array.from({length:90},(_,i)=>'<i style="left:'+Math.random()*99+'%;top:'+Math.random()*100+'%;font-size:'+(i%5?5:10)+'px;animation-delay:-'+Math.random()*5+'s">'+(i%5?'•':'✦')+'</i>').join('');
home();if(initialRoom&&!window.INLINE_ART)entrance(false);
