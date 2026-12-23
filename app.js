/* Watch sync, moving days, backup and start up. */
const VER=10,PEND='fit-sync-pending';
// Days synced with the first version of this app, which only tested the sync.
function testData(){try{const s=JSON.parse(localStorage.getItem(TESTKEY))||{},days=s.days||{};return{days,at:Object.keys(days).length?s.at||Math.max(...Object.values(days).map(d=>d.at||0)):0}}catch{return{days:{},at:0}}}
const testDays=()=>S?S.day:Object.fromEntries(Object.entries(testData().days).map(([k,d])=>[k,{move:d.cal||0}]));

function watchCard(){
  if(!S.synced)return`<div class="sec"><div class="top"><h2>From your watch</h2>${syncBtn(ic('watch')+'Sync')}</div><p class="sm">Your calories burned and steps for each day show up here after your first sync.</p></div>`;
  const T=today(),ks=span(add(T,-13),T),d=ks.map(k=>dayOf(S,k)),a=watchAvg(S.day),first=ks.findIndex(k=>S.day[k]?.at),K=ks.slice(Math.max(0,Math.min(first<0?13:first,7))),D=K.map(k=>dayOf(S,k)),lb=K.map(k=>K.length>8?short0(k):DN[dow(k)]);
  return`<div class="sec"><div class="top"><h2>From your watch</h2>${syncBtn(ic('watch')+'Sync')}</div>
  <h3 style="margin-bottom:8px">Active calories</h3>${cols(D.map(x=>x.move),lb,n0)}
  <h3 style="margin:20px 0 8px">Steps</h3>${cols(D.map(x=>x.steps),lb,n0)}
  <p class="sm" style="margin-top:10px">${a?`On the last ${a.n} full days you wore it, you averaged ${n0(a.v)} active calories, workouts included. `:''}Last synced ${fmtAt(S.synced)}.</p>
  ${tbl('Watch numbers',['Day','Active calories','Steps'],[...K].reverse().map(k=>{const x=S.day[k];return[nice(k),...(x?.at?[n0(x.move),n0(x.steps)]:['No data','No data'])]}))}</div>`;
}

/* ---------- sync ---------- */
const pend=v=>{try{v?localStorage.setItem(PEND,Date.now()):localStorage.removeItem(PEND)}catch{}};
function syncSheet(){
  sheet('Sync my watch',`<div class="bd"><p style="margin-bottom:14px">When the Shortcut finishes, come back here and tap Paste.</p>${btn('paste','Paste my numbers','btn full')}<p class="err" id="ye" hidden></p><pre id="yr" class="note" style="white-space:pre-wrap;max-height:180px;overflow:auto" hidden></pre>${syncBtn('Run the Shortcut again','btn alt full','style="margin-top:10px"')}<details style="margin-top:8px"><summary>If Paste does not work</summary><label for="yb">Touch and hold in this box, then tap Paste</label><textarea id="yb" rows="2"></textarea></details></div>`);
  $('#yb').oninput=e=>{if(/FITSYNC/.test(e.target.value)){const t=e.target.value;e.target.value='';receive(t)}};
}
function receive(text){
  let got;try{got=parse(text)}catch(e){const m=$('#ye');if(!m)return;m.hidden=false;m.textContent=e.message;const r=$('#yr');r.hidden=!/FITSYNC/.test(text);if(!r.hidden)r.textContent=text;return}
  pend(0);const n=Object.keys(got).length,b=exBurn(S,today()),had=S.synced;
  const was=goalHit();change('Synced',()=>takeWatch(S,got));const hit=!was&&goalHit();close();const x=dayOf(S,today()),a=exBurn(S,today());
  if(!$('#flash'))flash();
  if(!hit)toast(!got[today()]?`Synced ${n} ${n===1?'day':'days'}. No watch data for today yet`:`Synced. Today: ${n0(x.move)} active calories, ${n0(x.steps)} steps`,1);
}

