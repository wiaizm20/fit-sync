const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='fit-app-1',TESTKEY='fit-sync-test';
let S=null,ui={tab:'home',fday:null,gday:null,range:56,open:null,rest:null},Q=null,stack=null,lastFocus=null,undoS=null,toastT;
const n0=v=>Math.round(v).toLocaleString('en-US'),kg=()=>S?.p.units==='kg';
const w2u=v=>kg()?v/LB:v,u2w=v=>kg()?v*LB:v,wu=()=>kg()?'kg':'lb',du=()=>kg()?'km':'mi';
const trim=(v,d=1)=>String(+v.toFixed(d));
const fw=(v,d)=>`${trim(w2u(v),d??(kg()?1:1))} ${wu()}`;
const m2u=v=>kg()?v*1.60934:v,u2m=v=>kg()?v/1.60934:v,fd=(v,d=1)=>`${trim(m2u(v),d)} ${du()}`;
const clock=s=>{s=Math.round(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=String(s%60).padStart(2,'0');return h?`${h}:${String(m).padStart(2,'0')}:${x}`:`${m}:${x}`};
const pace=s=>`${clock(kg()?s/1.60934:s)} /${du()}`;
const nice=k=>{const g=gap(k,today());return g===0?'Today':g===1?'Yesterday':g===-1?'Tomorrow':pd(k).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})};
const short=k=>pd(k).toLocaleDateString('en-US',{month:'short',day:'numeric'});
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch{setTimeout(()=>toast('This phone could not save that. Back up your data in Settings.'),50)}};
// The sync button is a real link, because iPhone only opens Shortcuts from one.
const syncBtn=(l,c='lnk',x='')=>`<a class="${c}" data-a="sync" href="shortcuts://run-shortcut?name=Fit%20Sync" ${x}>${l}</a>`;
const btn=(a,l,c='btn',x='')=>`<button class="${c}" data-a="${a}" ${x}>${l}</button>`;

/* ---------- drawing ---------- */
// The dial. Its hourglass holds what is left to eat and to burn, and the ring fills up each side: eaten left, burned right.
const HG='M76.800 85.100A112 112 0 0 1 243.200 85.100L184 152V168L243.200 234.900A112 112 0 0 1 76.800 234.900L136 168V152Z';
const bezel=`<g class="bez"><circle cx="160" cy="160" r="150" fill="none" stroke="#3a4537" stroke-width="18"/><circle cx="160" cy="160" r="158" fill="none" stroke="#77866f" stroke-width="2"/><circle cx="160" cy="160" r="141" fill="none" stroke="#0a0e09" stroke-width="2"/>${[0,90,180,270].map(a=>`<path transform="rotate(${a} 160 160)" d="M138 3h44l-8 18h-28z" fill="#55644e" stroke="#0a0e09" stroke-width="2"/><path transform="rotate(${a} 160 160)" d="M153 8h14l-3 8h-8z" fill="#93f23f"/>`).join('')}${[30,60,120,150,210,240,300,330].map(a=>`<path transform="rotate(${a} 160 160)" d="M160 5v9" stroke="#93f23f" stroke-width="3"/>`).join('')}</g>`;
function dial(s,t,burn,goal){
  const l=t.cal-s,b=Math.max(0,goal-burn),f=(v,g)=>g?clamp(v/g,0,1)*100:0,sz=(v,a)=>n0(v).length>5?a*.82:a,pic=pics().dial;
  const arc=(d,p,c)=>`<path d="${d}" fill="none" stroke="#1c2818" stroke-width="13"/>${p>.5?`<path class="run" d="${d}" pathLength="100" fill="none" stroke="${c}" stroke-width="13" stroke-dasharray="${p} 101"/>`:''}`;
  return`<div class="dial ${pic?'pic':''}"><svg viewBox="0 0 320 320" role="img" aria-label="${n0(Math.abs(l))} ${l>=0?'left to eat':'over target'}, ${n0(b||burn)} ${b?'left to burn':'burned, goal hit'}. Eaten ${n0(s)} of ${n0(t.cal)}, burned ${n0(burn)} of ${n0(goal)}.">${bezel}<circle cx="160" cy="160" r="140" fill="#080b08"/>${arc('M152 292A132 132 0 0 1 152 28',f(s,t.cal),'#eef6e8')}${arc('M168 292A132 132 0 0 0 168 28',f(burn,goal),'#7ee02b')}<circle cx="160" cy="160" r="121" fill="#11180f" stroke="#3a4537" stroke-width="2"/>
  <defs><radialGradient id="hg" gradientUnits="userSpaceOnUse" cx="160" cy="160" r="125"><stop offset="0" stop-color="#5fb41c"/><stop offset=".5" stop-color="#8aea38"/><stop offset="1" stop-color="#b4ff6b"/></radialGradient></defs><path class="hg" d="${HG}" fill="url(#hg)"/>
  <g fill="#071003"><text x="160" y="96" font-size="${sz(l,37)}">${n0(Math.abs(l))}</text><text class="t" x="160" y="114">${l>=0?'left to eat':'over target'}</text><text class="t" x="160" y="215">${b?'left to burn':'goal hit'}</text><text x="160" y="248" font-size="${sz(b||burn,37)}">${n0(b||burn)}</text></g>
  <g fill="#f1f9ec">${[[82,'Eaten',s,t.cal],[238,'Burned',burn,goal]].map(([x,n,v,g])=>`<text class="t" x="${x}" y="141">${n}</text><text x="${x}" y="167" font-size="${sz(v,23)}">${n0(v)}</text><text class="t" x="${x}" y="185" style="font-weight:500" fill="#c2d4b8">of ${n0(g)}</text>`).join('')}</g></svg>${syncBtn(pic?`<img src="${pic}" alt="">`:ic('watch'),'core','aria-label="Sync my watch"')}</div>`;
}
// Pictures the person picked. They stay in this phone's storage and go nowhere else.
const PICS='fit-pics';let picsC=null;
const pics=()=>{if(picsC)return picsC;try{picsC=JSON.parse(localStorage.getItem(PICS))||{}}catch{picsC={}}return picsC};
function setPics(p){localStorage.setItem(PICS,JSON.stringify(p));picsC=p;paintPic()} // throws when the phone has no room
function paintPic(){const b=pics().bg,a=$('#app');a.classList.toggle('pic',!!b);b?a.style.setProperty('--pic',`url("${b}")`):a.style.removeProperty('--pic')}
function flash(){
  $('#flash')?.remove();const f=document.createElement('div');f.id='flash';f.setAttribute('aria-hidden','true');f.innerHTML='<i></i>';$('#app').append(f);
  const d=$('.dial');d?.classList.add('turn');setTimeout(()=>{f.remove();d?.classList.remove('turn')},900);
}
function lineChart(el){
  const c=CH[el.dataset.c]?.();if(!c||!c.pts.length)return;
  const W=el.clientWidth,H=190,L=38,R=W-14,T=14,B=H-26,xs=c.pts.map(p=>gap(c.pts[0].k,p.k)),xm=Math.max(1,xs[xs.length-1]);
  const all=[...c.pts.map(p=>p.y),...(c.goal?[c.goal]:[])];let lo=Math.min(...all),hi=Math.max(...all);const pad=Math.max((hi-lo)*.12,c.min||1);lo-=pad;hi+=pad;
  const st=[.5,1,2,5,10,15,20,30,60,120].find(s=>(hi-lo)/s<=4.5)||200,X=i=>L+(R-L)*xs[i]/xm,Y=v=>c.inv?T+(B-T)*(v-lo)/(hi-lo):B-(B-T)*(v-lo)/(hi-lo);
  let g='';for(let v=Math.ceil(lo/st)*st;v<=hi;v+=st)g+=`<line x1="${L}" x2="${R}" y1="${Y(v)}" y2="${Y(v)}" style="stroke:var(--line)"/><text x="${L-6}" y="${Y(v)+4}" text-anchor="end">${c.ax(v)}</text>`;
  const ln=f=>c.pts.map((p,i)=>`${i?'L':'M'}${X(i).toFixed(1)} ${Y(f(p)).toFixed(1)}`).join(''),e=c.pts.length-1,tf=p=>p.t??p.y;
  el.innerHTML=`<svg height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(c.label)}">${g}${c.goal?`<line x1="${L}" x2="${R}" y1="${Y(c.goal)}" y2="${Y(c.goal)}" style="stroke:var(--mut)" stroke-width="1.500" stroke-dasharray="6 4"/><text x="${L+4}" y="${Y(c.goal)-6}">Goal ${c.f(c.goal)}</text>`:''}${c.dots?c.pts.map((p,i)=>`<circle cx="${X(i)}" cy="${Y(p.y)}" r="2.500" style="fill:var(--mut)" opacity=".5"/>`).join(''):''}<path d="${ln(tf)}" fill="none" style="stroke:var(--acc)" stroke-width="2.500" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${X(e)}" cy="${Y(tf(c.pts[e]))}" r="5" style="fill:var(--acc);stroke:var(--bg)" stroke-width="2"/><text x="${L}" y="${H-5}">${short(c.pts[0].k)}</text><text x="${R}" y="${H-5}" text-anchor="end">${short(c.pts[e].k)}</text><line class="cx" y1="${T}" y2="${B}" style="stroke:var(--mut);display:none"/></svg><div class="tt"></div>`;
  const svg=el.firstChild,tt=el.lastChild,cx=svg.querySelector('.cx');
  svg.onpointermove=svg.onpointerdown=ev=>{const x=ev.clientX-svg.getBoundingClientRect().left;let b=0;xs.forEach((_,i)=>{if(Math.abs(X(i)-x)<Math.abs(X(b)-x))b=i});const p=c.pts[b];cx.setAttribute('x1',X(b));cx.setAttribute('x2',X(b));cx.style.display='';tt.style.display='block';tt.textContent=`${short(p.k)}: ${c.f(p.y)}`+(p.t!=null?`, average ${c.f(p.t)}`:'');tt.style.left=clamp(X(b)-tt.offsetWidth/2,0,W-tt.offsetWidth)+'px'};
  svg.onpointerleave=()=>{cx.style.display=tt.style.display='none'};
}
const inR=l=>ui.range?l.filter(p=>gap(p.k,today())<=ui.range):l;
const CH={
  path:()=>{const p=P()||S.p,u=v=>p.units==='kg'?v/LB:v,l=p.units==='kg'?'kg':'lb';return{pts:path(p,targets(p)).map(x=>({k:x.k,y:u(x.y)})),goal:u(p.goalWt),f:v=>`${trim(v)} ${l}`,ax:v=>trim(v),label:'Projected weight until your date',min:1}},
  wt:()=>({pts:inR(trend(S)).map(p=>({k:p.k,y:w2u(p.y),t:w2u(p.t)})),goal:S.p.goalWt&&w2u(S.p.goalWt),f:v=>`${trim(v)} ${wu()}`,ax:v=>trim(v),dots:1,label:'Body weight over time',min:1}),
  pace:()=>({pts:inR(pacePts(S)).map((p,i,a)=>{const l=a.slice(Math.max(0,i-2),i+1),u=kg()?1.60934:1;return{k:p.k,y:p.y/u,t:l.reduce((s,x)=>s+x.y,0)/l.length/u}}),f:v=>`${clock(v)} /${du()}`,ax:clock,inv:1,dots:1,label:'Running pace over time, faster is higher',min:8}),
  lift:()=>{const l=lifts(S).find(x=>x.id===ui.lift);return l&&{pts:l.h.map(p=>({k:p.k,y:l.x.b?w2u(p.v):p.v})),f:v=>l.x.b?`${trim(v)} ${wu()}`:`${v} reps`,ax:v=>trim(v),label:l.x.n,min:2}}
};
const cols=(vals,labels,f)=>`<div class="cols">${vals.map((v,i)=>`<div class="${i===vals.length-1?'now':''}" title="${labels[i]}: ${f(v)}">${i===vals.length-1||v===Math.max(...vals)?`<span>${f(v)}</span>`:''}<i style="height:${v/Math.max(...vals,.1)*76}%"></i></div>`).join('')}</div><div class="colx">${labels.map((l,i)=>`<span>${vals.length>6&&(vals.length-1-i)%2?'':l}</span>`).join('')}</div>`;
const bar=(v,g,c)=>`<div class="bar"><i style="width:${clamp(v/(g||1)*100,0,100)}%;${c?`background:${c}`:''}"></i></div>`;
const amt=v=>trim(v,v<10?1:0);
// Six daily targets of equal weight. A plus sign means some food that day has no figure for it.
function macros(s,t,k){
  const R=nutRef(S.p),N=nutDay(S,k),c=(l,v,g,u,col,over)=>`<div>${l}<b ${over?'style="color:var(--acc)"':''}>${v} / ${g} ${u}</b>${bar(parseFloat(v.replace(/,/g,'')),g,col)}</div>`;
  return`<div class="mac">${[['Protein','p','prot'],['Carbs','c','carb'],['Fat','f','fat']].map(([l,a,b])=>c(l,n0(s[a]),t[b],'g',`var(--${b})`)).join('')}${NUTS.map(([n,l,u])=>c(l,amt(N[n].v)+(N[n].un.length?'+':''),R[n][0],u,'var(--ok)',N[n].v>R[n][1])).join('')}</div>`;
}

// Under the food targets: multivitamin, what is missing from the totals, and foods for whatever is lowest.
function hairCard(k){
  const p=S.p,R=nutRef(p),N=nutDay(S,k),any=items(S,k).length||S.day[k]?.vit,vit=S.day[k]?.vit,low=any?NUTS.map(([n,l])=>({n,l,x:N[n].v/R[n][0]})).filter(o=>o.x<.7).sort((a,b)=>a.x-b.x)[0]:null;
  const un=[...new Set(NUTS.flatMap(([n])=>N[n].un))],over=NUTS.filter(([n])=>N[n].v>R[n][1]);
  return`<div class="meal" style="padding-bottom:12px"><div class="top"><h3>Hair support</h3>${btn('vit',vit?ic('ok')+'Multivitamin taken':ic('plus')+'Multivitamin','lnk',`data-k="${k}"`)}</div>
  ${over.map(([n,l,u])=>`<p class="err" style="margin:4px 0">${l} is over the ${R[n][1]} ${u} daily upper limit.</p>`).join('')}
  ${low?`<p style="font-size:15px"><b>Good for ${low.n==='vd'?low.l:low.l.toLowerCase()}:</b> ${richIn(p,low.n).join(', ')||'fortified milk or cereal'}</p>`:''}
  ${un.length?`<p class="sm" style="margin-top:4px">A + means the real total may be higher. Some amounts are unknown for ${un.length>2?`${un.length} items`:esc(un.join(' and '))}.</p>`:''}
  <details><summary>About iron, zinc and vitamin D</summary><p class="sm">Being short on protein, iron or vitamin D is linked to shedding, and so is losing weight fast. Covering them removes one cause, but it can't promise to stop hair loss. Daily upper limits: iron ${R.fe[1]} mg, zinc ${R.zn[1]} mg, vitamin D ${R.vd[1]} mcg (${n0(R.vd[1]*40)} IU). Get a blood test before taking iron pills or high dose hair vitamins. Too much vitamin A, vitamin E or selenium can cause hair loss. Food amounts are approximate.</p></details></div>`;
}

