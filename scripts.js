(function(){
var KEY='ptm_v1';
var CATS={sleep:['Sleep','#8B7BFF'],exercise:['Exercise','#19F5A0'],learn:['Learning','#18C8FF'],work:['Office work','#FF8A3D'],own:['Own work / ideas','#E65CFF'],personal:['Personal','#FFD23F']};
var DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
var uid=function(){return Math.random().toString(36).slice(2,8)};
var B=function(n,s,e,c){return{id:uid(),name:n,start:s,end:e,cat:c}};
function defaults(){return{
 shift:'gen',sleepT:{gen:8},
 profiles:{
  gen:{name:'My day',blocks:[]},
  },
 topics:[],v:2,
 done:{},log:{}}}
var S;
try{S=JSON.parse(localStorage.getItem(KEY))}catch(e){}
if(!S||!S.profiles)S=defaults();
if(S.profiles.wkend)delete S.profiles.wkend;
if(S.profiles.night)delete S.profiles.night;S.profiles.gen.name='My day';
if(S.v!==2){S.profiles.gen.blocks=[];S.topics=[];S.v=2}
var tab='today',ep='gen',ex='',armed=false,armT=0;
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
function $(s){return document.querySelector(s)}
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;')}
function tm(s){var a=s.split(':');return +a[0]*60+ +a[1]}
function f12(s){var m=tm(s),h=Math.floor(m/60),mm=m%60,ap=h>=12?'PM':'AM';h=h%12||12;return h+':'+(mm<10?'0':'')+mm+' '+ap}
function dur(b){return(tm(b.end)-tm(b.start)+1440)%1440}
function dh(b){var m=dur(b),h=Math.floor(m/60),r=m%60;return(h?h+'h':'')+(h&&r?' ':'')+(r?r+'m':'')||'0m'}
function segs(b){var s=tm(b.start),e=tm(b.end);return e>s?[[s,e]]:e<s?[[s,1440],[0,e]]:[]}
function sorted(bl){return bl.slice().sort(function(a,b){return tm(a.start)-tm(b.start)})}
function isoOf(d){return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2)}
function pkey(d){return'gen'}
function planFor(d,bi){
 var w=d.getDay(),pool=S.topics;
 if(w===0||w===6){var c=S.topics.filter(function(t){return t.level==='core'});if(c.length)pool=c}
 if(!pool.length)return[];
 var wk=Math.floor(d.getTime()/604800000),k=(wk*7+w)*2+bi*2;
 var a=pool[k%pool.length],b=pool[(k+1)%pool.length];return a===b?[a]:[a,b]}
function stats(bl){
 var c=new Uint8Array(1440),sl=0;
 bl.forEach(function(b){segs(b).forEach(function(g){for(var i=g[0];i<g[1];i++)c[i]++});if(b.cat==='sleep')sl+=dur(b)});
 var cov=0,ov=0;for(var i=0;i<1440;i++){if(c[i]>0)cov++;if(c[i]>1)ov++}
 return{cov:cov,ov:ov,sl:sl}}
function snap(){
 var d=new Date(),iso=isoOf(d),P=S.profiles[pkey(d)],dn=S.done[iso]||{};
 S.log[iso]={p:P.name,rows:sorted(P.blocks).map(function(b){return{n:b.name,s:b.start,e:b.end,d:!!dn[b.id]}})}}
function bar(bl){
 var h='',n=new Date(),p=(n.getHours()*60+n.getMinutes())/14.4;
 bl.forEach(function(b){segs(b).forEach(function(g){h+='<i style="left:'+g[0]/14.4+'%;width:'+(g[1]-g[0])/14.4+'%;background:'+CATS[b.cat][1]+'"></i>'})});
 return'<div class="bar">'+h+'<b style="left:'+p+'%"></b></div><div class="scale"><span>12 AM</span><span>6 AM</span><span>12 PM</span><span>6 PM</span><span>12 AM</span></div>'}

function conflict(cand,skipId){
 var own=[];S.profiles[ep].blocks.forEach(function(b){if(b.id===skipId)return;segs(b).forEach(function(g){for(var i=g[0];i<g[1];i++)own[i]=b})});
 var cs=segs(cand);for(var k=0;k<cs.length;k++)for(var i=cs[k][0];i<cs[k][1];i++)if(own[i])return own[i];
 return null}
function clashMsg(cand,skipId){
 if(cand.start===cand.end)return'Start and end can’t be the same time';
 var c=conflict(cand,skipId);return c?'Clashes with “'+c.name+'” ('+f12(c.start)+' – '+f12(c.end)+')':''}
function toast(m){var t=document.createElement('div');t.className='toast';t.textContent=m;document.body.appendChild(t);setTimeout(function(){t.remove()},2600)}
async function exportXlsx(){
 var rows=[['Date','Schedule','Activity','Start','End','Done']];
 Object.keys(S.log).sort().forEach(function(k){S.log[k].rows.forEach(function(r){rows.push([k,S.log[k].p,r.n,f12(r.s),f12(r.e),r.d?'Yes':'No'])})});
 if(rows.length===1){toast('Add a block first, then download');return}
 if(!window.XLSX){toast('Excel library not loaded. Check your internet connection');return}
 var ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=[{wch:12},{wch:12},{wch:26},{wch:10},{wch:10},{wch:7}];
 var wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'History');
 var name='my-time-manager.xlsx';
 try{
  var dl=window.claude&&await claude.use('downloads');
  if(dl){await dl.save({filename:name,data:XLSX.write(wb,{bookType:'xlsx',type:'array'})})}else{XLSX.writeFile(wb,name)}
  toast('Excel file ready')
 }catch(e){if(!e||e.code!=='declined')toast('Could not create the file')}
}
var fired={};
function gcal(b){
 var d=new Date(),y=isoOf(d).replace(/-/g,''),y2=isoOf(new Date(d.getTime()+86400000)).replace(/-/g,'');
 var t=function(m){m%=1440;return('0'+Math.floor(m/60)).slice(-2)+('0'+m%60).slice(-2)+'00'};
 var s=tm(b.start),e=s+dur(b);
 return'https://calendar.google.com/calendar/render?action=TEMPLATE&text='+encodeURIComponent(b.name)+'&dates='+y+'T'+t(s)+'/'+(e>=1440?y2:y)+'T'+t(e)+'&recur='+encodeURIComponent('RRULE:FREQ=DAILY')+'&details='+encodeURIComponent('From My Time Manager')}