/* ---------- backup ---------- */
// Accepts a backup from this app or from the earlier preview. Watch numbers in the preview were made up, so they are dropped.
function adopt(x){
  if(!x||x.v!==1||!x.p||!x.plan?.week||!x.plan.t||![x.food,x.wt,x.day,x.log].every(o=>o&&typeof o==='object')||!Array.isArray(x.runs))throw Error();
  const s={...fresh(x.p),plan:x.plan};
  if(!x.sample)for(const k of['food','wt','day','log','runs','recent','meals','custom','draft','db','ovr','vit','synced','bk'])if(x[k]!==undefined)s[k]=x[k];
  if(!x.web){s.runs=s.runs.filter(r=>r.src!=='watch');for(const k in s.day){const d=s.day[k];s.day[k]={...newDay(),water:d.water||0,...(d.vit?{vit:d.vit}:{}),...(d.log?(d.cd?{cd:1,ce:d.log}:{log:d.log}):{})}}
    const t=testData();if(t.at)takeWatch(s,t.days,t.at)}
  fixCardio(s);s.p.from||=today();s.plan.t=targets(s.p);return s;
}
// A setup code is "FITSETUP" and answers as JSON. Setup still shows every step, so each answer can be checked.
function setupCode(t){
  const x=JSON.parse(t.slice(t.indexOf('{'),t.lastIndexOf('}')+1)),o={},n=(k,a,b)=>{if(x[k]>=a&&x[k]<=b)o[k]=+x[k]},of=(k,l)=>{if(l.includes(x[k]))o[k]=x[k]},all=(k,l)=>{if(Array.isArray(x[k]))o[k]=x[k].filter(v=>l.includes(v))};
  of('goal',['lose','muscle','strong','fit']);of('sex',['m','f','x']);of('units',['lb','kg']);of('mode',['num','rec']);of('look',Object.keys(LOOK));of('legs',Object.keys(LEGS));of('gear',['gym','d','b']);of('lvl',['new','some','long']);of('mins',[30,45,60,75]);of('diet',['any','veg','vegan']);
  n('age',13,100);n('ht',48,90);n('wt',66,700);n('goalWt',66,700);n('eat',1200,6000);n('runDays',0,5);
  all('focus',Object.keys(FOCUS));all('past',Object.keys(PAST));all('gymDays',WK);all('cardioDays',WK);all('cardio',Object.keys(CARDIO));all('avoid',['k','s','l']);
  if(/^\d{4}-\d\d-\d\d$/.test(x.goalDate)&&x.goalDate>today())o.goalDate=x.goalDate;if(typeof x.lookNote==='string')o.lookNote=x.lookNote.slice(0,300);
  if(!Object.keys(o).length)throw Error();return o;
}
function bringIn(t){
  const no=m=>{const e=$('#be');e.hidden=false;e.textContent=m};
  try{if(/FITSETUP/.test(t)){if(S){no('That is a setup code. It only works before your plan is set up.');return}const code=setupCode(t);close();A.begin({code});return}
    const x=JSON.parse(t),s=adopt(x),had=S;if(x.pics&&typeof x.pics==='object'){const ok=v=>typeof v==='string'&&/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(v)?v:undefined;try{setPics({dial:ok(x.pics.dial),bg:ok(x.pics.bg)})}catch{}}if(had){undoS=JSON.stringify(S)}S=s;close();ui.tab='home';commit();toast('Backup restored',!!had);
  }catch{no('That is not a complete setup code or backup.')}
}
const bringForm=`<label class="btn alt full" for="bf" style="margin:0;display:flex">Choose a backup file</label><input id="bf" type="file" style="position:absolute;opacity:0;width:1px;height:1px;min-height:0;padding:0"><label for="bk">Or paste a code or backup text</label><textarea id="bk" rows="3" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea><p class="err" id="be" hidden></p>${btn('restore','Use this','btn full','style="margin-top:12px"')}`;
const watchFile=()=>{$('#bf').onchange=async e=>{const f=e.target.files[0];if(f)bringIn(await f.text())}};

// Makes a picked picture small enough to keep. The dial gets a square cut from the middle.
async function shrink(file,k){
  const u=URL.createObjectURL(file),im=new Image();try{im.src=u;await im.decode();const w=im.naturalWidth,h=im.naturalHeight,c=document.createElement('canvas'),x=c.getContext('2d');
    if(k==='dial'){const m=Math.min(w,h);c.width=c.height=Math.min(320,m);x.fillStyle='#0a0e09';x.fillRect(0,0,c.width,c.width);x.drawImage(im,(w-m)/2,(h-m)/2,m,m,0,0,c.width,c.width)}
    else{const z=Math.min(1,1400/Math.max(w,h));c.width=w*z;c.height=h*z;x.fillStyle='#0a0e09';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height)}
    return c.toDataURL('image/jpeg',.82)}finally{URL.revokeObjectURL(u)}
}