/* ---------- screens ---------- */
const V={
home(){
  const T=today(),t=dayT(S,T),s=sum(items(S,T)),d=dayOf(S,T),w=dayW(S,T),left=t.cal-s.cal,r=runsOn(S,T);
  const L=[];
  if(w.gym){const n=w.gym.ex.reduce((a,e)=>a+e.s,0),x=doneSets(S,T);L.push([gymDone(S,T),w.gym.name,gymDone(S,T)?'Workout finished':x?`${x} of ${n} sets done`:`${w.gym.ex.length} exercises, about ${S.p.mins} minutes`,'data-a="tab" data-v="gym"'])}
  if(w.run)L.push([r.length,`${w.run.n}, ${fd(w.run.mi)}`,r.length?`Done in ${clock(r[0].sec)}`:w.run.cue,'data-a="tab" data-v="runs"']);
  planDay(S,T).cardio.forEach((c,i)=>L.push([d.cd||exBurn(S,T)>=exGoal(S,T),`${c.n}, ${c.min} minutes`,`${c.eff[0].toUpperCase()+c.eff.slice(1)} effort, about ${n0(c.kcal)} calories`,`data-a="burn" data-v="${i}"`]));
  if(!w.gym&&!w.run&&!planDay(S,T).cardio.length)L.push([0,'Rest day','A walk or some stretching is plenty.','data-a="tab" data-v="gym"']);
  L.push([S.wt[T],'Weigh in',S.wt[T]?fw(S.wt[T]):'Takes ten seconds','data-a="weight"']);
  const need=MEALS.slice(0,3).findIndex((_,m)=>!items(S,T).some(i=>i.m===m));
  L.push([need<0,need<0?'Meals logged':`Log ${MEALS[need].toLowerCase()}`,`${n0(Math.max(0,t.prot-s.p))} g of protein to go`,need<0?'data-a="tab" data-v="food"':`data-a="addfood" data-v="${need}"`]);
  if(t.ex>t.plan+20&&exGoal(S,T))L.push([actBurn(S,T)>=moveGoal(S,T),'Hit your burn goal',`${n0(actBurn(S,T))} of ${n0(moveGoal(S,T))} active calories`,'data-a="tab" data-v="prog"']);
  L.push([d.water>=t.water,'Drink water',`${d.water} of ${t.water} glasses`,'data-a="water"']);
  const p=S.p,cl=closeness(S,T),goal=t.need<0&&p.goalDate>T;
  return`<div class="field"><div class="top"><h1>${pd(T).toLocaleDateString('en-US',{weekday:'long'})}</h1><span style="display:flex;gap:8px">${syncBtn(ic('watch'),'icb','aria-label="Sync my watch" ')}${btn('settings',ic('gear'),'icb','aria-label="Settings"')}</span></div>
  ${goal?`<p style="margin-top:4px">${fw(p.goalWt)} by ${short(p.goalDate)}, ${gap(T,p.goalDate)} ${gap(T,p.goalDate)===1?'day':'days'} left</p>`:''}
  ${dial(s.cal,t,cl.burn,cl.goal)}
  <div class="prot"><span>Protein</span><div class="bar"><i style="width:${clamp(s.p/t.prot*100,0,100)}%"></i></div><span><b>${n0(s.p)}</b> of ${t.prot} g</span></div></div>
  <div class="sec"><div class="quick">${btn('addfood',ic('food')+'Food','',`data-v="${mealNow()}"`)}${btn('burn',ic('run')+'Burn','')}${btn('weight',ic('scale')+'Weight','')}${btn('scan',ic('scan')+'Scan','')}</div></div>
  ${goal?closeCard(s,t):''}
  <div class="sec"><div class="top"><h2>Today</h2><small>${L.filter(x=>x[0]).length} of ${L.length} done</small></div><ul class="rows">${L.map(([dn,a,b,x])=>`<li class="${dn?'done':''}"><button class="row" ${x}><span class="tick ${dn?'on':''}">${ic('ok')}</span><span class="g"><b>${esc(a)}</b><small>${esc(b)}</small></span>${ic('r')}</button></li>`).join('')}</ul></div>
  <div class="sec"><div class="top"><h2>Keep in mind</h2></div>${insights(S,fw).slice(0,2).map(tip).join('')}</div>
  <div class="sec"><div class="top"><h2>From your watch</h2>${syncBtn(ic('watch')+'Sync')}</div><div class="stats"><div><b class="num">${n0(d.move)}</b><span>active calories</span></div><div><b class="num">${n0(d.steps)}</b><span>steps</span></div></div><p class="sm" style="margin-top:8px">Every active calorie counts toward Burned at the top. Today's goal of ${n0(moveGoal(S,T))} is ${n0(exGoal(S,T))} from workouts and cardio, plus about ${n0(S.plan.t.nm)} from everyday movement. ${S.synced?`Last synced ${fmtAt(S.synced)}.`:'Not synced yet.'}</p></div>`;
},
food(){
  const k=ui.fday||today(),t=dayT(S,k),l=items(S,k),s=sum(l),d=dayOf(S,k),left=t.cal-s.cal;
  const idea=!l.length||k!==today()?null:savedFor(S.p).map(m=>({m,x:sum(m.i.map(([id,q])=>mk(FOODS.find(f=>f.id===id),q,m.m)))})).filter(o=>o.x.cal<=left+40).sort((a,b)=>b.x.p-a.x.p)[0];
  return`<div class="field"><div class="top">${btn('fday',ic('l'),'icb','data-v="-1" aria-label="Previous day"')}<h2>${nice(k)}</h2>${btn('fday',ic('r'),'icb',`data-v="1" aria-label="Next day" ${k===today()?'disabled style="opacity:.35"':''}`)}</div>
  <div class="top" style="margin-top:14px;align-items:flex-end"><div><span class="num" style="font-size:46px;line-height:.9">${n0(Math.abs(left))}</span><small style="display:block;margin-top:4px">${left>=0?'calories left':'calories over'}</small></div><div style="text-align:right"><b>${n0(s.cal)} eaten</b><small style="display:block">of ${n0(t.cal)}</small></div></div>
  <div class="bar" style="background:var(--brick2);height:12px;margin-top:12px"><i style="width:${clamp(s.cal/t.cal*100,0,100)}%"></i></div>${left<=-50&&S.p.age>=18?btn('spread','Even it out over the week','btn dk full',`data-k="${k}" style="margin-top:14px"`):''}${t.cal<S.plan.t.cal?`<p style="margin-top:10px;font-size:15px">${n0(S.plan.t.cal-t.cal)} less than usual, to even out ${Object.keys(S.ovr[k].cut).map(x=>nice(x)).join(' and ')}.</p>`:''}</div>
  <div class="sec" style="padding-bottom:18px">${macros(s,t,k)}<div class="two" style="margin-top:18px">${btn('addfood',ic('search')+'Search','btn',`data-v="${mealNow()}"`)}${btn('scan',ic('scan')+'Scan barcode','btn alt')}</div>${btn('recipes',ic('food')+(S.draft?.i.length?'Recipes, 1 in progress':'My recipes'),'btn alt full','style="margin-top:12px"')}</div>
  ${hairCard(k)}
  ${MEALS.map((m,i)=>{const x=l.filter(f=>f.m===i),z=sum(x);return`<section class="meal"><div class="top"><h3>${m}</h3><span class="sm">${x.length?n0(z.cal)+' cal':''}</span></div><ul class="rows">${x.map(f=>`<li><button class="row" data-a="edit" data-v="${f.id}"><span class="g"><b>${esc(f.n)}</b><small>${howMuch(f.q,f.s)}, ${n0(f.p*f.q)} g protein</small></span><span class="v">${n0(f.cal*f.q)}</span></button></li>`).join('')}</ul><div class="top">${btn('addfood',ic('plus')+'Add food','lnk',`data-v="${i}"`)}${x.length>1?btn('savemeal','Save as meal','lnk',`data-v="${i}"`):''}</div></section>`}).join('')}
  ${idea?`<div class="meal"><h3 style="margin-bottom:10px">Fits what you have left</h3><button class="tip" data-a="addsaved" data-v="${SAVED.indexOf(idea.m)}" data-m="${mealNow()}">${ic('food')}<span class="g"><b>${idea.m.n}</b><small>${n0(idea.x.cal)} calories, ${n0(idea.x.p)} g protein. Tap to add.</small></span></button></div>`:''}
  <div class="meal" style="padding-bottom:26px"><div class="top"><h3>Water</h3><span>${d.water} of ${t.water} glasses</span></div>${bar(d.water,t.water,'var(--carb)')}<div class="two" style="margin-top:12px">${btn('water',ic('drop')+'Add a glass','btn alt',`data-k="${k}"`)}${btn('unwater','Remove one','btn alt',`data-k="${k}" ${d.water?'':'disabled'}`)}</div></div>`;
},
gym(){
  const T=today(),k=ui.gday||T,w0=weekStart(T),w=dayW(S,k),fut=k>T,log=S.log[k],d=dayOf(S,T),wt=trend(S).slice(-1)[0];
  const strip=Array.from({length:7},(_,i)=>{const x=add(w0,i),y=dayW(S,x),dn=gymDone(S,x)||(!y.gym&&cardioDone(S,x));return`<button data-a="gday" data-v="${x}" aria-pressed="${x===k}" aria-label="${pd(x).toLocaleDateString('en-US',{weekday:'long'})}, ${y.gym?.name||y.run?.n||(planDay(S,x).cardio.length?'cardio':'rest')}${dn?', done':''}">${DN[dow(x)]}<b>${pd(x).getDate()}</b><span class="dot">${dn?ic('ok'):y.gym?ic('gym'):y.run||planDay(S,x).cardio.length?ic('run'):''}</span></button>`}).join('');
  const pd0=planDay(S,k),cl=pd0.cardio;let body;
  if(w.gym){
    const ex=w.gym.ex,tot=ex.reduce((a,e)=>a+e.s,0),dn=doneSets(S,k);
    body=`<div class="top"><div><h2>${w.gym.name}</h2><small>${gymDone(S,k)?`Finished, ${dn} sets`:fut?`${ex.length} exercises, about ${S.p.mins} minutes`:`${dn} of ${tot} sets done`}</small></div>${k>=T?btn('shift','Change','lnk',`data-k="${k}"`):''}</div>${fut?'':bar(dn,tot)}<div style="margin-top:10px">${ex.map(e=>exRow(e,k,fut)).join('')}</div>${fut||gymDone(S,k)?'':btn('finish','Finish workout','btn full',`style="margin-top:14px" ${dn?'':'disabled'}`)}`;
  }else body=`<div class="top"><div><h2>${w.run?w.run.n:cl.length?'Cardio day':'Rest day'}</h2><small>${w.run?`${fd(w.run.mi)}. ${w.run.cue}`:cl.length?'No lifting today.':'Muscle grows while you recover.'}</small></div>${k>=T?btn('shift','Change','lnk',`data-k="${k}"`):''}</div>${w.run?btn('tab','Open runs','btn alt full','data-v="runs" style="margin-top:12px"'):''}`;
  return`<div class="field"><div class="top" style="margin-bottom:12px"><h1>${nice(k)}</h1>${btn('settings',ic('gear'),'icb','aria-label="Settings"')}</div><div class="week">${strip}</div></div>
  <div class="sec">${S.ovr?.[k]?.w?'<p class="sm" style="margin-bottom:8px">Changed for this date. Your usual week is the same.</p>':''}${body}</div>
  ${cl.length?`<div class="sec"><div class="top"><h2>Cardio</h2><small>${n0(pd0.total)} exercise calories planned in all</small></div><ul class="rows">${cl.map((c,i)=>{const dn=S.day[k]?.cd||k===T&&exBurn(S,T)>=exGoal(S,T);return`<li class="${dn?'done':''}"><button class="row" ${k===T?`data-a="burn" data-v="${i}"`:'disabled style="cursor:default"'}><span class="tick ${dn?'on':''}">${ic('ok')}</span><span class="g"><b>${c.n}, ${c.min} minutes</b><small>${c.eff[0].toUpperCase()+c.eff.slice(1)} effort, about ${n0(c.kcal)} calories</small></span>${k===T?ic('r'):''}</button></li>`}).join('')}</ul></div>`:''}
  <div class="sec"><div class="top"><h2>Body weight</h2>${btn('weight',S.wt[T]?'Edit today':'Log today','lnk')}</div>${wt?`<div class="stats"><div><b class="num">${fw(S.wt[T]??wt.y)}</b><span>${S.wt[T]?'today':'last logged '+short(wt.k)}</span></div><div><b class="num">${fw(wt.t)}</b><span>7 day average</span></div></div>`:'<p class="sm">Log it daily. The app follows your 7 day average, so one odd day will not matter.</p>'}</div>
  <div class="sec"><div class="top"><h2>Burned today</h2>${syncBtn(ic('watch')+'Sync')}</div><div class="stats"><div><b class="num">${n0(actBurn(S,T))}</b><span>active calories in all</span></div><div><b class="num">${n0(exBurn(S,T))}</b><span>of that, workouts and cardio</span></div></div>${bar(actBurn(S,T),moveGoal(S,T))}<p class="sm" style="margin-top:8px">Goal today: ${n0(moveGoal(S,T))} active calories. About ${n0(exGoal(S,T))} of that is workouts and cardio.</p>${btn('burn',ic('plus')+'Add exercise my watch missed','lnk')}</div>`;
},
runs(){
  const T=today(),R=[...S.runs].sort((a,b)=>a.k<b.k?1:-1),W=weekMiles(S),w0=weekStart(T),next=Array.from({length:8},(_,i)=>add(T,i)).find(k=>dayW(S,k).run&&!runsOn(S,k).length),nr=next&&dayW(S,next).run,l=R[0];
  if(!R.length)return`<div class="field"><h1>Runs</h1><p style="margin:8px 0 16px">Record on your watch, then add the distance and time here to track your pace. The calories come in with your watch sync.</p>${btn('addrun',ic('plus')+'Add a run','btn wh full')}</div>${nextRun(next,nr)}`;
  return`<div class="field"><div class="top"><h1>${nice(l.k)}, ${fd(l.mi,2)}</h1>${btn('addrun',ic('plus'),'icb','aria-label="Add a run by hand"')}</div><button data-a="run" data-v="${l.id}" style="display:block;width:100%;margin-top:14px" aria-label="Open this run"><div class="stats t3"><div><b class="num">${clock(l.sec)}</b><span>time</span></div><div><b class="num">${pace(l.sec/l.mi).split(' ')[0]}</b><span>per ${du()}</span></div><div><b class="num">${n0(l.kcal)}</b><span>calories, about</span></div></div></button></div>
  ${nextRun(next,nr)}
  <div class="sec"><div class="top"><h2>${W[7].mi?`${fd(W[7].mi)} this week`:'No runs yet this week'}</h2><small>Weekly ${du()}</small></div>${cols(W.map(x=>m2u(x.mi)),W.map(x=>short(x.k)),v=>trim(v))}</div>
  <div class="sec"><div class="top"><h2>Personal bests</h2></div><div class="stats">${bests(R).map(([a,b])=>`<div><b class="num">${a}</b><span>${b}</span></div>`).join('')}</div></div>
  <div class="sec"><div class="top"><h2>All runs</h2>${btn('addrun',ic('plus')+'Add','lnk')}</div><ul class="rows">${R.slice(0,ui.allRuns?999:6).map(r=>`<li><button class="row" data-a="run" data-v="${r.id}"><span class="g"><b>${fd(r.mi,2)}</b><small>${nice(r.k)}, ${esc(r.n)}</small></span><span class="v">${pace(r.sec/r.mi)}</span>${ic('r')}</button></li>`).join('')}</ul>${R.length>6&&!ui.allRuns?btn('allruns',`Show all ${R.length}`,'lnk'):''}</div>`;
},
prog(){
  const tr=inR(trend(S)),T=today(),p=S.p,{t}=S.plan;
  const seg=`<div class="seg" role="group" aria-label="Time range">${[[28,'4 weeks'],[56,'8 weeks'],[0,'All']].map(([v,l])=>`<button data-a="range" data-v="${v}" aria-pressed="${ui.range===v}">${l}</button>`).join('')}</div>`;
  const d=tr.length>1?tr[tr.length-1].t-tr[0].t:0,wks=tr.length>1?Math.max(1,Math.round(gap(tr[0].k,tr[tr.length-1].k)/7)):0,good=!p.goalWt||Math.abs(d)<.3||Math.sign(d)===Math.sign(p.goalWt-tr[0].t);
  const cur=tr.length?tr[tr.length-1].t:p.wt,L=lifts(S).filter(l=>l.x.b).sort((a,b)=>(b.b-b.a)/b.a-(a.b-a.a)/a.a).slice(0,5),w0=weekStart(T),sc=weekScore(S),P=inR(pacePts(S)),a=avgFood(S);
  if(L.length&&!L.some(l=>l.id===ui.lift))ui.lift=L[0].id;
  const pv=(q)=>q.reduce((s,x)=>s+x.y,0)/q.length,dp=P.length>5?pv(P.slice(0,3))-pv(P.slice(-3)):0;
  const g=[['Food',k=>items(S,k).length>0,()=>1],['Gym',k=>gymDone(S,k),k=>dayW(S,k).gym],['Cardio',k=>cardioDone(S,k),k=>dayW(S,k).run||planDay(S,k).cardio.length]];
  const eta=()=>{const x=projNow(S);if(!x||!t.need)return'';const off=t.need<0?x-p.goalWt:p.goalWt-x;return off<.75?' Your plan and logs get you there.':` Your plan and logs reach about ${fw(x,0)}, ${fw(off,0)} short.`};
  return`${inOut()}
  <div class="sec"><div class="top"><h2>${tr.length<2?'Your weight goal':Math.abs(d)<.3?'Holding steady':`${d<0?'Down':'Up'} ${fw(Math.abs(d))} in ${wks} ${wks===1?'week':'weeks'}`}</h2>${tr.length<2?btn('weight','Log weight','lnk'):''}</div><p style="margin-bottom:14px">${p.goalWt&&Math.abs(p.goalWt-cur)>.5?`${fw(Math.abs(p.goalWt-cur))} to go${p.goalDate?` by ${longD(p.goalDate)}`:''}.${eta()}`:'Consistency is what moves everything else.'}</p><div class="stats t3"><div><b class="num">${sc.done}/${sc.plan}</b><span>workouts done</span></div><div><b class="num">${n0(a.p)} g</b><span>protein a day</span></div><div><b class="num">${trim(m2u(weekMiles(S,1)[0].mi))}</b><span>${du()} this week</span></div></div>
  ${hasTarget(p)?`<div class="two" style="margin-top:16px">${btn('plan','Edit plan','btn alt')}${btn('goal','Change goal','btn alt')}</div>`:''}</div>
  ${watchCard()}
  ${bodyCard()}
  <div class="sec">${seg}</div>
  <div class="sec"><div class="top"><h2>What to work on</h2></div>${insights(S,fw).slice(0,3).map(tip).join('')}</div>
  ${checkCard()}
  ${tr.length>1?`<div class="sec"><div class="top"><h2>Weight</h2><small>Line is your 7 day average</small></div><div class="chart" data-c="wt" style="height:190px"></div>${tbl('Weight numbers',['Date','Weight','Average'],tr.slice(-14).reverse().map(x=>[short(x.k),fw(x.y),fw(x.t)]))}</div>`:''}
  <div class="sec"><div class="top"><h2>This week</h2></div><div class="grid7"><span></span>${WK.map(x=>`<span>${DN[x]}</span>`).join('')}${g.map(([n,f,pl])=>`<span style="text-align:left">${n}</span>`+WK.map((_,i)=>{const k=add(w0,i),y=f(k),pp=started(S,k)&&pl(k);return`<i class="${y?'y':pp?'m':''}" style="${!y&&!pp?'background:none':''}" title="${n}, ${DN[dow(k)]}: ${y?'done':pp?'planned':'not planned'}">${y?ic('ok'):''}</i>`}).join('')).join('')}</div><p class="sm" style="margin-top:8px">Dashed boxes are planned and not done yet.</p></div>
  ${L.length?`<div class="sec"><div class="top"><h2>Strength</h2><small>Start to best</small></div>${L.map(l=>`<button class="lift" style="width:100%;display:block" data-a="lift" data-v="${l.id}" aria-expanded="${ui.lift===l.id}"><span class="top"><span>${l.x.n}</span><span>${trim(w2u(l.a))} to ${fw(l.b)}</span></span><span class="bar" style="display:block"><i style="width:${l.b/Math.max(...L.map(x=>x.b))*100}%"></i><u style="width:${l.a/Math.max(...L.map(x=>x.b))*100}%"></u></span></button>${ui.lift===l.id?`<div class="chart" data-c="lift" style="height:190px;margin:8px 0"></div>`:''}`).join('')}</div>`:''}
  ${P.length>1?`<div class="sec"><div class="top"><h2>Running pace</h2><small>3 run average, higher is faster</small></div>${Math.abs(dp)>5?`<p style="margin-bottom:8px">Your last 3 runs were ${Math.round(Math.abs(dp)/(kg()?1.609:1))} seconds per ${du()} ${dp>0?'faster':'slower'} than your first 3 in this range.</p>`:''}<div class="chart" data-c="pace" style="height:190px"></div>${tbl('Run numbers',['Date','Pace'],P.slice(-12).reverse().map(x=>[short(x.k),pace(x.y)]))}</div>`:''}`;
}};
function bars(list,key,goal,color,name){
  const G=x=>(key==='burn'?x.g:x.ge)??goal,flat=list.every(x=>x.old||G(x)===goal)&&!list.every(x=>x.old),mx=Math.max(...list.map(x=>G(x)*1.12),...list.map(x=>x[key]))||1;
  return`<div class="cb" role="img" aria-label="${name}, goal ${n0(goal)}">${flat?`<div class="gl" style="bottom:${goal/mx*100}%"></div>`:''}${list.map(x=>{const v=x.plan?G(x):x[key];return`<div title="${x.l}: ${n0(v)} ${x.plan?'planned':'logged'}">${!flat&&!x.plan&&!x.old?`<u style="bottom:${G(x)/mx*100}%"></u>`:''}${x.now&&v?`<b>${n0(v)}</b>`:''}<i style="height:${v/mx*100}%;background:${x.plan?'var(--sf2)':color}"></i></div>`}).join('')}</div><div class="colx" style="gap:6px">${list.map(x=>`<span ${x.now?'style="color:var(--ink);font-weight:700"':''}>${x.l}</span>`).join('')}</div>`;
}
// Same plan starting from today's weight, for edits and corrections.
function rebased(){const c=trend(S).slice(-1)[0],p=JSON.parse(JSON.stringify(S.p));if(p.age>=18&&hasTarget(p)){p.eat=S.plan.t.cal;p.adj=0}if(p.goalDate&&p.goalDate>today()){p.wt=c?Math.round(c.t*10)/10:p.wt;p.from=today()}return p}
// Home: how today and the days so far compare with the plan, and where that lands on the goal date.
function closeCard(s,t){
  const p=S.p,T=today(),y=tally(S),w=projNow(S),off=w-p.goalWt,b=y.diff,q=y.n?fromToday(S):null,qt=q&&targets(q),need=qt&&qt.exNum,past=y.days.filter(d=>d.k<T).slice(-7).reverse();
  return`<div class="sec"><div class="top"><h2>How close you are</h2></div>${macros(s,t,T)}
  <div class="note"><div class="stats"><div><b class="num">${fw(w)}</b><span>projected on ${short(p.goalDate)}</span></div><div><b class="num">${y.n?`${Math.max(0,Math.round(y.net/y.goal*100))}%`:'Day 1'}</b><span>${y.n?'of your burn goal so far':'your total starts today'}</span></div></div>
  <p style="margin-top:10px">${off<=.3?'On track for your goal.':`${fw(off)} over your goal if the days left go to plan.`}${y.n&&Math.abs(b)>=50?` So far you are ${n0(Math.abs(b))} calories ${b<0?'behind':'ahead'}, about ${fw(Math.abs(b)/3500)}.`:''}</p>
  ${need&&Math.abs(need-t.ex)>=50?`<p style="margin-top:8px">To land on ${fw(p.goalWt)} from here takes about <b>${n0(need+qt.nm)}</b> active calories a day. Your daily goal stays ${n0(t.ex+t.nm)} unless you change it.</p>${btn('renew',`Make ${n0(need+qt.nm)} my daily goal`,'lnk')}`:''}</div>
  ${past.length?`<h3 style="margin:18px 0 2px">Day by day</h3><ul class="rows">${past.map(d=>`<li><button class="row" data-a="dayfood" data-v="${d.k}"><span class="g"><b>${nice(d.k)}</b><small>${d.logged?`${d.food?`Ate ${n0(d.eat)} of ${n0(d.cal)}`:'No food logged'}. ${d.ex?`Burned ${n0(d.burn)} of ${n0(d.goal)}`:'No watch data'}.${d.low?` Under your ${n0(d.low)} food minimum, so eat more.`:''}`:'Nothing logged'}</small></span><span class="v">${d.logged&&d.pct!==null?d.pct+'%':''}</span>${ic('r')}</button></li>`).join('')}</ul><p class="sm" style="margin-top:6px">The percent is your active calories, minus anything you ate over target, out of that day's burn goal.${y.missing?` ${y.missing} ${y.missing===1?'day has':'days have'} nothing logged. The projection counts ${y.missing===1?'it':'them'} as on plan.`:''}</p>`:''}</div>`;
}
function checkCard(){
  const c=calibrate(S);if(!c)return'';const head='<div class="sec"><div class="top"><h2>How accurate is your number?</h2></div><div class="note" style="margin:0">';
  if(!c.ready)return`${head}<p>Your burn is an estimate for now. After two weeks of logs I will correct it from your real food, exercise and weight.</p>${bar(c.food,10)}<p class="sm" style="margin-top:4px">${Math.min(c.food,10)} of 10 days with food and exercise</p>${bar(c.wts,8)}<p class="sm" style="margin-top:4px">${Math.min(c.wts,8)} of 8 weigh-ins</p></div></div>`;
  if(S.ck&&gap(S.ck,today())<7)return'';
  const p=rebased(),a=targets(p),b=targets({...p,cor:c.cor}),d=b.normal-a.normal;
  if(Math.abs(d)<100)return`${head}<p>Your last 3 weeks of logs match the estimate, so your numbers stand.</p></div></div>`;
  return`${head}<p>From your last 3 weeks of logs, your body uses about <b>${n0(Math.abs(d))}</b> calories a day ${d>0?'more':'less'} than I estimated.</p>${a.need<0&&a.N?`<p style="margin-top:6px">Hitting ${short(p.goalDate)} then takes <b>${n0(b.exNeed)}</b> a day in workouts and cardio, instead of ${n0(a.exNeed)}.</p>`:''}<div class="two" style="margin-top:12px">${btn('ck','Correct my numbers','btn',`data-v="${c.cor}"`)}${btn('ck','Not now','btn alt','data-v=""')}</div></div></div>`;
}
const volTable=week=>`<ul class="rows">${Object.entries(volume(week)).map(([m,v])=>`<li class="row" style="min-height:38px;padding:5px 0"><span class="g">${m}</span><span class="sm">${v.days} ${v.days===1?'day':'days'}</span><span class="v" style="width:62px;text-align:right">${v.sets} sets</span></li>`).join('')}</ul>`;
function bodyCard(){
  const p=S.p,t=S.plan.t,hd=`<div class="sec"><div class="top"><h2>Body goal</h2>${p.look?btn('body','Edit','lnk'):''}</div>`;
  if(!p.look)return`${hd}<div class="note" style="margin:0"><p>Tell me the body you want, such as slim and toned or bigger and stronger, and I will rebuild your workouts for it.</p>${btn('body','Set my body goal','btn full','style="margin-top:12px"')}</div></div>`;
  const l=lifts(S).filter(x=>x.x.b),up=l.filter(x=>x.h[x.h.length-1].v>x.a).length,dn=l.filter(x=>x.h[x.h.length-1].v<x.b*.93).length;
  return`${hd}<div class="note" style="margin:0"><h3>${LOOK[p.look][0]}</h3>${p.lookNote?`<p style="margin-top:4px">${esc(p.lookNote)}</p>`:''}<p class="sm" style="margin-top:4px">${[p.focus.length&&`Extra work for ${p.focus.join(', ')}`,p.legs!=='normal'&&LEGS[p.legs]].filter(Boolean).join('. ')}</p>${p.age>=18&&p.goal==='lose'&&t.N&&p.mode!=='num'?`<p style="margin-top:10px"><b>Your pace, ${wp(p,t.rate)} a week.</b> ${musclePace(p,t.rate)[1]}</p>`:''}${l.length>2?`<p style="margin-top:10px"><b>Strength: ${up} of ${l.length} lifts are up.</b> ${dn?`${dn} ${dn===1?'has':'have'} dropped. Check your protein and sleep first.`:'Holding or gaining strength while you lose weight is the best sign that you are keeping muscle.'}</p>`:''}</div><details><summary>Sets a week for each muscle</summary>${volTable(S.plan.week)}<p class="sm" style="margin-top:6px">Presses and rows count half for your arms.</p></details></div>`;
}
function paintBody(){
  const b=stack?.b,el=$('#bdy');if(!b||!el)return;const y=el.scrollTop;
  el.innerHTML=bodyFields(S.p.age<18).map(f=>`${f.l?`<div class="lab" style="margin-top:18px">${f.l}</div>`:''}<div class="${f.chips?'chips':''}" role="group">${f.o.map(x=>{const on=f.multi?b[f.k].includes(x.v):b[f.k]===x.v;return`<button class="${f.chips?'':'opt'}" data-a="bodyopt" data-k="${f.k}" data-v="${x.v}" aria-pressed="${on}">${f.chips?x.b:`<span class="g"><b>${x.b}</b><small>${x.s}</small></span><span class="tick ${on?'on':''}">${ic('ok')}</span>`}</button>`}).join('')}</div>`).join('')+noteField(b.lookNote);el.scrollTop=y;
}
// Progress opens with calories eaten and burned, each against its own goal. Burned is only what the watch reports, never
// resting calories, so the two are not subtracted from each other. Projected weight shows whether they add up.
function inOut(){
  const{t}=S.plan,T=today(),wk=ui.eb==='w',off=ui.cw||0,m=wk?7:1,L=wk?weekBars(S):dayBars(S,off),all=dayBars(S),W=all.filter(x=>!x.old),td=all.find(x=>x.now),z=(l,f)=>l.reduce((a,x)=>a+x[f],0);
  const now=wk?all.filter(x=>!x.plan):[td],fed=now.filter(x=>x.food),eat=z(now,'eat'),act=z(now,'act'),ex=z(now,'burn'),ga=wk?z(W,'ga'):td.ga,ge=wk?z(W,'ge'):td.ge,w=projNow(S);
  const left=W.filter(x=>x.plan||x.now).length,el=Math.max(0,z(W,'ge')-z(W,'eat')),bl=Math.max(0,z(W,'ga')-z(W,'act')),span=wk?'this week':'today';
  const seg=`<div class="seg" role="group" aria-label="Daily or weekly">${[['d','Daily'],['w','Weekly']].map(([v,l])=>`<button data-a="eb" data-v="${v}" aria-pressed="${wk===(v==='w')}">${l}</button>`).join('')}</div>`;
  const D=wk?W.filter(x=>!x.plan):[td],run=D.reduce((a,x)=>a+runsOn(S,x.k).reduce((b,r)=>b+r.kcal,0),0),lift=D.reduce((a,x)=>a+(S.log[x.k]?.kcal||0),0),cd=D.reduce((a,x)=>a+(S.day[x.k]?.ce||0),0),log=D.reduce((a,x)=>a+(S.day[x.k]?.log||0),0),line=(l,v,s)=>`<li class="row" style="min-height:44px;padding:7px 0"><span class="g">${l}${s?`<small style="display:block">${s}</small>`:''}</span><span class="v">${n0(v)}</span></li>`;
  return`<div class="field"><h1>Eaten and burned</h1><div class="io">${[['Eaten',eat,ge,'var(--in)'],['Burned',act,ga,'var(--out)']].map(([n,v,g,c])=>`<div><span>${n} ${span}</span><b class="num">${n0(v)}</b><small>of ${n0(g)}</small>${bar(v,g,c)}</div>`).join('')}</div>
  ${w&&t.need<0?`<p class="net">Your logs and plan put you at <b>${fw(w)}</b> on ${short(S.p.goalDate)}.</p>`:''}</div>
  <div class="sec">${seg}${wk?'':`<div class="top" style="margin-top:8px">${btn('cw',ic('l'),'icb sf',`data-v="-1" aria-label="Previous week" ${off<=-8?'disabled':''}`)}<b>${off===0?'This week':off===1?'Next week':off===-1?'Last week':`${short(L[0].k)} to ${short(L[6].k)}`}</b>${btn('cw',ic('r'),'icb sf',`data-v="1" aria-label="Next week" ${off>=4?'disabled style="opacity:.35"':''}`)}</div>`}
  <div class="top" style="margin:16px 0 8px"><h3>Calories eaten</h3><small>${!wk&&L.some(x=>!x.old&&x.ge!==t.cal)?'Goal changes by day':`Goal ${n0(t.cal*m)} a ${wk?'week':'day'}`}</small></div>${ioBars(L,'in',m)}
  <div class="top" style="margin:20px 0 8px"><h3>Calories burned</h3><small>${wk?`Goal ${n0((t.nm+t.ex)*7)} a week`:'Everything on your watch'}</small></div>${ioBars(L,'out',m)}
  <p class="sm" style="margin-top:10px">Pale bars are planned. A dashed box means no food was logged.${wk?' Labels show the Monday each week starts.':''}</p>
  ${tbl('Eaten and burned as numbers',[wk?'Week':'Day','Eaten','Burned'],L.filter(x=>!x.plan).map(x=>{return[wk?short(x.k):x.l,x.food?n0(x.eat):'Not logged',x.act||x.days?.some(d=>S.day[d.k]?.at)||S.day[x.k]?.at?n0(x.act):'No data']}))}
  <div class="note"><b>Left this week</b><p>${n0(el)} calories to eat and ${n0(bl)} calories to burn, over ${left} ${left===1?'day':'days'} including today.</p></div></div>
  <div class="sec"><div class="top"><h2>Where your burn came from</h2><small>${wk?'This week':'Today'}</small></div><ul class="rows">${line('Workouts and cardio',ex)}${line('Everyday movement',Math.max(0,act-ex),'Walking around, stairs, chores')}</ul><p class="sm">Your watch sends one total, so this split is an estimate. All of it counts.</p>
  ${run+lift+cd+log?`<h3 style="margin:16px 0 2px">What you logged</h3><ul class="rows">${lift?line('Lifting',lift,'About'):''}${cd?line('Cardio you ticked off',cd,'About'):''}${run?line('Runs',run,'About'):''}${log?line('Added by hand',log,'On top of your watch'):''}</ul>`:''}
  <div class="top" style="margin:18px 0 8px"><h3>Workouts and cardio only</h3><small>Goal ${wk?n0(t.ex*7)+' a week':'follows your day plan'}</small></div>${bars(L,'burn',t.ex*m,'var(--out)','Exercise calories burned')}
  ${btn('burn',ic('plus')+'Add exercise my watch missed','lnk')}</div>`;
}
// Bars for calories eaten or burned. The dash on each bar is that day's goal.
function ioBars(list,kind,m){
  const t=S.plan.t,out=kind==='out',G=x=>x.old?0:m>1&&x.now?x.days.reduce((a,d)=>a+(d.old?0:out?d.ga:d.ge),0):out?(m>1?(t.nm+t.ex)*7:x.ga):m>1?t.cal*7:x.ge,V=x=>x.plan?G(x):out?x.act:x.eat,mx=Math.max(...list.map(x=>Math.max(G(x),V(x))))*1.12||1,h=v=>v/mx*100;
  return`<div class="cb" role="img" aria-label="${out?'Calories burned':'Calories eaten'}: ${list.filter(x=>!x.plan).map(x=>`${x.l} ${!out&&!x.food?'not logged':n0(V(x))}`).join(', ')}">${list.map(x=>{const v=V(x),none=!out&&!x.food&&!x.plan;return`<div title="${x.l}: ${none?'not logged':n0(v)+(x.plan?' planned':'')}">${!x.plan&&G(x)?`<u style="bottom:${h(G(x))}%"></u>`:''}${v&&!x.plan&&(x.now||list.length<8)?`<b class="${x.now?'':'lo'}">${n0(v)}</b>`:''}${none?'<i class="none"></i>':x.plan?`<i style="height:${h(v)}%;background:var(--sf2)"></i>`:`<i style="height:${h(v)}%;background:var(--${out?'out':'in'})"></i>`}</div>`}).join('')}</div><div class="colx" style="gap:6px">${list.map(x=>`<span ${x.now?'style="color:var(--ink);font-weight:700"':''}>${x.l}</span>`).join('')}</div>`;
}
const tbl=(t,h,r)=>`<details><summary>${t}</summary><table><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr>${r.map(x=>`<tr>${x.map(y=>`<td>${y}</td>`).join('')}</tr>`).join('')}</table></details>`;
const tip=x=>{const q=`${ic(x.i)}<span class="g"><b>${esc(x.t)}</b><small>${esc(x.d)}</small></span>`;return x.go==='sync'?syncBtn(q,'tip','style="text-decoration:none;color:inherit"'):x.go==='backup'?`<button class="tip" data-a="backup">${q}</button>`:`<button class="tip" data-a="tab" data-v="${x.go}">${q}</button>`};
const mealNow=()=>{const h=new Date().getHours();return h<11?0:h<15?1:h<17?3:h<21?2:3};
const nextRun=(k,r)=>r?`<div class="sec"><div class="top"><h2>Next up</h2><small>${nice(k)}</small></div><div class="tip">${ic('flag')}<span><b>${r.n}, ${fd(r.mi)}</b><small>${r.cue}</small></span></div></div>`:'';
const bests=R=>{const q=R.filter(r=>r.mi>=1),f=q.length?q.reduce((a,b)=>a.sec/a.mi<b.sec/b.mi?a:b):null,l=R.reduce((a,b)=>a.mi>b.mi?a:b),five=R.filter(r=>r.mi>=3.1).map(r=>r.sec/r.mi*3.107).sort((a,b)=>a-b)[0];return[[fd(l.mi,2),'longest run'],...(f?[[pace(f.sec/f.mi),'fastest average']]:[]),...(five?[[clock(five),'5K at best pace']]:[]),[fd(R.reduce((s,r)=>s+r.mi,0),0),'total distance']]};
function exRow(e,k,fut){
  const x=exById(e.id),ss=S.log[k]?.ex[e.id]||startSets(S,e,k),dn=ss.length&&ss.every(s=>s.d),op=ui.open===e.id,l=lastSets(S,e.id,k),core=/plank|wsit/.test(e.id);
  return`<div class="ex ${dn?'done':''}"><button class="row" data-a="open" data-v="${e.id}" aria-expanded="${op}"><span class="tick ${dn?'on':''}">${ic('ok')}</span><span class="g"><b>${x.n}</b><small>${e.s} sets of ${core?'30 to 60 seconds':`${e.lo} to ${e.hi}`}${l?`. Last ${x.b?fw(l.sets[0].w)+' × ':''}${l.sets.map(s=>s.r).join(', ')}`:''}</small></span>${ic(op?'up':'r')}</button>
  ${op?`<p class="sm" style="margin:0 0 10px">${x.cue}</p>${ss.map((s,i)=>`<div class="set"><span>Set ${i+1}</span>${x.b?`<input type="number" inputmode="decimal" min="0" aria-label="Weight in ${wu()}, set ${i+1}" placeholder="${wu()}" value="${s.w?trim(w2u(s.w)):''}" data-set="w" data-e="${e.id}" data-i="${i}" ${fut?'disabled':''}>`:'<span class="sm" style="text-align:center">Bodyweight</span>'}<input type="number" inputmode="numeric" min="0" aria-label="Reps, set ${i+1}" value="${s.r}" data-set="r" data-e="${e.id}" data-i="${i}" ${fut?'disabled':''}><button class="chk" data-a="set" data-e="${e.id}" data-i="${i}" aria-pressed="${!!s.d}" aria-label="Set ${i+1} done" ${fut?'disabled style="opacity:.4"':''}>${ic('ok')}</button></div>`).join('')}<div class="top">${btn('swap',ic('swap')+'Swap exercise','lnk',`data-v="${e.id}"`)}${fut?'<small>Opens on the day</small>':`<small>${x.b?wu()+' and ':''}${core?'seconds':'reps'}</small>`}</div>`:''}</div>`;
}