function remRow(){
 var r=S.remind==null?10:S.remind;
 var o=[[-1,'Off'],[0,'At start time'],[5,'5 min before'],[10,'10 min before'],[15,'15 min before'],[30,'30 min before']].map(function(x){return'<option value="'+x[0]+'"'+(x[0]===r?' selected':'')+'>'+x[1]+'</option>'}).join('');
 return'<div class="flex" style="margin:10px 0"><span class="mu">Remind me</span><select data-rm="1">'+o+'</select></div><div class="mu" style="margin-bottom:8px">Alerts appear in the app while it’s open. Use + Calendar on a block for alerts when it’s closed.</div>'}
function beep(){try{var C=window.AudioContext||window.webkitAudioContext,c=new C(),o=c.createOscillator(),g=c.createGain();o.connect(g);g.connect(c.destination);o.frequency.value=880;g.gain.setValueAtTime(.15,c.currentTime);g.gain.exponentialRampToValueAtTime(.001,c.currentTime+.5);o.start();o.stop(c.currentTime+.5)}catch(e){}}
function banner(msg){
 var box=$('#banners');if(!box){box=document.createElement('div');box.id='banners';document.body.appendChild(box)}
 var b=document.createElement('div');b.className='banner';b.innerHTML='<span>⏰ '+esc(msg)+'</span><button aria-label="Dismiss">✕</button>';
 b.querySelector('button').onclick=function(){b.remove()};box.appendChild(b);setTimeout(function(){b.remove()},60000)}