/* ---------- actions ---------- */
Object.assign(A,{
  sync(){pend(1);syncSheet()},
  async paste(){let t;try{t=await navigator.clipboard.readText()}catch{const m=$('#ye');m.hidden=false;m.textContent='The phone did not allow pasting. Tap Paste my numbers again and choose Paste, or use the box below.';return}receive(t)},
  synchelp(){sheet('Watch sync',`<div class="bd"><p>Sync runs your Fit Sync Shortcut, which reads active calories and steps from your watch for the last 7 days and today. Each sync replaces those days, so nothing is counted twice.</p><p style="margin-top:10px">Cardio you tick off, lifting you finish and runs you add stand in until you sync. After that, your watch decides. On days you barely wore it, they still count.</p><p style="margin-top:10px">If the Shortcut's Text step ever gets erased, copy it again here and add the five values after the labels.</p>${btn('copytpl','Copy the Shortcut text','btn alt full','style="margin-top:14px"')}${syncBtn('Sync now','btn full','style="margin-top:10px"')}</div>`)},
  look(){const p=pics(),row=(k,h,c)=>`<div class="lab">${h}</div><div class="pv"><span class="${k==='dial'?'round':''}" ${p[k]?`style="background-image:url('${p[k]}')"`:''}>${p[k]?'':ic('plus')}</span><label class="btn alt" for="pi-${k}" style="margin:0">${p[k]?'Change':'Choose a picture'}</label><input id="pi-${k}" data-pic="${k}" type="file" accept="image/*" style="position:absolute;opacity:0;width:1px;height:1px;min-height:0;padding:0">${p[k]?btn('nopic','Remove','lnk',`data-v="${k}"`):''}</div><p class="sm" style="margin:-8px 0 14px">${c}</p>`;
    sheet('Pictures',`<div class="bd"><p>Use any picture saved on your phone. It stays on this phone and is never uploaded.</p>${row('dial','Middle of the dial','Square pictures fit best. Tapping it still syncs your watch.')}${row('bg','Background','Shown behind every tab, darkened so your numbers stay easy to read.')}<p class="err" id="pe" hidden></p></div>`,1);
    document.querySelectorAll('[data-pic]').forEach(i=>i.onchange=async()=>{const f=i.files[0],k=i.dataset.pic;if(!f)return;try{setPics({...pics(),[k]:await shrink(f,k)});render();A.look();toast('Picture added')}catch{const e=$('#pe');if(e){e.hidden=false;e.textContent='That picture could not be used. Try a screenshot of it instead.'}}})},
  nopic(d){const p={...pics()};delete p[d.v];setPics(p);render();A.look()},
  async copytpl(){try{await navigator.clipboard.writeText(TEMPLATE);toast('Copied')}catch{toast('The phone did not allow copying')}},
  // Changes to one date. The usual week stays as it is.
  shift(d){const k=d.k,w=dayW(S,k),p=planDay(S,k),names=[...new Set(WK.map(x=>S.plan.week[x].gym?.name).filter(n=>n&&n!==w.gym?.name))],wd=pd(k).toLocaleDateString('en-US',{weekday:'long'}),row=(a,b,c,x)=>`<li><button class="row" data-a="${a}" data-k="${k}" ${x||''}><span class="g"><b>${b}</b><small>${c}</small></span>${ic('r')}</button></li>`;
    sheet(`Change ${said(k)}`,`<div class="bd"><ul class="rows">${w.gym||w.run||p.cardio.length?row('restday','Make it a rest day','Moves the workout and cardio to later this week'):''}${names.map(n=>row('dowork',`Do ${n} instead`,'Trades places if it was coming later this week',`data-v="${keyOf(n)}"`)).join('')}${Object.keys(S.ovr||{}).some(x=>x>=today())?row('usual','Back to my usual week','Undoes moved workouts and evened out calories'):''}${row('day',`Change every ${wd}`,'Gym, run distance and cardio',`data-v="${dow(k)}"`)}</ul></div>`)},
  restday(d){told(()=>moveDay(S,d.k),r=>`${cap(said(r.from))} is a rest day.${r.moved.map(x=>` ${x.workout} is on ${said(x.to)}.`).join('')}${r.cardio_moved_to?` Cardio moved to ${r.cardio_moved_to.map(said).join(' and ')}.`:''}${r.dropped.length?` Skipped: ${r.dropped.join(', ')}.`:''}`)},
  dowork(d){told(()=>swapWork(S,d.k,d.v),r=>`${r.put} is on ${said(d.k)}.${r.traded?` ${r.replaced||'Rest'} moved to ${said(r.traded)}.`:r.replaced?` It replaces ${r.replaced}.`:''}`)},
  usual(){change('Back to your usual week',()=>{for(const k in S.ovr)if(k>=today())delete S.ovr[k]});close()},
  spread(d){told(()=>spreadOver(S,d.k),r=>`${n0(r.over)} calories evened out through ${said(r.to)}.${r.left>=10?` ${n0(r.left)} did not fit above your ${n0(r.lowest_allowed)} minimum.`:''}`)},
  bring(){sheet('Bring in my setup',`<div class="bd">${bringForm}</div>`);watchFile()},
  restore(){bringIn($('#bk').value)},
  backup(){sheet('Back up or restore',`<div class="bd"><p style="margin-bottom:14px">Everything is stored on this phone only. Save a copy to Files or iCloud Drive now and then. The file includes your own pictures, and the text copy leaves them out. ${S.bk?`Last backup: ${fmtAt(S.bk)}.`:'No backup yet.'}</p>${btn('savebk','Save a backup file','btn full')}${btn('copybk','Copy as text instead','lnk')}<h3 style="margin:14px 0 8px">Restore</h3><p class="sm" style="margin-bottom:10px">This replaces what is in the app now.</p>${bringForm}</div>`,1);watchFile()},
  async savebk(){
    const t=JSON.stringify({...S,bk:Date.now(),pics:pics()}),n=`fitness-backup-${today()}`,done=()=>{S.bk=Date.now();save();toast('Backup saved')};
    const f=[new File([t],n+'.json',{type:'application/json'}),new File([t],n+'.txt',{type:'text/plain'})].find(f=>navigator.canShare?.({files:[f]}));
    if(f){try{await navigator.share({files:[f]});done()}catch(e){if(e.name!=='AbortError')toast('The phone did not share it. Try Copy as text')}return}
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:'application/json'}));a.download=n+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);done();
  },
  async copybk(){try{await navigator.clipboard.writeText(JSON.stringify({...S,bk:Date.now()}));S.bk=Date.now();save();toast('Copied. Paste it into a note to keep it')}catch{toast('The phone did not allow copying')}}
});
function told(fn,line){const b=JSON.stringify(S),r=fn();close();if(r.err){S=JSON.parse(b);toast(cap(r.err)+'.');return}undoS=b;commit();toast(line(r),1)}