/* ---------- rendering ---------- */
let lastTab;
function render(){
  if(!S){welcome();return}
  $('#setup').classList.toggle('show',!!Q);
  const v=$('#view'),y=v.scrollTop,f=document.activeElement?.dataset?JSON.stringify({...document.activeElement.dataset}):'';
  v.innerHTML=V[ui.tab]();v.scrollTop=lastTab===ui.tab?y:0;lastTab=ui.tab;
  $('#tabs').innerHTML=[['home','Home'],['food','Food'],['gym','Gym'],['runs','Runs'],['prog','Progress']].map(([k,l])=>`<button data-a="tab" data-v="${k}" ${ui.tab===k?'aria-current="page"':''}>${ic({runs:'run'}[k]||k)}${l}</button>`).join('');
  $('#tabs').style.display='';if(f.length>2)[...document.querySelectorAll('#view [data-a],#tabs [data-a]')].find(b=>JSON.stringify({...b.dataset})===f)?.focus({preventScroll:true});
  document.querySelectorAll('.chart').forEach(lineChart);
}
const commit=()=>{save();render()};
// Hitting the day's burn goal sets off the flash, once each time it is crossed.
const goalHit=()=>moveGoal(S,today())>0&&actBurn(S,today())>=moveGoal(S,today());
function change(msg,fn){undoS=JSON.stringify(S);const was=goalHit();fn();commit();const hit=!was&&goalHit();if(hit)flash();toast(hit?`Hero time! You hit today's burn goal`:msg,1)}
function toast(m,undo){const t=$('#toast');t.innerHTML=`<span>${esc(m)}</span>${undo?'<button data-a="undo">Undo</button>':''}`;t.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('show'),4500)}
function sheet(title,html,tall){
  stopCam();
  if(!$('#sheet').classList.contains('show'))lastFocus=document.activeElement;
  $('#toast').classList.remove('show');
  $('#sheet').innerHTML=`<header><h2 id="sht">${esc(title)}</h2>${btn('close',ic('x'),'icb sf','aria-label="Close"')}</header>${html}`;
  $('#sheet').className='show'+(tall?' tall':'');$('#scrim').classList.add('show');$('#sheet .icb').focus({preventScroll:true});
}
const close=()=>{stopCam();rx=null;$('#sheet').className='';$('#sheet').innerHTML='';$('#scrim').classList.remove('show');stack=null;lastFocus?.isConnected&&lastFocus.focus({preventScroll:true})};
const day=k=>S.day[k]??=newDay();