function checkRem(){
 var r=S.remind==null?10:S.remind;if(r<0)return;
 var n=new Date(),m=n.getHours()*60+n.getMinutes();
 S.profiles.gen.blocks.forEach(function(b){
  var left=(tm(b.start)-m+1440)%1440;if(left>r)return;
  var day=isoOf(m+left>=1440?new Date(n.getTime()+86400000):n),key=b.id+'@'+day+'@'+b.start;if(fired[key])return;fired[key]=1;
  var msg=left===0?b.name+' starts now ('+f12(b.start)+')':b.name+' starts in '+left+' min ('+f12(b.start)+')';
  banner(msg);beep();try{if(window.Notification&&Notification.permission==='granted')new Notification('My Time Manager',{body:msg})}catch(e){}})}
function empty(t,s,k,btn){return'<div class="empty"><div class="eg">✦</div><b>'+t+'</b><span>'+s+'</span><button class="btn pri" data-act="tab" data-t="'+k+'">'+btn+'</button></div>'}
function addForm(){
 var co=Object.keys(CATS).map(function(k){return'<option value="'+k+'"'+(k==='personal'?' selected':'')+'>'+CATS[k][0]+'</option>'}).join('');
 return'<div class="er"><input id="bn" placeholder="e.g. Morning workout"><div class="r2"><input type="time" id="bs" value="09:00"><input type="time" id="be" value="10:00"><select id="bc">'+co+'</select><button class="btn pri sm" data-act="add">Add</button></div></div>'}
function isNow(b){var n=new Date(),m=n.getHours()*60+n.getMinutes();return segs(b).some(function(g){return m>=g[0]&&m<g[1]})}
function hero(d,bl,nd){
 var pct=bl.length?Math.round(nd/bl.length*100):0,C=2*Math.PI*30,off=C*(1-pct/100),m=d.getHours()*60+d.getMinutes();
 var cur=bl.filter(isNow)[0],nx=bl.filter(function(b){return tm(b.start)>m})[0]||bl[0];
 var line=cur?'Now · '+esc(cur.name)+' until '+f12(cur.end):(nx?'Up next · '+esc(nx.name)+' at '+f12(nx.start):'Good to start');
 return'<div class="hero"><div><div class="mu">'+d.toLocaleDateString('en-US',{weekday:'long'})+'</div><div class="hd">'+d.toLocaleDateString('en-US',{month:'long',day:'numeric'})+'</div><div class="hn">'+line+'</div></div><div class="ring"><svg viewBox="0 0 72 72"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#00C2FF"/><stop offset="1" stop-color="#B046FF"/></linearGradient></defs><circle class="r0" cx="36" cy="36" r="30"/><circle class="r1" cx="36" cy="36" r="30" stroke="url(#rg)" stroke-dasharray="'+C.toFixed(1)+'" stroke-dashoffset="'+off.toFixed(1)+'"/></svg><b>'+pct+'%</b></div></div>'}