/* ---------- start up ---------- */
function fixCardio(s){const p=s.p;p.past??=[];p.look??='';p.legs??='normal';p.focus??=[];if(p.cardio)return;p.cardio=p.runDays?['run']:[];p.cardioDays=s.plan?WK.filter(d=>s.plan.week[d].run):[6,0,3,1].slice(0,p.runDays)}
let shownDay=today();
function boot(){
  let raw;try{raw=localStorage.getItem(KEY);S=raw?JSON.parse(raw):null;if(S){fixCardio(S);S.plan.t=targets(S.p);render()}else welcome()}
  catch(e){console.error(e);try{localStorage.setItem(KEY+'-old',raw)}catch{}S=null;welcome();toast('Your saved data could not be opened. A copy was kept.')}
  let t=0;try{t=+localStorage.getItem(PEND)}catch{}
  if(S&&t&&Date.now()-t<6e5)syncSheet();else pend(0);
}
// Coming back after midnight shows the new day, unless a sheet is open.
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopCam();return}navigator.serviceWorker?.getRegistration().then(r=>r?.update()).catch(()=>{});if(S&&shownDay!==today()&&!$('#sheet').classList.contains('show')&&!Q){shownDay=today();ui.fday=ui.gday=null;render()}});
navigator.storage?.persist?.();paintPic();
// A new version takes over as soon as it has downloaded, unless something is open that a reload would lose.
if(navigator.serviceWorker?.controller)navigator.serviceWorker.addEventListener('controllerchange',()=>{const go=()=>{if(Q||cam||ui.rest||$('#sheet').classList.contains('show')||/INPUT|TEXTAREA/.test(document.activeElement?.tagName))setTimeout(go,5000);else location.reload()};go()});
navigator.serviceWorker?.register('sw.js').catch(()=>{});
boot();