/* ---------- food sheets ---------- */
const fk=()=>ui.tab==='food'&&ui.fday||today();

/* ---------- actions ---------- */
const A={
tab(d){ui.tab=d.v;ui.fday=ui.gday=ui.open=null;close();render()},close,
undo(){if(undoS){S=JSON.parse(undoS);undoS=null;commit();$('#toast').classList.remove('show')}},
fday(d){const k=add(ui.fday||today(),+d.v);if(k<=today()){ui.fday=k;render()}},
gday(d){ui.gday=d.v;ui.open=null;render()},range(d){ui.range=+d.v;render()},allruns(){ui.allRuns=1;render()},
eb(d){ui.eb=d.v;render()},cw(d){ui.cw=clamp((ui.cw||0)+ +d.v,-8,4);render()},
mode(d){const p=P();p.mode=d.v;p.ex=null;refreshEd()},
ed(d){const p=P(),t=targets(p),v=edVal(t,d.k)+ +d.v,st=Math.abs(d.v),e=setEd(p,d.k,Math.round(v/st)*st);refreshEd(null,e)},
fit(d){const p=P(),t=targets(p);if(d.v==='x')p.mac=null;else if(d.v==='c')p.mac={p:t.prot,f:t.fat,c:Math.round((t.cal-t.prot*4-t.fat*9)/4)};else p.eat=r10(t.macCal);refreshEd()},
plan(){const p=rebased();if(p.age<18){sheet('Edit my plan','<div class="bd"><p>Your targets cover what you burn while you are growing, so they are not editable here. You can still change your workouts.</p></div>');return}
sheet('Edit my plan','<div class="bd" id="edb"></div>'+`<div class="say">${btn('plan2','Save changes','btn full')}</div>`,1);stack={p,t0:targets(p)};$('#edb').innerHTML=editor(p,targets(p))+(p.goalDate&&hasTarget(p)?'<h3 style="margin:20px 0 6px">Where this plan takes you</h3><div class="chart" data-c="path" style="height:190px"></div>':'');refreshEd()},
plan2(){const p=stack.p;change('Plan updated',()=>{S.p=p;S.plan.t=targets(p)});close()},
everyday(){Q.p.cardioDays=Q.p.cardioDays.length===7?[]:[...WK];setup(1)},
big(d){readNums();const v=+d.v,l=Q.p.big||[];Q.p.big=l.includes(v)?l.filter(x=>x!==v):[...l,v];setup(1)},
burn(d){const k=d?.k||today(),c=k===today()?planDay(S,k).cardio[d?.v]:null,x=S.day[k]||{},had=x.log||0;sheet(c?c.n:'Add exercise',`<div class="bd"><p class="sm">${c?`I filled in the plan, so change it to what you did.${worn(dayOf(S,k))?' Your watch already has numbers for today, so this only ticks it off. Sync again to count it.':' This stands in until you sync your watch.'}`:'Only add exercise your watch did not record. It goes on top of your watch numbers.'}</p>${c?'':`<label for="bd1">Day</label><input id="bd1" type="date" value="${k}" max="${today()}">`}<label for="bi">Calories burned</label><input id="bi" type="number" value="${c?c.kcal:''}" min="1" inputmode="numeric" style="font-size:28px;text-align:center;min-height:64px"><p class="err" id="be2" hidden></p>${btn('burn2',c?'Mark as done':'Save','btn full','style="margin-top:16px"')}${c&&x.cd?btn('uncd','Not done after all','lnk'):''}${had&&!c?`<p style="margin-top:16px">Added by hand ${k===today()?'today':'that day'}: ${n0(had)} calories.</p>${btn('burn0','Clear it and start over','lnk',`data-k="${k}"`)}`:''}</div>`);stack={cd:!!c,k}},
burn2(){const cd=stack?.cd,k=$('#bd1')?.value||stack?.k||today(),v=Math.round(+$('#bi').value),bad=k>today()?'Pick today or an earlier day.':v>0&&v<=20000?'':'Enter the calories you burned.';if(bad){$('#be2').hidden=false;$('#be2').textContent=bad;return}change(cd?'Cardio done':`Added ${n0(v)} calories burned${k===today()?'':' on '+nice(k)}`,()=>{const x=day(k);if(cd){x.cd=1;x.ce=v}else x.log=(x.log||0)+v});close()},
uncd(){change('Cardio cleared',()=>{const x=day(today());delete x.cd;delete x.ce});close()},
burn0(d){change('Cleared',()=>{day(d.k).log=0});close()},
renew(){change('Daily goal updated',()=>{S.p=fromToday(S);S.plan.t=targets(S.p)})},
dayfood(d){const c=closeness(S,d.v);sheet(nice(d.v),`<div class="bd"><div class="stats" style="margin:6px 0 16px"><div><b class="num">${n0(c.eat)}</b><span>eaten of ${n0(c.cal)}</span></div><div><b class="num">${n0(c.burn)}</b><span>burned of ${n0(c.goal)}</span></div></div>${macros(sum(items(S,d.v)),dayT(S,d.v),d.v)}<div style="display:grid;gap:10px;margin-top:20px">${btn('openfood','Add or fix food','btn full',`data-v="${d.v}"`)}${btn('burn','Add exercise my watch missed','btn alt full',`data-k="${d.v}"`)}</div></div>`)},
vit(d){const k=d.k;if(S.day[k]?.vit){change('Multivitamin removed',()=>{delete S.day[k].vit});return}if(S.vit){change('Multivitamin logged',()=>{day(k).vit={...S.vit}});return}A.vitset(d)},
vitset(d){const v=S.vit||{};sheet('My multivitamin',`<div class="bd"><p class="sm">Copy these from the label. Put 0 if it has none, and leave a box empty if you are not sure. You only do this once.</p>${NUTS.map(([n,l,u])=>`<label for="v${n}">${l}, ${u}</label><input id="v${n}" type="number" min="0" step="0.1" inputmode="decimal" value="${v[n]??''}">`).join('')}<p class="sm" style="margin-top:8px">If the label gives vitamin D in IU, divide by 40. So 1,000 IU is 25 mcg.</p><p class="err" id="ve" hidden></p>${btn('vit2',d.k?'Save and log it':'Save','btn full',`data-k="${d.k||''}" style="margin-top:16px"`)}</div>`)},
vit2(d){const o={},R=nutRef(S.p);for(const[n,l,u]of NUTS){const x=$('#v'+n).value;o[n]=x===''?null:+x;if(o[n]!==null&&!(o[n]>=0&&o[n]<=2000)){$('#ve').hidden=false;$('#ve').textContent=`Check the ${l.toLowerCase()} number.`;return}if(o[n]>R[n][1]&&!stack?.ok){$('#ve').hidden=false;$('#ve').textContent=`${amt(o[n])} ${u} of ${n==='vd'?'vitamin D':l.toLowerCase()} is over the ${R[n][1]} ${u} daily upper limit. Check the label${n==='vd'?' and that you divided IU by 40':''}. If it is right, ask a doctor before taking it. Tap save again to log it anyway.`;stack={ok:1};return}}change(d.k?'Multivitamin logged':'Multivitamin saved',()=>{S.vit=o;if(d.k)day(d.k).vit={...o}});close()},
openfood(d){close();ui.tab='food';ui.fday=d.v;render()},
body(){const p=S.p;sheet('Body goal',`<div class="bd" id="bdy"></div><div class="say">${btn('body2','Rebuild my workouts','btn full')}</div>`,1);stack={b:JSON.parse(JSON.stringify(p.look?{look:p.look,focus:p.focus,past:p.past||[],lookNote:p.lookNote||'',legs:p.legs||'normal'}:{look:'',focus:p.focus||[],past:[],lookNote:'',legs:'normal'}))};paintBody()},
bodyopt(d){const b=stack.b;if($('#sl'))b.lookNote=$('#sl').value.trim();if(d.k==='look'||d.k==='legs')b[d.k]=d.v;else b[d.k]=b[d.k].includes(d.v)?b[d.k].filter(x=>x!==d.v):[...b[d.k],d.v];paintBody()},
body2(){const b=stack.b;b.lookNote=$('#sl').value.trim();if(!b.look)readLook(b.lookNote,b);if(!b.look)b.look='bal';let r;undoS=JSON.stringify(S);r=setBody(S,{look:b.look,note:b.lookNote,focus:b.focus,past:b.past,legs:b.legs});commit();close();toast(r.was!==r.now?`Workouts rebuilt. Burn goal is now ${n0(r.now)} a day, was ${n0(r.was)}`:'Workouts rebuilt for your body goal',1)},
lift(d){ui.lift=d.v;render()},open(d){ui.open=ui.open===d.v?null:d.v;render()},
water(d){const k=d.k||today();change('Added a glass of water',()=>day(k).water++)},
unwater(d){change('Removed a glass',()=>{const x=day(d.k);x.water=Math.max(0,x.water-1)})},
addfood(d){foodSheet(d.v)},
edit(d){const o=items(S,fk()).find(i=>i.id===d.v);if(o)amount(o,o)},
q(d){const z=stack.f.g1?10:stack.f.s==='1 oz'?1:.25;stack.q=Math.max(z,Math.round((stack.q+Math.sign(d.v)*z)/z)*z);$('#amq').value=trim(stack.q,2);stack.paint()},
meal(d,el){stack.m=+d.v;[...el.parentNode.children].forEach(b=>b.setAttribute('aria-pressed',b===el))},
put(){const{f,o,q,m}=stack,k=fk();if(rx){if(o){o.f=f;o.q=q}else{S.draft.i.push({id:uid(),f:JSON.parse(JSON.stringify(f)),q});keepFood(f)}save();recipeSheet();return}change(o?'Saved':`Added ${f.n}`,()=>{if(o){const i=S.food[k].find(x=>x.id===o.id);i.q=q;i.m=m}else{(S.food[k]??=[]).push(mk(f,q,m));keepFood(f)}});close()},
del(){const o=stack.o,k=fk();if(rx){S.draft.i=S.draft.i.filter(x=>x!==o);save();recipeSheet();return}change(`Removed ${o.n}`,()=>{S.food[k]=S.food[k].filter(x=>x.id!==o.id)});close()},
addsaved(d){const s=SAVED[d.v],m=d.m!=null?+d.m:stack.m,k=fk();change(`Added ${s.n}`,()=>{(S.food[k]??=[]).push(...s.i.map(([id,q])=>mk(FOODS.find(f=>f.id===id),q,m)))});close()},
addmine(d){const s=S.meals[d.v],m=stack.m,k=fk();change(`Added ${s.n}`,()=>{(S.food[k]??=[]).push(...s.i.map(i=>({...i,id:uid(),m})))});close()},
savemeal(d){const l=items(S,fk()).filter(i=>i.m===+d.v);sheet('Save as a meal',`<div class="bd"><label for="mn">Name</label><input id="mn" maxlength="40" value="My ${MEALS[d.v].toLowerCase()}"><p class="sm" style="margin:10px 0 16px">${l.map(i=>esc(i.n)).join(', ')}</p>${btn('savemeal2','Save meal','btn full')}</div>`);stack={l}},
savemeal2(){const n=$('#mn').value.trim()||'My meal',i=stack.l;change('Meal saved',()=>{(S.meals??=[]).unshift({n,i})});close()},
weight(){const T=today(),c=S.wt[T]??trend(S).slice(-1)[0]?.y??S.p.wt;sheet('Weigh in',`<div class="bd"><label for="wi">Weight today, ${wu()}</label><input id="wi" type="number" step="0.1" inputmode="decimal" value="${trim(w2u(c))}" style="font-size:28px;text-align:center;min-height:64px"><p class="err" id="we" hidden></p><p class="sm" style="margin:12px 0 16px">Daily ups and downs are mostly water. Your plan follows the 7 day average.</p>${btn('weight2','Save weight','btn full')}</div>`)},
weight2(){const v=u2w(+$('#wi').value);if(!(v>60&&v<700)){$('#we').hidden=false;$('#we').textContent='That does not look right. Check the number.';return}change('Weight saved',()=>{S.wt[today()]=Math.round(v*10)/10});close()},
set(d){const k=ui.gday||today(),w=dayW(S,k).gym,e=w.ex.find(x=>x.id===d.e),L=S.log[k]??={name:w.name,ex:{}};const s=(L.ex[e.id]??=startSets(S,e,k))[d.i];s.d=s.d?0:1;if(s.d){ui.rest={end:Date.now()+(e.hi<=8?150:90)*1e3};tick();const all=L.ex[e.id].every(x=>x.d);if(all){const n=w.ex.find(x=>!(L.ex[x.id]?.every(y=>y.d)));ui.open=n?.id||null;if(!n){ui.rest=null;tick()}}}commit()},
swap(d){const k=ui.gday||today(),g=dayW(S,k).gym,e=g.ex.find(x=>x.id===d.v),c=allowed(S.p).filter(x=>x.pat===exById(e.id).pat&&(x.id===e.id||!g.ex.some(y=>y.id===x.id)));if(c.length<2){toast('No other option fits your equipment and limits');return}const n=c[(c.findIndex(x=>x.id===e.id)+1)%c.length];change(`Swapped in ${n.n}`,()=>{const h=dayW(S,k).gym.ex.find(x=>x.id===d.v);h.id=n.id;if(!S.ovr?.[k]?.w)keepEx(S,dayW(S,k).gym);if(S.log[k])delete S.log[k].ex[d.v];ui.open=n.id})},
finish(){const k=ui.gday||today(),L=S.log[k],sets=Object.values(L.ex).flat().filter(s=>s.d),vol=sets.reduce((a,s)=>a+s.w*s.r,0),pr=[];for(const[id,ss]of Object.entries(L.ex)){const x=exById(id);if(!x.b)continue;const b=Math.max(0,...ss.filter(s=>s.d).map(s=>s.w)),o=Math.max(0,...Object.keys(S.log).filter(q=>q<k).flatMap(q=>(S.log[q].ex[id]||[]).filter(s=>s.d).map(s=>s.w)));if(o&&b>o)pr.push(`${x.n}: ${fw(b)}`)}L.fin=1;{const g=dayW(S,k).gym,all=g?g.ex.reduce((a,e)=>a+e.s,0):sets.length;L.kcal=r10(Math.min(S.p.mins,75)*5.2*Math.min(1,sets.length/Math.max(1,all)))}ui.rest=null;tick();commit();flash();
  sheet('Workout finished',`<div class="bd"><div class="stats" style="margin:8px 0 16px"><div><b class="num">${sets.length}</b><span>sets</span></div><div><b class="num">${n0(w2u(vol))}</b><span>${wu()} lifted in total</span></div></div><p style="margin-bottom:14px">${worn(dayOf(S,k))?'Sync your watch to count the calories.':`About ${n0(L.kcal)} calories count toward today until you sync your watch.`}</p>${pr.length?`<h3>New records</h3><ul class="rows">${pr.map(p=>`<li class="row"><b>${p}</b></li>`).join('')}</ul>`:'<p>Logged. Your next session will suggest weights from today.</p>'}${btn('close','Done','btn full','style="margin-top:16px"')}</div>`)},
rest(d){if(d.v==='x')ui.rest=null;else ui.rest.end+=30e3;tick()},
day(d){const w=S.plan.week[d.v];const o=Object.entries(DAYS);stack={d:+d.v};sheet(`${DN[d.v]} plan`,`<div class="bd"><p class="sm">This changes every ${pd(add(weekStart(today()),(+d.v+6)%7)).toLocaleDateString('en-US',{weekday:'long'})}.</p><label for="dg">Gym</label><select id="dg"><option value="">No gym</option>${o.map(([k,[n]])=>`<option value="${k}" ${w.gym?.name===n?'selected':''}>${n}</option>`).join('')}</select><label for="dr">Run distance in ${du()}, or 0 for none</label><input id="dr" type="number" min="0" step="0.5" inputmode="decimal" value="${w.run?trim(m2u(w.run.mi)):0}"><label for="dc">Cardio</label><select id="dc"><option value="1">Yes, fill it from my burn goal</option><option value="" ${(S.p.cardioDays||[]).includes(+d.v)?'':'selected'}>No cardio</option></select>${btn('day2','Save day','btn full','style="margin-top:18px"')}</div>`)},
day2(){const g=$('#dg').value,cy=!!$('#dc').value,m=clamp(u2m(+$('#dr').value||0),0,50),d=stack.d;change('Day updated',()=>{const w=S.plan.week[d];if(!g)w.gym=null;else if(w.gym?.name!==DAYS[g][0])w.gym=buildSession(g,S.p,/B$/.test(g)?1:0);w.run=m?{...(w.run||{n:'Easy run',cue:'Relaxed effort. Walk breaks are fine.'}),mi:m}:null;const p=S.p,W=S.plan.week;p.cardioDays=WK.filter(x=>x===d?cy||m:p.cardioDays.includes(x));if(p.cardioDays.length&&!p.cardio.length)p.cardio=['walk'];p.gymDays=WK.filter(x=>W[x].gym);p.runDays=WK.filter(x=>W[x].run).length;S.plan.t=targets(p);dropMoves(S,[d])});close()},
run(d){const r=S.runs.find(x=>x.id===d.v);sheet(`${r.n}, ${nice(r.k)}`,`<div class="bd" style="padding-top:12px"><div class="stats">${[[fd(r.mi,2),'distance'],[clock(r.sec),'time'],[pace(r.sec/r.mi),'average pace'],[n0(r.kcal),'calories, about']].map(([a,b])=>`<div><b class="num">${a}</b><span>${b}</span></div>`).join('')}</div>${btn('delrun',ic('bin')+'Delete run','btn alt full',`data-v="${r.id}" style="margin-top:16px"`)}</div>`)},
delrun(d){change('Run deleted',()=>{S.runs=S.runs.filter(r=>r.id!==d.v)});close()},
addrun(){sheet('Add a run',`<div class="bd"><p class="sm">Copy the distance and time from your watch or the Fitness app.</p><label for="rd">Date</label><input id="rd" type="date" value="${today()}" max="${today()}"><div class="two"><div><label for="rm">Distance, ${du()}</label><input id="rm" type="number" step="0.1" min="0" inputmode="decimal"></div><div><label for="rt">Minutes</label><input id="rt" type="number" step="0.5" min="0" inputmode="decimal"></div></div><p class="err" id="re" hidden></p>${btn('addrun2','Save run','btn full','style="margin-top:18px"')}</div>`)},
addrun2(){const mi=u2m(+$('#rm').value),m=+$('#rt').value,k=$('#rd').value||today();if(!(mi>0&&mi<150&&m>0)||m/mi<3.5){$('#re').hidden=false;$('#re').textContent='Check the distance and time.';return}change('Run saved',()=>S.runs.push({id:uid(),k,n:'Run',mi,sec:m*60,kcal:Math.round(mi*S.p.wt*.63)}));close()},
ck(d){change(d.v===''?'Kept your numbers':'Numbers corrected from your logs',()=>{S.ck=today();if(d.v!==''){S.p={...rebased(),cor:+d.v};S.plan.t=targets(S.p)}})},
settings(){const{t}=S.plan;sheet('Settings',`<div class="bd"><p class="sm">Daily targets</p><p style="margin-bottom:12px"><b>${n0(t.cal)} calories</b>, ${t.prot} g protein, ${t.carb} g carbs, ${t.fat} g fat, ${NUTS.map(([n,l,u])=>`${nutRef(S.p)[n][0]} ${u} ${n==='vd'?'vitamin D':l.toLowerCase()}`).join(', ')}</p>${t.need<0?`<p style="margin-bottom:12px"><b>${n0(t.ex)} calories of exercise</b>, or ${n0(t.ex+t.nm)} a day on your watch</p>`:''}<div class="lab">Units</div><div class="seg">${[['lb','lb and miles'],['kg','kg and km']].map(([v,l])=>`<button data-a="units" data-v="${v}" aria-pressed="${S.p.units===v}">${l}</button>`).join('')}</div><ul class="rows" style="margin-top:14px">${[...(hasTarget(S.p)?[['goal','Change my goal or date',S.p.goalWt?`${fw(S.p.goalWt)}${S.p.goalDate?' by '+longD(S.p.goalDate):''}`:'Not set']]:[]),['plan','Edit my plan','Calories, macros and daily burn'],['body','Body goal',S.p.look?LOOK[S.p.look][0]:'Not set'],['vitset','My multivitamin',S.vit?NUTS.map(([n,l,u])=>`${l} ${S.vit[n]===null?'unknown':amt(S.vit[n])+' '+u}`).join(', '):'Not set'],['redo','Redo my setup','Keeps your logs and builds a new plan'],['synchelp','Watch sync',S.synced?'Last synced '+fmtAt(S.synced):'Not synced yet'],['look','Pictures','Add your own to the dial and background'],['fkey','Food search','Where foods come from, and your own search key'],['backup','Back up or restore','Save a copy of everything to Files'],['wipe','Start over','Clears everything in this app']].map(([a,b,c])=>`<li><button class="row" data-a="${a}"><span class="g"><b>${b}</b><small>${c}</small></span>${ic('r')}</button></li>`).join('')}</ul><p class="sm" style="margin-top:14px">Version ${VER}. Your logs stay on this phone. Only food searches and barcodes go online.</p></div>`,1)},
units(d){S.p.units=d.v;commit();A.settings()},
wipe(){sheet('Start over?',`<div class="bd"><p style="margin-bottom:16px">This erases your plan, logs and synced days from this phone. Back up first if you might want them again.</p>${btn('backup','Back up first','btn full')}${btn('wipe2','Erase everything','btn alt full','style="margin-top:10px"')}</div>`)},
wipe2(){S=null;try{setPics({})}catch{}try{localStorage.removeItem(KEY);localStorage.removeItem(TESTKEY)}catch{}close();ui.tab='home';render()},
redo(){close();const c=trend(S).slice(-1)[0];Q={i:0,p:{...S.p,adj:0,wt:c?Math.round(c.t*10)/10:S.p.wt},re:1};setup()},
begin(d){Q={i:0,p:{...DEFAULT,gymDays:[1,2,4,5],focus:[],avoid:[],cardio:[],cardioDays:[],runDays:0,big:[],look:'',lookNote:'',past:[],legs:'normal',cx:{},age:'',wt:'',goalWt:'',goalDate:'',mode:'',ex:null,mv:null,cor:0,mac:null,ht:'',sex:'',...(d?.code||{})}};const w=watchAvg(testDays());if(w)Q.p.mv=w.v;setup()},
opt(d){const o=STEPS()[Q.i].f.find(x=>x.k===d.k),v=o.num?+d.v:d.v;if(o.multi){const l=Q.p[d.k];Q.p[d.k]=l.includes(v)?l.filter(x=>x!==v):[...l,v]}else{var pv=Q.p[d.k];Q.p[d.k]=v}if(d.k==='goal'&&pv!==v){Q.p.eat=0;Q.p.mode='';Q.p.ex=null;Q.p.mac=null}if(d.k==='act'){Q.p.mv=null;Q.p.cor=0;if(v===0){Q.p.act=1.35;Q.p.mv=watchAvg(testDays())?.v??null}}if(d.k==='cardio')Q.p.runDays=Q.p.cardio.includes('run')?Q.p.runDays||1:0;setup(1)},
goal(){close();const c=trend(S).slice(-1)[0];Q={i:0,p:{...S.p,adj:0,wt:c?Math.round(c.t*10)/10:S.p.wt},re:1};if(!hasTarget(Q.p)){setup();return}Q.i=Q.min=STEPS().findIndex(x=>x.target);setup()},
back(){readNums();if(Q.i>(Q.min||0))Q.i--;else if(Q.re){Q=null;$('#setup').classList.remove('show');return}else{Q=null;$('#setup').classList.remove('show');welcome();return}setup()},
next(){readNums();const st=STEPS()[Q.i],e=st.ok?.();if(e){Q.err=e;setup(1);return}Q.i++;setup()},
start(d){const p=Q.p;if(!hasTarget(p)){p.goalWt=0;p.goalDate=''}const old=Q.re&&S;let s;{s=fresh(p);p.from=today();s.plan.t=targets(p);if(old){for(const k of ['food','wt','day','log','runs','recent','meals','custom','draft','db','ovr','vit','synced','bk'])if(old[k]!==undefined)s[k]=old[k]}else{const t=testData();if(t.at)takeWatch(s,t.days,t.at)}dropMoves(s);if(!s.wt[today()])s.wt[today()]=Math.round(p.wt*10)/10}S=s;Q=null;ui={...ui,tab:'home'};commit();if(!old)toast(S.synced?'Your plan starts today. Your watch history is in Progress.':'Your plan starts today.')},
};