function today(){
 var d=new Date(),iso=isoOf(d),pk=pkey(d),P=S.profiles[pk],bl=sorted(P.blocks),dn=S.done[iso]||{},li=0,nd=0;
 var rows=bl.map(function(b){
  if(dn[b.id])nd++;
  var sub='';
  if(b.cat==='learn'){var ts=planFor(d,li++);
   sub=ts.length?'<div class="subs">'+ts.map(function(t){var k=b.id+':'+t.id;return'<div class="sub '+(dn[k]?'done':'')+'" data-act="togt" data-k="'+k+'"><span class="ck"></span><span>'+esc(t.name)+'</span></div>'}).join('')+'</div>':'<div class="subs mu">Add topics in the Learning tab</div>'}
  return'<div class="row '+(dn[b.id]?'done':'')+(isNow(b)?' now':'')+'" data-act="tog" data-id="'+b.id+'" style="--rc:'+CATS[b.cat][1]+'"><div class="rt"><b>'+esc(b.name)+(isNow(b)?'<em class="pill">NOW</em>':'')+'</b><span>'+f12(b.start)+' – '+f12(b.end)+' · '+dh(b)+'</span></div><span class="ck"><svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span></div>'+sub}).join('');
 if(!bl.length)return hero(d,bl,nd)+empty('Your day is ready for a plan','Add your first block and your day takes shape here.','sched','Add first block');
 return hero(d,bl,nd)+
 bar(bl)+rows+
 '<div class="flex" style="margin-top:14px"><button class="btn sm" data-act="export">Download Excel</button><button class="btn sm" data-act="clear">Clear today’s ticks</button></div>'+
 ''}

function sched(){
 var P=S.profiles[ep],bl=sorted(P.blocks),st=stats(P.blocks),t=S.sleepT[ep];
 var opts=Object.keys(S.profiles).map(function(k){return'<option value="'+k+'"'+(k===ep?' selected':'')+'>'+esc(S.profiles[k].name)+'</option>'}).join('');
 var msg='<div class="msg '+(st.cov===1440&&!st.ov?'ok':'warn')+'">'+(st.cov===1440&&!st.ov?'Covers the full 24 hours ✓':(st.ov?(st.ov/60).toFixed(1)+'h overlap · ':'')+((1440-st.cov)/60).toFixed(1)+'h unplanned')+'</div>'+
  '<div class="msg '+(st.sl>=t*60?'ok':'warn')+'">Sleep '+(st.sl/60).toFixed(1)+'h (target '+t+'h)'+(st.sl>=t*60?' ✓':' — below target')+'</div>';
 var rows=bl.map(function(b){
  var co=Object.keys(CATS).map(function(k){return'<option value="'+k+'"'+(k===b.cat?' selected':'')+'>'+CATS[k][0]+'</option>'}).join('');
  return'<div class="er"><input data-f="name" data-id="'+b.id+'" value="'+esc(b.name)+'"><div class="r2"><input type="time" data-f="start" data-id="'+b.id+'" value="'+b.start+'"><input type="time" data-f="end" data-id="'+b.id+'" value="'+b.end+'"><select data-f="cat" data-id="'+b.id+'">'+co+'</select><a class="btn sm" href="'+esc(gcal(b))+'" target="_blank" rel="noopener">+ Calendar</a><button class="btn sm" data-act="del" data-id="'+b.id+'">✕</button></div><div class="mu" style="margin-top:4px">'+dh(b)+'</div></div>'}).join('');
 return''+
 '<div class="flex" style="margin:10px 0"><span class="mu">Sleep target (hours)</span><input type="number" min="4" max="14" step="0.5" style="width:70px" data-st="'+ep+'" value="'+t+'"></div>'+remRow()+(bl.length?msg:'')+
 '<div class="sec">Add a block</div>'+addForm()+'<div class="sec">Your blocks</div>'+(rows||'<div class="empty small"><b>Good to start</b><span>Add your first block above.</span></div>')+
 (bl.length?'<div class="flex" style="margin-top:6px"><button class="btn'+(armed?' danger':'')+'" data-act="reset">'+(armed?'Tap again to clear all blocks':'Clear all')+'</button></div>':'')}

var LV={core:['Hard','#FF8A3D'],normal:['Medium','#18C8FF'],easy:['Easy','#19F5A0']};
var IDEAS=['Python','SQL','System design','Data structures','Cloud basics','English speaking'];
function studied(tid){
 var n=0,last='';Object.keys(S.done).sort().forEach(function(k){var o=S.done[k];Object.keys(o).forEach(function(x){if(o[x]&&x.split(':')[1]===tid){n++;last=k}})});
 return{n:n,last:last}}