/* ---------- setup interview ---------- */
const o=(v,b,s)=>({v,b,s});
const bodyFields=minor=>[{k:'look',o:Object.entries(LOOK).map(([k,[a,b]])=>o(k,a,b))},{k:'focus',multi:1,chips:1,l:'Bring up most',o:Object.keys(FOCUS).map(x=>o(x,x[0].toUpperCase()+x.slice(1)))},{k:'legs',chips:1,l:'Leg training',o:Object.entries(LEGS).map(([k,l])=>o(k,l))},...(minor?[]:[{k:'past',multi:1,chips:1,l:'Have you done this before?',o:Object.entries(PAST).map(([k,l])=>o(k,l))}])];
const noteField=v=>`<label class="lab" for="sl" style="margin-top:20px">In your own words, optional</label><textarea id="sl" rows="2" maxlength="300" placeholder="Slim and toned like a swimmer, with bigger arms">${esc(v||'')}</textarea>`;
// Reads a typed description without any AI. Taps can still change the result.
function readLook(t,x){
  t=t.toLowerCase();if(!x.look)x.look=/slim|lean|toned|sleek|athletic|shredded|defined|not.{0,12}bulky/.test(t)?'lean':/big|huge|bulk|mass|size/.test(t.replace(/big(ger)? arms/g,''))?'size':/strong|strength/.test(t)?'strong':x.look||'';
  if(/(no|skip|hate|without)\b.{0,8}\blegs?\b/.test(t)&&x.legs==='normal')x.legs='one';
  for(const[k,q]of[['arms',/arms|biceps|triceps/],['shoulders',/shoulder/],['chest',/chest|pecs/],['back',/\bback\b.{0,8}(wide|big)|wide.{0,8}back|lats/],['legs',/big.{0,5}legs|quads/],['glutes',/glute|butt/],['core',/\babs\b|six pack/]])if(q.test(t)&&!x.focus.includes(k))x.focus=[...x.focus,k];
}
function STEPS(){
  const p=Q.p,minor=p.age&&p.age<18,aw=watchAvg(testDays());
  return[
  {h:'What do you want most?',s:'Everything else in your plan follows from this.',f:[{k:'goal',o:[o('lose','Lose fat','Eat a little less, keep your muscle'),o('muscle','Build muscle','Eat a little more, lift with more volume'),o('strong','Get stronger','Heavier sets on the big lifts'),o('fit','Stay fit and healthy','Hold your weight and build habits')]}]},
  {h:'Tell me about you',s:'I use these to work out your targets.',about:1,ok(){if(!p.sex)return'Pick the option the formula should use.';if(!(p.age>=13&&p.age<=100))return'Enter an age from 13 to 100.';if(!(p.ht>=48&&p.ht<=90))return'Check your height.';if(!(p.wt>=66&&p.wt<=700))return'Check your weight.';if(p.age>=18&&p.goal==='lose'&&bmi(p.wt,p.ht)<18.5)return'You are already under a healthy weight for your height, so I will not plan weight loss. Go back and pick another goal.'}},
  {h:'How active is a normal day?',s:'Leave workouts out. I add those separately.',f:[{k:'act',num:1,o:[...(aw?[o(0,`Use my watch: ${n0(aw.v)} calories a day`,`Your average over ${aw.n} days you wore it. Pick this unless that week was unusual.`)]:[]),o(1.2,'Mostly sitting','Desk, school or driving'),o(1.35,'On my feet some','Walking around, errands'),o(1.5,'On my feet all day','Active job')]}]},
  {h:'Where will you train?',s:'I only pick exercises you can do there.',f:[{k:'gear',o:[o('gym','Full gym','Barbells, machines and cables'),o('d','Dumbbells at home','Dumbbells and a bench'),o('b','No equipment','Bodyweight only')]},{k:'lvl',l:'How long have you been lifting?',seg:1,o:[o('new','New to it'),o('some','6+ months'),o('long','2+ years')]}]},
  {h:'Which days can you lift?',s:'Pick up to 6. I choose the split that fits the number of days.',days:1,f:[{k:'mins',num:1,l:'Time per workout',seg:1,o:[o(30,'30 min'),o(45,'45 min'),o(60,'60 min'),o(75,'75 min')]}],ok(){if(p.gymDays.length>6)return'Keep at least one day free to recover.'}},
  {h:'How will you do cardio?',s:'I split your weekly burn between lifting and these days, and mix easy days in with hard ones.',cardio:1,f:[{k:'cardio',multi:1,chips:1,o:Object.entries(CARDIO).map(([k,[n]])=>o(k,n))},{k:'cardioDays',l:'Which days?',cdays:1,o:[]},...(p.cardio.includes('run')?[{k:'runDays',num:1,l:'How many of those are outdoor runs?',seg:1,o:[1,2,3,4,5].map(n=>o(n,String(n)))},{k:'runBase',num:1,l:'What distance feels comfortable now?',o:[o(1,'Just starting','Around 1 mile, walk breaks are fine'),o(2.5,'A few miles','2 to 3 miles without stopping'),o(5,'I run often','5 miles or more')]}]:[])],ok(){if(p.cardio.length&&!p.cardioDays.length)return'Pick at least one cardio day.';if(p.cardioDays.length&&!p.cardio.length)return'Pick at least one kind of cardio.';if(p.runDays>p.cardioDays.length)return'You picked more runs than cardio days.'}},
  {h:'What body do you want to build?',s:'Your weight goal sets your calories. This sets how you train.',body:1,f:bodyFields(minor)},
  {h:'Anything to work around?',s:'I leave out exercises that are hard on these areas. If something hurts, get it checked first.',f:[{k:'avoid',multi:1,chips:1,o:[o('k','Knees'),o('s','Shoulders'),o('l','Lower back')]}]},
  {h:'How do you eat?',s:'This shapes meal suggestions. You can log anything.',f:[{k:'diet',o:[o('any','I eat everything'),o('veg','Vegetarian'),o('vegan','Vegan')]}]},
  ...(hasTarget(p)?[{h:p.goal==='muscle'?'How much do you want to gain, and by when?':'What is your goal weight, and by when?',s:'Your calories and macros come from these two answers.',target:1,ok(){return goalErr(p)||(!p.goalDate?'Pick a date.':p.goalDate<=today()?'Pick a date after today.':p.goal==='lose'&&!p.mode&&p.ex==null?'Pick one of the two plans to continue.':'')}}]:[]),
  {plan:1}];
}
const hasTarget=p=>!(p.age&&p.age<18)&&(p.goal==='lose'||p.goal==='muscle');
const longD=k=>pd(k).toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'});
function goalErr(p){
  const g=p.goalWt;
  if(!(g>=66&&g<=700))return'Enter a goal weight.';
  if(p.goal==='lose'&&g>=p.wt)return`Your goal should be lower than your weight now, ${unitW(Math.round(p.wt*10)/10)}.`;
  if(p.goal==='muscle'&&g<=p.wt)return`Your goal should be higher than your weight now, ${unitW(Math.round(p.wt*10)/10)}.`;
  if(g<minGoal(p.ht))return`That is under a healthy weight for your height. The lowest I will plan for is ${unitW(Math.ceil(minGoal(p.ht)))}.`;
  return'';
}
const perTable=rows=>`<table class="per"><tr><th></th><th>Per day</th><th>Per week</th></tr>${rows.map(([l,v])=>`<tr><td>${l}</td><td><b>${n0(v)}</b></td><td><b>${n0(v*7)}</b></td></tr>`).join('')}</table>`;
const P=()=>Q?Q.p:stack?.p;
const wp=(p,v,d=1)=>p.units==='kg'?`${trim(Math.abs(v)/LB,d)} kg`:`${trim(Math.abs(v),d)} lb`;
const hm=m=>{m=Math.round(m/5)*5;const h=Math.floor(m/60);return h?`${h} h${m%60?` ${m%60} min`:''}`:`${m} min`};
// Where a plan lands on the goal date, in one sentence.
function lands(p,proj,hit){
  const by=short(p.goalDate),l=p.goal==='lose',off=l?proj-p.goalWt:p.goalWt-proj;
  if(off<=.3)return hit&&hit<=(gap(p.from||today(),p.goalDate)-4)?`Reaches ${wp(p,p.goalWt)} around ${short(add(p.from||today(),hit))}, before your date.`:`Reaches ${wp(p,p.goalWt)} by ${by}.`;
  const d=proj-p.wt;return`Reaches about ${wp(p,proj,0)} by ${by}. That is ${wp(p,d,0)} ${d<0?'lost':'gained'}, ${wp(p,off,0)} short of your goal.`;
}
function planCards(p,t){
  if(p.goal!=='lose')return'';
  const same=t.exNeed-t.exRec<30,pick=p.ex!=null?'':p.mode,M=model(p),over=t.exNeed>t.exMax;
  const card=(m,h,ex,proj,extra)=>`<button class="opt" data-a="mode" data-v="${m}" aria-pressed="${pick===m}" style="align-items:flex-start"><span class="g"><b>${h}</b><span class="num" style="font-size:34px;display:block;margin-top:4px">${n0(ex)}</span><small style="color:var(--ink)">to burn in workouts and cardio a day, ${n0(ex*7)} a week<br>${hm(minsADay(p,t,ex))} a day on average</small><small style="display:block;margin-top:6px;color:var(--ink)">${lands(p,proj,M.hit(t.cal,ex,p.goalWt))}</small>${extra?`<small style="display:block;margin-top:6px">${extra}</small>`:''}</span><span class="tick ${pick===m?'on':''}">${ic('ok')}</span></button>`;
  const lbwk=(t.projNum-p.wt)/t.N*7,fast=-lbwk>Math.min(2,p.wt*.01)+.05;
  const risk=fast?`Risks: this is ${wp(p,lbwk)} a week. Losing that fast can cost muscle and cause gallstones, injury or fainting. See a doctor before starting.`:'';
  const cd=(p.cardioDays||[]).length,why=`Why: it fits ${p.gymDays.length} lifting ${p.gymDays.length===1?'day':'days'}${cd?` and ${cd} cardio ${cd===1?'day':'days'} with sessions of a normal length`:''}.`;
  const mus=x=>keepMuscle(p)?`<span style="display:block;margin-top:6px;color:var(--ink)">Muscle: ${musclePace(p,(x-p.wt)/t.N*7)[1]}</span>`:'',late=M.hit(t.cal,t.exRec,p.goalWt),later=t.projRec>p.goalWt+.3&&late>t.N?` Keep going and you reach ${wp(p,p.goalWt)} around ${short(add(p.from||today(),late))}.`:'';
  return same?`<h2 style="margin:20px 0 8px">Your plan</h2>${card('num','By the numbers',t.exNum,t.projNum,`This also matches what I would recommend. ${risk}${mus(t.projNum)}`)}`
  :`<h2 style="margin:20px 0 8px">Pick your plan</h2>${card('num','By the numbers',t.exNum,t.projNum,(over?`Your date takes ${n0(t.exNeed)} a day. ${n0(t.exMax)} is the most you can set. `:'')+risk+mus(t.projNum))}${card('rec','My recommendation',t.exRec,t.projRec,why+(keepMuscle(p)?' It stays near 1% of your weight a week to protect muscle.':'')+later+mus(t.projRec))}`;
}
// Editable plan, shared by setup and the Edit plan sheet.
const EDF=[['eat','Calories to eat',50],['ex','Burn in workouts and cardio',50],['mv','Everyday movement',50],['p','Protein, g',5],['c','Carbs, g',5],['f','Fat, g',5]];
const edVal=(t,k)=>({eat:t.cal,ex:t.ex,mv:t.nm,p:t.prot,c:t.carb,f:t.fat}[k]);
function burnParts(p,t){
  const rows=[['var(--btn)','Workouts and cardio',t.ex],['var(--carb)','Everyday movement',t.nm]],all=t.nm+t.ex;
  return`<div class="note"><h3>What to burn in a day</h3><span class="num" style="font-size:40px;display:block;margin-top:6px">${n0(all)}</span><span>on your watch, ${n0(all*7)} a week</span><div class="parts" role="img" aria-label="${rows.map(x=>x[1]+' '+n0(x[2])).join(', ')}">${rows.map(([c,,v])=>v>0?`<i style="flex:${v};background:${c}"></i>`:'').join('')}</div><ul class="rows">${rows.map(([c,l,v])=>`<li class="row" style="min-height:40px;padding:6px 0"><i style="width:12px;height:12px;border-radius:4px;background:${c}"></i><span class="g">${l}</span><span class="v">${n0(v)}</span></li>`).join('')}</ul><p class="sm" style="margin-top:6px">This is an average day. Your watch counts both parts.${p.cor?' Corrected from your logs.':' These are estimates until two weeks of logs correct them.'}</p></div>`;
}
const editor=(p,t)=>`<div id="pl">${planCards(p,t)}</div><div id="tbd"></div><h2 style="margin:20px 0 2px">Adjust it</h2><p class="sm">All per day.</p>${EDF.map(([k,l,s])=>`<div class="edr"><label for="ed-${k}" style="margin:0">${l}</label>${btn('ed','−','btn alt',`data-k="${k}" data-v="-${s}" aria-label="Less, ${l}"`)}<input id="ed-${k}" type="number" inputmode="numeric" min="0" value="${edVal(t,k)}">${btn('ed','+','btn alt',`data-k="${k}" data-v="${s}" aria-label="More, ${l}"`)}</div>`).join('')}<div id="tres" aria-live="polite"></div>`;
function setEd(p,k,v){ // returns a message when the value is refused
  const t=targets(p);v=Math.round(v);if(!(v>=0))return'Enter a number.';
  if(k==='eat'){if(!hasTarget(p))return'Calories can be changed with a lose fat or build muscle goal.';const[a,b]=eatRange(p);if(v<a)return`The lowest I will plan is ${n0(a)} calories a day.`;if(v>b)return`The highest I will plan is ${n0(b)} calories a day.`;p.eat=v;return''}
  if(k==='ex'){if(v>t.exMax)return`The most you can set is ${n0(t.exMax)} a day. Anything past that still counts when you log it.`;p.ex=v;return''}
  if(k==='mv'){if(v>2500)return'Everyday movement can be at most 2,500. Count workouts separately.';p.mv=v;return''}
  if(v>800)return'That is too high.';p.mac={p:t.prot,c:t.carb,f:t.fat,[k]:v};return'';
}
function refreshEd(skip,msg){
  const p=P(),t=targets(p),el=$('#tres');if(!el)return;
  EDF.forEach(([k])=>{const i=$('#ed-'+k);if(i&&k!==skip)i.value=edVal(t,k)});
  $('#pl').innerHTML=planCards(p,t);$('#tbd').innerHTML=burnParts(p,t);
  const base=Q?targets({...p,ex:null,mac:null}):stack.t0,moved=t.N&&(Math.abs(base.proj-t.proj)>=.5),diff=t.macCal-t.cal,[lo,hi]=eatRange(p);
  el.innerHTML=`${msg?`<p class="err">${msg}</p>`:''}${t.N?`<div class="note"><h3>${lands(p,t.proj,t.hit)}</h3>${moved?`<p style="margin-top:6px">${Q?`The ${p.mode==='num'?'numbers plan':'recommendation'} reached`:'Before this edit it was'} ${wp(p,base.proj,0)}, ${[t,base].every(x=>p.goal==='lose'?x.proj<=p.goalWt+.5:x.proj>=p.goalWt-.5)?`and this still does, ${wp(p,t.proj-base.proj)} ${t.proj<base.proj?'lower':'higher'} by that day`:`so this is ${wp(p,t.proj-base.proj)} ${(t.proj<base.proj)===(p.goal==='lose')?'closer':'further away'}`}.</p>`:''}<p class="sm" style="margin-top:6px">Per week: eat ${n0(t.cal*7)}, burn ${n0(t.ex*7)}, change ${wp(p,t.rate)}.</p></div>`:''}
  ${Math.abs(diff)>40?`<div class="note"><b>Your macros do not match your calories.</b><p style="margin:4px 0 10px">${t.prot} g protein, ${t.carb} g carbs and ${t.fat} g fat add up to ${n0(t.macCal)} calories. That is ${n0(Math.abs(diff))} ${diff<0?'under':'over'} your ${n0(t.cal)}.</p><div class="chips">${t.cal-t.prot*4-t.fat*9>=0?btn('fit',`Set carbs to ${Math.round((t.cal-t.prot*4-t.fat*9)/4)} g`,'','data-v="c"'):''}${t.macCal>=lo&&t.macCal<=hi&&hasTarget(p)?btn('fit',`Eat ${n0(r10(t.macCal))} calories`,'','data-v="eat"'):''}${btn('fit','Use suggested macros','','data-v="x"')}</div></div>`:''}`;
  const wk=$('#twk');if(wk)wk.innerHTML=t.need<0||t.ex?bigDays(p,t):'';
  const m=$('#tma');if(m)m.innerHTML=mathView(p,t);
  document.querySelectorAll('#tgt .chart,#sheet .chart').forEach(lineChart);
}
function mathView(p,t){
  const l=p.goal==='lose';
  return`<h3 style="margin:20px 0 4px">The math</h3><ul class="rows">${mathRow(l?'To lose':'To gain',wp(p,togo(p)))}${mathRow('Time you have',`${t.N} ${t.N===1?'day':'days'}`)}${mathRow('Pace you need',wp(p,t.need)+' a week')}${mathRow(l?'Calories short, per day':'Extra calories, per day',n0(Math.abs(t.gapD)))}</ul><p class="sm" style="margin-top:8px">A pound is counted as 3,500 calories. You burn a little less as you get lighter, and the plan allows for that.</p>`;
}
const macroCard=(t,p,l='calories to eat a day')=>`<div class="note" style="margin:0"><span class="num" style="font-size:46px;line-height:.9">${n0(t.cal)}</span><span style="display:block;margin:4px 0 14px">${l}</span><div class="stats t3">${[[t.prot+' g','protein'],[t.carb+' g','carbs'],[t.fat+' g','fat'],...NUTS.map(([n,l,u])=>[nutRef(p)[n][0]+' '+u,n==='vd'?l.replace('V','v'):l.toLowerCase()])].map(([a,b])=>`<div><b class="num">${a}</b><span>${b}</span></div>`).join('')}</div></div>`;
const mathRow=(a,b)=>`<li class="row" style="min-height:42px;padding:7px 0"><span class="g">${a}</span><span class="v">${b}</span></li>`;
// Live math under the goal weight and date fields. The date is never moved.
function paintTarget(){
  const el=$('#tgt');if(!el)return;const p=Q.p,w=(v,d=1)=>p.units==='kg'?`${trim(Math.abs(v)/LB,d)} kg`:`${trim(Math.abs(v),d)} lb`;
  if(!p.goalWt||!p.goalDate){el.innerHTML='<p class="sm">Enter both to see the math.</p>';return}
  p.from=today();const er=goalErr(p)||(p.goalDate<=today()?'Pick a date after today.':'');if(er){el.innerHTML=`<div class="note">${er}</div>`;return}
  const t=targets(p);
  el.innerHTML=`${editor(p,t)}${p.goal==='muscle'&&!t.safe&&!t.own?`<p class="sm" style="margin-top:10px">Hitting your date takes ${n0(t.want)} calories a day. Past ${n0(t.cal)}, most of the extra weight would be fat.</p>`:''}<h3 style="margin:20px 0 6px">Where this plan takes you</h3><div class="chart" data-c="path" style="height:190px"></div><div id="twk"></div><div id="tma"></div>`;
  refreshEd();
}
const dayText=(x,wk,p)=>[wk.gym&&`${wk.gym.name}, ${p.mins} min: ${n0(x.lift)}`,wk.run&&`${wk.run.n}, ${p.units==='kg'?trim(wk.run.mi*1.609)+' km':wk.run.mi+' mi'}: ${n0(x.run)}`,...x.cardio.map(c=>`${c.n}, ${c.min} min ${c.eff}: ${n0(c.kcal)}`)].filter(Boolean);
function bigDays(p,t){
  const wk=buildWeek(p),s=schedule(p,t,wk),b=p.big||[];
  return`<h2 style="margin:24px 0 4px">Your week</h2><p class="sm">${t.need<0?`Calories to burn in each session. The week adds up to about ${n0(t.ex*7)}. Tap a day to make it a big burn day.`:'Exercise calories are estimates.'}</p><ul class="rows">${WK.map(d=>{const l=dayText(s.d[d],wk[d],p);return`<li><button class="row" ${t.need<0?`data-a="big" data-v="${d}" aria-pressed="${b.includes(d)}"`:'disabled style="cursor:default"'}><b style="width:38px">${DN[d]}</b><span class="g" style="font-size:15px">${l.length?l.map(esc).join('<br>'):'<span class="sm">Rest</span>'}${b.includes(d)?'<br><b style="color:var(--acc);font-size:14px">Big burn day</b>':''}</span><span class="v">${s.d[d].total?n0(s.d[d].total):''}</span></button></li>`}).join('')}</ul>${s.un?`<p class="err">${n0(s.un)} calories a week do not fit on these days. Add a cardio day to cover them.</p>`:''}`;
}
const unitW=v=>Q.p.units==='kg'?`${trim(v/LB)} kg`:`${v} lb`;
function readNums(){
  if(!Q)return;const p=Q.p,g=i=>document.getElementById(i),k=p.units==='kg',num=i=>g(i).value===''?'':+g(i).value;
  if(g('sa')){p.age=num('sa');p.ht=k?(num('sh')===''?'':num('sh')/2.54):(num('sf')===''?'':num('sf')*12+(+num('si')||0));p.wt=num('sw')===''?'':k?num('sw')*LB:num('sw');if(p.age>=13&&p.age<18)p.goalWt=0}
  if(g('sl')&&$('#setup').contains(g('sl')))p.lookNote=g('sl').value.trim();
  if(g('sg')){p.goalWt=num('sg')===''?'':k?num('sg')*LB:num('sg');p.goalDate=g('sd').value;p.from=today()}
}
function setup(keep){
  if(keep===1)readNums();Q.i=Math.min(Q.i,STEPS().length-1);
  const el=$('#setup'),st=STEPS(),s=st[Q.i],p=Q.p,k=p.units==='kg',y=keep?el.querySelector('.q')?.scrollTop:0,af=document.activeElement?.dataset?JSON.stringify({...document.activeElement.dataset}):'';
  const press=(f,v)=>f.multi?p[f.k].includes(v):f.k==='act'?(p.mv!=null?v===0:p.act===v):p[f.k]===v,V1=(v,d=1)=>v===''||!v?'':trim(v,d);
  const fld=f=>f.cdays?`<div class="lab" style="margin-top:20px">${f.l}</div><div class="dayp" role="group" aria-label="Cardio days">${WK.map(d=>`<button data-a="opt" data-k="cardioDays" data-v="${d}" aria-pressed="${p.cardioDays.includes(d)}">${DN[d]}</button>`).join('')}</div>${btn('everyday',p.cardioDays.length===7?'Clear days':'Every day','lnk')}`:`${f.l?`<div class="lab" style="margin-top:20px">${f.l}</div>`:''}<div class="${f.seg?'seg':f.chips?'chips':''}" role="group">${f.o.map(x=>`<button class="${f.seg||f.chips?'':'opt'}" ${f.seg?'style="padding:0 4px"':''} data-a="opt" data-k="${f.k}" data-v="${x.v}" aria-pressed="${press(f,x.v)}">${f.seg||f.chips?x.b:`<span class="g"><b>${x.b}</b>${x.s?`<small>${x.s}</small>`:''}</span><span class="tick ${press(f,x.v)?'on':''}">${ic('ok')}</span>`}</button>`).join('')}</div>`;
  let h='';
  if(s.plan)h=planView(p);else{
    h=`<h1>${s.h}</h1><p>${s.s}</p>`;
    if(s.about)h+=fld({k:'units',seg:1,o:[o('lb','Pounds, feet'),o('kg','Kilos, cm')]})+fld({k:'sex',l:'Formula to use',seg:1,o:[o('m','Male'),o('f','Female'),o('x','In between')]})+`<label class="lab" for="sa">Age</label><input id="sa" type="number" inputmode="numeric" value="${p.age}">${k?`<label class="lab" for="sh">Height, cm</label><input id="sh" type="number" inputmode="decimal" value="${V1(p.ht*2.54,0)}">`:`<div class="lab">Height</div><div class="two"><input id="sf" type="number" inputmode="numeric" placeholder="feet" aria-label="Height, feet" value="${p.ht?Math.floor(p.ht/12):''}"><input id="si" type="number" inputmode="numeric" placeholder="inches" aria-label="Height, inches" value="${p.ht?Math.round(p.ht%12):''}"></div>`}<label class="lab" for="sw">Weight, ${k?'kg':'lb'}</label><input id="sw" type="number" inputmode="decimal" value="${V1(k?p.wt/LB:p.wt)}">`;
    if(s.target)h+=`<div class="two"><div><label class="lab" for="sg">Goal weight, ${k?'kg':'lb'}</label><input id="sg" type="number" inputmode="decimal" value="${V1(k?p.goalWt/LB:p.goalWt)}"></div><div><label class="lab" for="sd">By when</label><input id="sd" type="date" min="${add(today(),1)}" value="${p.goalDate||''}"></div></div><div id="tgt" aria-live="polite" style="margin-top:12px"></div>`;
    if(s.days)h+=`<div class="dayp" role="group" aria-label="Gym days">${WK.map(d=>`<button data-a="opt" data-k="gymDays" data-v="${d}" aria-pressed="${p.gymDays.includes(d)}">${DN[d]}</button>`).join('')}</div>`;
    h+=(s.f||[]).map(fld).join('')+(s.body?noteField(p.lookNote):'')+(Q.err?`<p class="err" role="alert">${Q.err}</p>`:'');
  }
  Q.err='';el.classList.add('show');
  el.innerHTML=`<div class="steps" role="img" aria-label="Step ${Q.i+1} of ${st.length}">${st.map((_,i)=>`<i class="${i<=Q.i?'y':''}"></i>`).join('')}</div><div class="q">${h}</div><footer>${btn('back','Back','btn alt')}${s.plan?btn('start',Q.re?'Use this plan':'Start with my plan'):btn('next','Next')}</footer>`;
  paintTarget();el.querySelectorAll('.q>.chart').forEach(lineChart);el.querySelector('.q').scrollTop=y||0;if(keep&&af.length>2)[...el.querySelectorAll('[data-a]')].find(b=>JSON.stringify({...b.dataset})===af)?.focus({preventScroll:true});
}
// day buttons use the same action as other options
const opt0=A.opt;A.opt=d=>{if(d.k==='gymDays'||d.k==='cardioDays'){readNums();const v=+d.v,l=Q.p[d.k];Q.p[d.k]=l.includes(v)?l.filter(x=>x!==v):[...l,v];setup(1)}else if(d.k==='units'||d.k==='sex'){readNums();Q.p[d.k]=d.v;setup()}else{readNums();opt0(d)}};
function planView(p){
  const t=targets(p),f=v=>p.units==='kg'?`${trim(v/LB,2)} kg`:`${trim(v)} lb`,minor=p.age<18;
  return`<h1>Your plan</h1><p>${minor?'You are still growing, so your target covers what you burn instead of cutting calories. Strength and habits do the work. A parent or doctor can help if you want to change your weight.':t.rate&&!t.safe?`${lands(p,t.proj,t.hit)} Anything you burn past your goal gets you closer.`:t.rate?`This target should ${t.rate<0?'take off':'add'} about ${f(Math.abs(t.rate))} a week${p.goalDate?`, with the exercise below. ${lands(p,t.proj,t.hit)}`:'.'}`:'This holds your weight.'}</p>
  ${macroCard(t,p)}
  ${t.need<0?`<div class="note">${perTable([['Eat',t.cal],['Burn from exercise',t.ex]])}<p class="sm" style="margin-top:8px">Your watch shows about ${n0(t.nm)} more a day from moving around${t.plan?`. Your planned workouts cover about ${n0(t.plan)} of the exercise`:''}.</p></div>`:''}
  ${p.goalDate&&hasTarget(p)?'<h2 style="margin:24px 0 6px">Weight by your date</h2><div class="chart" data-c="path" style="height:190px"></div>':''}
  ${bigDays(p,t)}
  ${p.look?`<h2 style="margin:24px 0 4px">How you train for it</h2><p class="sm">${LOOK[p.look][0]}. Hard sets a week for each muscle. Presses and rows count half for your arms.</p>${volTable(buildWeek(p))}`:''}
  <div class="note">These are estimates for healthy people. After two weeks the app corrects them from your logged food, exercise and weight. Talk to a doctor first if you have a health condition.</div>
`;
}
function welcome(){
  $('#tabs').style.display='none';$('#setup').classList.remove('show');lastTab=null;
  $('#view').innerHTML=`<div id="welcome"><div class="art"><svg viewBox="0 0 320 320" aria-hidden="true">${bezel}<circle cx="160" cy="160" r="140" fill="#080b08"/><circle cx="160" cy="160" r="132" fill="none" stroke="#7ee02b" stroke-width="13" stroke-dasharray="190 17.300" stroke-dashoffset="-8.700"/><circle cx="160" cy="160" r="121" fill="#11180f"/><path d="${HG}" fill="#8aea38"/><circle cx="160" cy="160" r="30" fill="#0a0e09" stroke="#8b9a83" stroke-width="4"/><circle cx="160" cy="160" r="10" fill="#93f23f"/></svg></div><div class="tx"><h1>Food, gym and runs in one place</h1><p>${testData().at?`Your watch days are here already, ${Object.keys(testData().days).length} of them. Answer`:'Answer'} a few questions and I will build your plan.</p>${btn('begin','Set up my plan','btn wh full')}${btn('bring','I have a setup code or backup','btn dk full')}</div></div>`;
}

/* ---------- moving days ---------- */
const said=k=>{const g=gap(today(),k),n=pd(k).toLocaleDateString('en-US',{weekday:'long'});return g===0?'today':g===1?'tomorrow':g<7?n:`${n}, ${short(k)}`},cap=s=>s[0].toUpperCase()+s.slice(1);

/* ---------- timer, events, boot ---------- */
let tI;
function tick(){
  clearInterval(tI);const el=$('#rest');if(!ui.rest){el.className='';return}
  const f=()=>{const s=Math.ceil((ui.rest?.end-Date.now())/1e3);if(!(s>0)){ui.rest=null;el.className='';clearInterval(tI);toast('Rest is over. Next set.');return}el.querySelector('.num').textContent=clock(s)};
  el.className='show';el.innerHTML=`${ic('gym')}<span>Rest</span><span class="num"></span>${btn('rest','+30 s','','data-v="30"')}${btn('rest','Skip','','data-v="x"')}`;f();if(ui.rest)tI=setInterval(f,500);
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&!b.disabled)A[b.dataset.a]?.(b.dataset,b)});
document.addEventListener('change',e=>{if(e.target.id==='sl'){const x=Q?Q.p:stack?.b;if(x){x.lookNote=e.target.value.trim();readLook(x.lookNote,x);if(Q)setTimeout(()=>Q&&setup(1),150);else setTimeout(paintBody,150)}return}if(/^ed-/.test(e.target.id)&&P()){const m=$('#tres .err')?.textContent;refreshEd(null,m);return}const d=e.target.dataset;if(!d.set)return;const k=ui.gday||today(),w=dayW(S,k).gym,x=w.ex.find(y=>y.id===d.e),L=S.log[k]??={name:w.name,ex:{}},ss=L.ex[d.e]??=startSets(S,x,k),v=clamp(+e.target.value||0,0,2000);if(d.set==='w'){const o=ss[d.i].w;for(let i=+d.i;i<ss.length;i++)if(i===+d.i||!ss[i].d&&ss[i].w===o)ss[i].w=u2w(v)}else ss[d.i].r=Math.round(v);save();document.querySelectorAll(`[data-set=w][data-e="${d.e}"]`).forEach(n=>{const q=ss[n.dataset.i].w;n.value=q?trim(w2u(q)):''})});
document.addEventListener('input',e=>{if(Q&&/^s[gd]$/.test(e.target.id)){readNums();paintTarget()}const m=/^ed-(\w+)$/.exec(e.target.id);if(m&&P())refreshEd(m[1],e.target.value===''?'':setEd(P(),m[1],+e.target.value))});
document.addEventListener('keydown',e=>{
  if(!$('#sheet').classList.contains('show'))return;
  if(e.key==='Escape')A.close();
  if(e.key==='Tab'){const f=[...$('#sheet').querySelectorAll('button,input,select,textarea,summary')].filter(x=>!x.disabled);const a=f[0],z=f[f.length-1];if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}}
});
let rw;new ResizeObserver(()=>{const w=$('#app').clientWidth;if(w!==rw){rw=w;document.querySelectorAll('.chart').forEach(lineChart)}}).observe($('#app'));