function learn(){
 var now=new Date(),mon=new Date(now),tIso=isoOf(now),hasL=S.profiles.gen.blocks.some(function(b){return b.cat==='learn'});
 mon.setDate(now.getDate()-((now.getDay()+6)%7));
 var wk='';for(var i=0;i<7;i++){var d=new Date(mon);d.setDate(mon.getDate()+i);
  var we=d.getDay()===0||d.getDay()===6,tp=planFor(d,0).map(function(t){return esc(t.name)}).join(' + ')||'\u2014';
  wk+='<div class="wk'+(isoOf(d)===tIso?' today':'')+'"><b>'+DAYS[d.getDay()]+'</b><span>'+tp+'</span><em class="tag'+(we?' hard':'')+'">'+(we?'Hard topics':'Mixed')+'</em></div>'}
 var rows=S.topics.map(function(t){
  var st=studied(t.id);
  var chips=['core','normal','easy'].map(function(l){return'<button class="lv'+(t.level===l?' on':'')+'" data-act="lvl" data-id="'+t.id+'" data-l="'+l+'" style="--lc:'+LV[l][1]+'">'+LV[l][0]+'</button>'}).join('');
  return'<div class="er"><div class="flex" style="flex-wrap:nowrap"><input data-tf="name" data-tid="'+t.id+'" value="'+esc(t.name)+'"><button class="btn sm" data-act="deltopic" data-id="'+t.id+'" aria-label="Delete topic">\u2715</button></div><div class="r2">'+chips+'</div><div class="mu" style="margin-top:8px">'+(st.n?'Studied '+st.n+' time'+(st.n>1?'s':'')+' \u00b7 last on '+st.last:'Not studied yet')+'</div></div>'}).join('');
 var have={};S.topics.forEach(function(t){have[t.name.toLowerCase()]=1});
 var ideas=S.topics.length<4?'<div class="mu" style="margin:10px 0 6px">Need ideas? Tap to add:</div><div class="chips">'+IDEAS.filter(function(x){return!have[x.toLowerCase()]}).map(function(x){return'<button class="lv" data-act="qadd" data-n="'+esc(x)+'">+ '+esc(x)+'</button>'}).join('')+'</div>':'';
 return'<details class="how"'+(S.topics.length?'':' open')+'><summary>How this works</summary><ol><li>Add what you want to learn.</li><li>Mark each topic <b>Hard</b>, <b>Medium</b> or <b>Easy</b>.</li><li>Monday to Friday the app mixes all your topics. Saturday and Sunday it picks only your <b>Hard</b> topics.</li><li>Tick each topic on the Today tab when you finish it.</li></ol></details>'+
 (S.topics.length&&!hasL?'<div class="empty small" style="margin-top:10px"><b>One more step</b><span>Add a block with the category Learning in the Schedule tab, so your topics show up on Today.</span><button class="btn pri sm" data-act="tab" data-t="sched">Go to Schedule</button></div>':'')+
 '<div class="sec">Add a topic</div><div class="er"><input id="nt" placeholder="e.g. Python, System design, English"><div class="r2"><span class="mu">Level</span><select id="nl"><option value="normal">Medium</option><option value="core">Hard (weekends)</option><option value="easy">Easy</option></select><button class="btn pri sm" data-act="addtopic">Add</button></div>'+ideas+'</div>'+
 '<div class="sec">Your topics</div>'+(rows||'<div class="empty small"><b>Good to start</b><span>Add your first topic above.</span></div>')+
 (S.topics.length?'<div class="sec">This week\u2019s plan</div>'+wk:'')}
function curTheme(){return S.theme||(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}
function applyTheme(){var t=curTheme();if(S.theme)document.documentElement.setAttribute('data-theme',S.theme);$('#th').textContent=t==='dark'?'☀️ Light':'🌙 Dark'}
function render(){
 applyTheme();
 document.querySelectorAll('.tab').forEach(function(b){b.classList.toggle('on',b.dataset.t===tab)});
 $('#sub').textContent='Plan your day, protect your sleep, keep learning.';
 $('#v').innerHTML=({today:today,sched:sched,learn:learn})[tab]();
 if(window._lt!==tab){var v=$('#v');v.classList.remove('in');void v.offsetWidth;v.classList.add('in');window._lt=tab}}

document.addEventListener('click',function(e){
 var t=e.target.closest('[data-act]');if(!t||t.tagName==='SELECT')return;
 var a=t.dataset.act,iso=isoOf(new Date());
 S.done[iso]=S.done[iso]||{};if(a!=='reset')armed=false;
 if(a==='theme'){S.theme=curTheme()==='dark'?'light':'dark'}
 else if(a==='tab'){tab=t.dataset.t}
 else if(a==='shift'){S.shift=t.dataset.s}
 else if(a==='tog'){S.done[iso][t.dataset.id]=!S.done[iso][t.dataset.id];snap()}
 else if(a==='togt'){S.done[iso][t.dataset.k]=!S.done[iso][t.dataset.k]}
 else if(a==='clear'){S.done[iso]={};snap()}
 else if(a==='add'){var nm=$('#bn').value.trim();if(!nm){$('#bn').focus();return}var cd={start:$('#bs').value||'09:00',end:$('#be').value||'10:00'},cm=clashMsg(cd);if(cm){toast(cm);return}S.profiles[ep].blocks.push(B(nm,cd.start,cd.end,$('#bc').value))}
 else if(a==='del'){S.profiles[ep].blocks=S.profiles[ep].blocks.filter(function(b){return b.id!==t.dataset.id})}
 else if(a==='reset'){if(!armed){armed=true;clearTimeout(armT);armT=setTimeout(function(){armed=false;render()},4000);render();return}armed=false;clearTimeout(armT);S.profiles[ep]={name:'My day',blocks:[]}}
 else if(a==='addtopic'){var v=$('#nt').value.trim();if(!v)return;S.topics.push({id:uid(),name:v,level:$('#nl').value})}
 else if(a==='lvl'){S.topics.forEach(function(x){if(x.id===t.dataset.id)x.level=t.dataset.l})}
 else if(a==='qadd'){S.topics.push({id:uid(),name:t.dataset.n,level:'normal'})}
 else if(a==='deltopic'){S.topics=S.topics.filter(function(x){return x.id!==t.dataset.id})}
 else if(a==='export'){snap();save();exportXlsx();return}
 save();render()});

document.addEventListener('change',function(e){
 var t=e.target;
 if(t.dataset.act==='prof'){ep=t.value}
 else if(t.dataset.rm){S.remind=parseInt(t.value,10)}
 else if(t.dataset.st){var n=parseFloat(t.value);if(n>0)S.sleepT[t.dataset.st]=n}
 else if(t.dataset.f){var b=S.profiles[ep].blocks.filter(function(x){return x.id===t.dataset.id})[0];if(b&&t.value){var f=t.dataset.f;if(f==='start'||f==='end'){var cd={start:f==='start'?t.value:b.start,end:f==='end'?t.value:b.end},cm=clashMsg(cd,b.id);if(cm){toast(cm);render();return}}b[f]=t.value}}
 else if(t.dataset.tf){var tp=S.topics.filter(function(x){return x.id===t.dataset.tid})[0];if(tp&&t.value)tp[t.dataset.tf]=t.value}
 else return;
 save();render()});

document.addEventListener('keydown',function(e){if(e.key==='Enter'&&(e.target.id==='nt'||e.target.id==='bn')){var b=document.querySelector(e.target.id==='nt'?'[data-act=addtopic]':'[data-act=add]');if(b)b.click()}});
render();setInterval(checkRem,20000);setTimeout(checkRem,1500);
})();