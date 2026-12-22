/* Food search, barcodes and the food sheets. Basic foods are USDA's lists, built into basic.json. Brands and barcodes come from Open Food Facts, then USDA. */
const FKEY='fit-fdc-key',fdcKey=()=>{try{return localStorage.getItem(FKEY)||'DEMO_KEY'}catch{return'DEMO_KEY'}};
const NV=['cal','p','c','f','fe','zn','vd'];
// Database foods keep their amounts per 100 g in `per` and their serving sizes in `ms`, as [label, grams].
function sized(f,i){
  if(!f.per)return f;const[s,g]=f.ms[i]||f.ms[0],o={...f,mi:f.ms[i]?i:0,s,g1:s==='1 g'};
  NV.forEach(n=>{const v=f.per[n];o[n]=v==null?(n==='fe'||n==='zn'||n==='vd'?null:0):v*g/100});return o;
}
const tidy=s=>{s=String(s||'').replace(/\s+/g,' ').trim();return s===s.toUpperCase()?s.toLowerCase().replace(/(^|[\s(,-])\S/g,c=>c.toUpperCase()):s};
const num=v=>v===null||v===undefined||v===''||!isFinite(+v)?null:Math.max(0,+v);
function fdcFood(x){
  const v={};for(const n of x.foodNutrients||[])v[n.nutrientId]=num(n.value);
  const per={cal:v[1008]??v[2047]??v[2048]??null,p:v[1003]??null,c:v[1005]??null,f:v[1004]??null,fe:v[1089]??null,zn:v[1095]??null,vd:v[1114]??(v[1110]!=null?v[1110]/40:null)};
  if(per.cal===null){if(per.p===null&&per.c===null&&per.f===null)return null;per.cal=(per.p||0)*4+(per.c||0)*4+(per.f||0)*9}
  const ms=[],u=String(x.servingSizeUnit||'').toLowerCase(),g=num(x.servingSize);
  if(g&&/^(g|grm|ml|mlt|mc)$/.test(u)){const h=tidy(x.householdServingFullText);ms.push([`${h?h+' ':''}(${trim(g)} ${u[0]==='g'?'g':'ml'})`.replace(/^\((.*)\)$/,'$1'),g])}
  for(const m of x.foodMeasures||[]){const w=num(m.gramWeight),l=m.disseminationText;if(w&&l&&!/not specified/i.test(l)&&ms.length<8)ms.push([`${l} (${trim(w)} g)`,w])}
  ms.push(['100 g',100],['1 g',1]);
  const b=tidy(x.brandName||x.brandOwner);
  return sized({id:'u'+x.fdcId,n:(tidy(x.description)+(b?`, ${b}`:'')).slice(0,90),per,ms,src:'USDA',code:x.gtinUpc||undefined,part:[per.p,per.c,per.f].includes(null)},0);
}
function offFood(x,code){
  const n=x?.nutriments;if(!n)return null;const a=k=>num(n[k+'_100g']),kj=a('energy'),mul=(v,m)=>v===null?null:v*m;
  const per={cal:a('energy-kcal')??mul(kj,1/4.184),p:a('proteins'),c:a('carbohydrates'),f:a('fat'),fe:mul(a('iron'),1e3),zn:mul(a('zinc'),1e3),vd:mul(a('vitamin-d'),1e6)};
  if(per.cal===null)return null;const g=num(x.serving_quantity),ms=[];
  if(g)ms.push([String(x.serving_size||`${trim(g)} g`).slice(0,50),g]);ms.push(['100 g',100],['1 g',1]);
  const b=String(x.brands||'').split(',')[0].trim(),nm=x.product_name?.replace(/\s+/g,' ').trim();
  return sized({id:'o'+code,n:((nm||'Unnamed product')+(b&&!nm?.toLowerCase().includes(b.toLowerCase())?`, ${b}`:'')).slice(0,90),per,ms,src:'Open Food Facts',code,part:[per.p,per.c,per.f].includes(null)},0);
}
async function getJ(url,ok404){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),12000);
  try{const r=await fetch(url,{signal:c.signal});if(r.status===404&&ok404)return null;if(!r.ok)throw Object.assign(Error('http'),{status:r.status});return await r.json()}finally{clearTimeout(t)}
}
const why=e=>!navigator.onLine?'You are offline. Basic foods and your saved foods still work.':e.status===429?'You have reached the free limit for now. Try again in a few minutes, or add your own free key in Settings, under Food search.':e.status===403?'Your search key was not accepted. Check it in Settings, under Food search.':'The food database did not answer. Try again in a minute, or scan the barcode instead.';
const fdc=(q,n)=>getJ(`https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(fdcKey())}&query=${encodeURIComponent(q)}&pageSize=${n}&dataType=Branded`).then(r=>(r.foods||[]).map(fdcFood).filter(Boolean));
const off=q=>getJ(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&action=process&json=1&page_size=30&sort_by=unique_scans_n&tagtype_0=countries&tag_contains_0=contains&tag_0=united-states&fields=code,product_name,brands,serving_size,serving_quantity,nutriments`).then(r=>(r.products||[]).map(x=>offFood(x,x.code)).filter(Boolean));

// Basic foods: each row is [USDA id, name, [cal, p, c, f, iron, zinc, vitamin D] per 100 g, [[serving, grams]]], everyday foods first.
let basics=null,basicP=null;
const loadBasics=()=>basicP||=getJ('basic.json?1').then(r=>basics=r.map(x=>({x,w:words(x[1])}))).catch(e=>{basicP=null;throw e});
const words=t=>t.toLowerCase().replace(/[^a-z0-9%]+/g,' ').trim().split(' ').map(w=>w.length>4&&w.endsWith('ies')?w.slice(0,-3)+'y':w.length>4&&/(oes|ches|shes|sses)$/.test(w)?w.slice(0,-2):w.length>3&&/[^s]s$/.test(w)?w.slice(0,-1):w);
function basicFood([id,n,v,ms]){
  return sized({id:'u'+id,n,per:Object.fromEntries(NV.map((k,i)=>[k,v[i]])),ms:[...ms.map(([l,g])=>[`${l} (${trim(g)} g)`,g]),['100 g',100],['1 g',1]],src:'USDA'},0);
}
// Every word must match the start of a word in the name. Plain versions of the food itself come before dishes made with it.
const PLAIN=new Set(words('raw whole any kind not specified cooked boiled poached baked grilled roasted plain white regular fresh without sauce to as cooking method fat skin eaten'));
const DISH=new Set(words('salad sandwich soup cake burrito split pudding milk dressing sauce roll chip pie bar juice pancake croquette patty wrap candied dried paper cracker bread flour oil glutinous ingredient teriyaki tartare malted creamed benedict powder substitute'));
function findBasics(q,max=20){
  const Q=words(q).filter(Boolean);if(!basics||!Q.length||q.length<2)return[];const r=[];
  basics.forEach(({x,w},i)=>{
    let s=0;const hit=new Set();
    for(const a of Q){let k=w.indexOf(a),e=k>=0;if(!e)k=w.findIndex(y=>y.startsWith(a));if(k<0)return;hit.add(k);s+=Math.min(k,8)+(e?0:6)}
    w.forEach((y,k)=>{if(!hit.has(k))s+=DISH.has(y)?7:PLAIN.has(y)?.3:2});
    if(w[0]!==Q[0])s+=Q.includes(w[0])?1:3;
    if(!hit.has(0)&&!x[1].slice(0,x[1].toLowerCase().indexOf(Q[0])).includes(','))s+=4;
    if(i>5370)s+=3; // the older, more technical list
    r.push([s,i,x]);
  });
  return r.sort((a,b)=>a[0]-b[0]||a[1]-b[1]).slice(0,max).map(z=>basicFood(z[2]));
}
const found={}; // searches already done, so repeating one is free
async function findBrands(q){
  if(found[q])return found[q];
  // USDA's shared key allows very few searches, so it only goes first when you have your own.
  const from=[off,q=>fdc(q,25)];if(fdcKey()!=='DEMO_KEY')from.reverse();let err,got;
  for(const f of from){try{const r=await f(q);got??=r;if(r.length){got=r;break}}catch(e){err??=e}}
  if(!got?.length&&err)throw err;
  const seen=new Set();return found[q]=got.filter(f=>{const k=f.n.toLowerCase()+Math.round(f.per.cal);return!seen.has(k)&&seen.add(k)});
}
const bare=c=>String(c||'').replace(/\D/g,'').replace(/^0+/,'');
// Returns a food, or null when neither database has it.
async function findCode(code){
  const own=[...(S.custom||[]),...(S.db||[])].find(f=>f.code&&bare(f.code)===bare(code));if(own)return own;let err;
  try{const r=await getJ(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,brands,serving_size,serving_quantity,nutriments`,1),f=r?.product&&offFood(r.product,code);if(f)return f}catch(e){err=e}
  try{const f=(await fdc(code,5)).find(f=>bare(f.code)===bare(code));if(f)return{...f,code}}catch(e){err=e}
  if(err)throw err;return null;
}
function keepFood(f){
  S.recent=[f.id,...S.recent.filter(x=>x!==f.id)].slice(0,12);
  if(f.per)S.db=[sized(f,f.g1?0:f.mi),...(S.db||[]).filter(x=>x.id!==f.id)].slice(0,200);
}

/* ---------- sheets ---------- */
let hits={};
function foodSheet(m){
  stack={m:+m};
  sheet('Add to '+MEALS[m].toLowerCase(),`<div class="bd"><form id="ff" style="display:flex;gap:8px"><input id="fq" type="search" enterkeyhint="search" placeholder="Search foods" aria-label="Search foods" autocomplete="off">${btn('scan',ic('scan'),'btn alt','type="button" aria-label="Scan barcode" style="padding:10px 14px"')}</form><div id="fr"></div></div>`,1);
  foodList('');loadBasics().then(()=>{const q=$('#fq')?.value;if(q&&!$('#fd .rows'))foodList(q)}).catch(()=>{});$('#fq').oninput=e=>foodList(e.target.value);$('#ff').onsubmit=e=>{e.preventDefault();$('#fq').blur();searchDb()};
}
const frow=f=>`<li><button class="row" data-a="pick" data-v="${esc(f.id)}"><span class="g"><b>${esc(f.n)}</b><small>${esc(f.s)}, ${n0(f.p)} g protein</small></span><span class="v">${n0(f.cal)}</span>${ic('plus')}</button></li>`;
const allFoods=()=>[...(S.custom||[]),...(S.db||[]),...FOODS];
const rowsOf=l=>`<ul class="rows">${l.map(frow).join('')}</ul>`;
function foodList(q){
  q=q.trim().toLowerCase();const el=$('#fr'),mine=S.meals||[];hits={};
  if(q){const r=allFoods().filter(f=>q.split(/\s+/).every(w=>f.n.toLowerCase().includes(w)));const have=new Set(r.map(f=>f.id)),b=findBasics(q).filter(f=>!have.has(f.id));hits=Object.fromEntries(b.map(f=>[f.id,f]));
    el.innerHTML=`${r.length?rowsOf(r):''}<div id="fd">${btn('finddb',ic('search')+'Search brands','btn full','style="margin-top:12px"')}</div>${b.length?`<h3 style="margin:18px 0 4px">Basic foods</h3>${rowsOf(b)}<p class="sm" style="margin:10px 0">From USDA FoodData Central.</p>`:''}${btn('custom',ic('plus')+'Create a food','lnk')}`;return}
  const rec=S.recent.map(id=>allFoods().find(f=>f.id===id)).filter(Boolean);
  el.innerHTML=`${rec.length?`<h3 style="margin:18px 0 4px">Recent</h3>${rowsOf(rec.slice(0,8))}`:''}<h3 style="margin:18px 0 4px">Saved meals</h3><ul class="rows">${mine.map((s,i)=>{const z=sum(s.i);return`<li><button class="row" data-a="addmine" data-v="${i}"><span class="g"><b>${esc(s.n)}</b><small>Saved by you, ${n0(z.p)} g protein</small></span><span class="v">${n0(z.cal)}</span>${ic('plus')}</button></li>`}).join('')}${savedFor(S.p).filter(s=>s.m===stack.m||stack.m===2&&s.m===1||stack.m===1&&s.m===2).map(s=>{const z=sum(s.i.map(([id,x])=>mk(FOODS.find(f=>f.id===id),x,0)));return`<li><button class="row" data-a="addsaved" data-v="${SAVED.indexOf(s)}"><span class="g"><b>${s.n}</b><small>${s.i.length} items, ${n0(z.p)} g protein</small></span><span class="v">${n0(z.cal)}</span>${ic('plus')}</button></li>`}).join('')}</ul>${rec.length?'':`<h3 style="margin:18px 0 4px">Common foods</h3>${rowsOf(FOODS.filter(f=>fits(f.id,S.p)).slice(0,8))}`}${btn('custom',ic('plus')+'Create a food','lnk')}`;
}
async function searchDb(){
  const q=$('#fq')?.value.trim().toLowerCase(),el=$('#fd');if(!q||!el)return;
  el.innerHTML='<p class="sm" style="margin:16px 0" role="status">Searching...</p>';let h;
  try{const r=await findBrands(q);Object.assign(hits,Object.fromEntries(r.map(f=>[f.id,f])));
    h=r.length?`<h3 style="margin:18px 0 4px">Brands</h3>${rowsOf(r)}<p class="sm" style="margin:10px 0">From ${r[0].src==='USDA'?'USDA FoodData Central':'Open Food Facts'}. Check amounts against the label.</p>`:'<p style="margin:16px 0">No brands found. Try fewer words, scan the barcode, or create the food from its label.</p>';
  }catch(e){h=`<p class="err" style="margin:16px 0">${why(e)}</p>${btn('finddb','Try again','btn alt full')}`}
  if(el.isConnected)el.innerHTML=h;
}
function amount(f,o){ // o: existing log item, or null
  stack={...stack,f,o,q:o?o.q:f.g1?100:1,m:o?o.m:stack?.m??mealNow()};
  const paint=()=>{const{q,f}=stack;$('#am').innerHTML=`<div class="stats" style="margin:16px 0"><div><b class="num" style="font-size:46px">${n0(f.cal*q)}</b><span>calories</span></div><div style="font-size:15px;align-self:center">${n0(f.p*q)} g protein<br>${n0(f.c*q)} g carbs<br>${n0(f.f*q)} g fat</div></div>`;$('#aml').textContent=f.g1?'Grams':'Servings'};
  sheet(f.n,`<div class="bd"><p class="sm">${f.src?`From ${esc(f.src)}. Check it against the label.${f.part?' Some of protein, carbs or fat was not listed and counts as 0.':''}`:`One serving is ${esc(f.s)}. Values are approximate.`}</p><div id="am"></div>${f.ms&&!o?`<label for="ams">Serving size</label><select id="ams">${f.ms.map(([l],i)=>`<option value="${i}" ${i===f.mi?'selected':''}>${esc(l==='1 g'?'Grams':l)}</option>`).join('')}</select>`:''}<label for="amq" id="aml">Servings</label><div style="display:flex;gap:8px">${btn('q','−','btn alt','data-v="-1" aria-label="Less"')}<input id="amq" type="number" step="any" min="0" inputmode="decimal" value="${trim(stack.q,2)}" style="text-align:center">${btn('q','+','btn alt','data-v="1" aria-label="More"')}</div><div class="lab">Meal</div><div class="seg">${MEALS.map((m,i)=>`<button data-a="meal" data-v="${i}" aria-pressed="${i===stack.m}" style="padding:0 4px">${m}</button>`).join('')}</div><div style="margin-top:20px;display:grid;gap:10px">${btn('put',o?'Save':'Add','btn full')}${o?btn('del',ic('bin')+'Remove','btn alt full'):''}</div></div>`);
  stack.paint=paint;paint();$('#amq').oninput=e=>{const v=+e.target.value;if(v>0){stack.q=Math.min(v,5000);paint()}};
  if($('#ams'))$('#ams').onchange=e=>{const a=stack.f;stack.f=sized(a,+e.target.value);if(a.g1!==stack.f.g1){stack.q=stack.f.g1?100:1;$('#amq').value=stack.q}paint()};
}
function customSheet(m,code,name){
  sheet('Create a food',`<div class="bd">${code?`<p class="sm">Barcode ${esc(code)} is not in the databases. Copy the label once, and scanning it will find it next time.</p>`:''}<label for="cn">Name</label><input id="cn" maxlength="60" value="${esc(name||'')}"><label for="cs">Serving size</label><input id="cs" maxlength="30" placeholder="1 bowl"><div class="two">${[['cc','Calories'],['cp','Protein, g'],['cb','Carbs, g'],['cf','Fat, g']].map(([i,l])=>`<div><label for="${i}">${l}</label><input id="${i}" type="number" inputmode="decimal" min="0"></div>`).join('')}</div><details style="margin-top:8px"><summary>Iron, zinc and vitamin D, optional</summary><p class="sm">From the label. Leave empty if it is not listed.</p>${NUTS.map(([n,l,u])=>`<label for="c${n}">${l}, ${u}</label><input id="c${n}" type="number" inputmode="decimal" min="0" step="0.1">`).join('')}</details><p class="err" id="ce" hidden></p>${btn('custom2','Save and add','btn full','style="margin-top:18px"')}</div>`,1);stack={m,code};
}

/* ---------- barcodes ---------- */
let cam=null,camT=0,zx=null;
function stopCam(){camT++;cam?.getTracks().forEach(t=>t.stop());cam=null}
// The reader is a 1 MB file, so it only loads the first time you scan.
const reader=()=>zx||=new Promise((ok,no)=>{const s=document.createElement('script');s.src='zxing/reader.js';s.onload=()=>{ZXingWASM.prepareZXingModule({overrides:{locateFile:(f,p)=>f.endsWith('.wasm')?new URL('zxing/zxing_reader.wasm',document.baseURI).href:p+f}});ok(ZXingWASM)};s.onerror=()=>{zx=null;s.remove();no(Error('reader'))};document.head.append(s)});
const readCode=async(z,src)=>(await z.readBarcodes(src,{formats:['EAN13','EAN8','UPCA','UPCE'],tryHarder:true,tryRotate:true,tryDownscale:true,maxNumberOfSymbols:1}))[0]?.text;
async function scan(m){
  sheet('Scan a barcode',`<div class="bd"><div class="scan"><video id="sv" playsinline muted autoplay></video></div><p id="ss" role="status" style="margin-bottom:6px">Starting the camera...</p><label class="btn alt full" for="sp" style="margin:10px 0 0;display:flex">Take a photo instead</label><input id="sp" type="file" accept="image/*" capture="environment" style="position:absolute;opacity:0;width:1px;height:1px;min-height:0;padding:0"><form id="sf"><label for="sn">Or type the number under the bars</label><div style="display:flex;gap:8px"><input id="sn" inputmode="numeric" maxlength="14" autocomplete="off"><button class="btn">Find</button></div></form></div>`);
  stack={m};const me=camT,say=t=>{if(me===camT&&$('#ss'))$('#ss').textContent=t};
  $('#sf').onsubmit=e=>{e.preventDefault();const c=$('#sn').value.replace(/\D/g,'');if(c.length<6)say('Type all the digits under the bars.');else gotCode(c,m)};
  $('#sp').onchange=async e=>{const f=e.target.files[0];if(!f)return;say('Reading the photo...');try{const c=await readCode(await reader(),f);c?gotCode(c,m):say('No barcode found in that photo. Fill the frame with the bars and try again.')}catch{say('That photo could not be read. Type the number instead.')}e.target.value=''};
  let s;try{const z=reader();z.catch(()=>{});s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'environment',width:{ideal:1920},height:{ideal:1080}}});if(me!==camT){s.getTracks().forEach(t=>t.stop());return}
    cam=s;const v=$('#sv');v.srcObject=s;await v.play();const Z=await z;say('Point the camera at the bars, about a hand away.');
    const cv=document.createElement('canvas'),cx=cv.getContext('2d',{willReadFrequently:true});let last='',t0=Date.now();
    while(me===camT){
      if(v.videoWidth){const k=Math.min(1,1280/Math.max(v.videoWidth,v.videoHeight));cv.width=v.videoWidth*k;cv.height=v.videoHeight*k;cx.drawImage(v,0,0,cv.width,cv.height);
        const c=await readCode(Z,cx.getImageData(0,0,cv.width,cv.height));if(me!==camT)return;if(c&&c===last){gotCode(c,m);return}if(c)last=c}
      if(t0&&Date.now()-t0>12000){t0=0;say('Still looking. Try more light, or type the number below.')}
      await new Promise(r=>setTimeout(r,120));
    }
  }catch(e){if(me!==camT)return;cam?.getTracks().forEach(t=>t.stop());cam=null;$('.scan').hidden=true;$('.scan').style.display='none';say(e?.name==='NotAllowedError'?'The camera is not allowed for this app. Take a photo, type the number, or allow the camera when iPhone asks.':'The camera did not start. Take a photo or type the number.')}
}
async function gotCode(c,m){
  sheet('Looking it up',`<div class="bd"><p role="status">Finding ${esc(c)}...</p></div>`);const me=camT;stack={m};let f,e;try{f=await findCode(c)}catch(x){e=x}if(me!==camT||!$('#sheet').classList.contains('show'))return;
  if(f){stack={m};amount(f)}else if(e)sheet('Could not look it up',`<div class="bd"><p style="margin-bottom:16px">${why(e)}</p>${btn('again','Try again','btn full',`data-c="${esc(c)}" data-m="${m}"`)}${btn('custom','Create it from the label','btn alt full',`data-c="${esc(c)}" style="margin-top:10px"`)}</div>`),stack={m};else customSheet(m,c);
}
Object.assign(A,{
  finddb:searchDb,
  pick(d){const f=hits[d.v]||allFoods().find(f=>f.id===d.v);if(f)amount(f)},
  scan(){scan(stack?.m??mealNow())},again(d){gotCode(d.c,+d.m)},
  custom(d){customSheet(stack?.m??mealNow(),d.c,$('#fq')?.value)},
  custom2(){const v=i=>Math.max(0,+$('#'+i).value||0),n=$('#cn').value.trim();if(!n||!v('cc')){$('#ce').hidden=false;$('#ce').textContent='Add a name and calories.';return}const f={id:'c'+uid(),n,s:$('#cs').value.trim()||'1 serving',cal:v('cc'),p:v('cp'),c:v('cb'),f:v('cf'),code:stack?.code,...Object.fromEntries(NUTS.map(([n])=>[n,$('#c'+n).value===''?null:v('c'+n)]))};(S.custom??=[]).unshift(f);save();amount(f)},
  fkey(){const k=fdcKey();sheet('Food search',`<div class="bd"><p>More than 12,000 basic foods from USDA are built into the app, so searching them has no limit and works offline.</p><p style="margin-top:10px">Brands and barcodes are looked up online in Open Food Facts, then USDA. Both are free. They get the words you search or the barcode number, and your internet address like any website. Your logs are never sent.</p><p style="margin-top:10px">You can add your own free USDA key to search USDA’s brand list first. It allows about 1,000 lookups an hour.</p><a class="btn alt full" style="margin-top:14px" href="https://fdc.nal.usda.gov/api-key-signup.html" target="_blank" rel="noopener">Get a free key from USDA</a><label for="fk">My key</label><input id="fk" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="60" value="${k==='DEMO_KEY'?'':esc(k)}" placeholder="Optional">${btn('fkey2','Save','btn full','style="margin-top:14px"')}<p class="sm" style="margin-top:14px">Open Food Facts data is under the Open Database License.</p></div>`)},
  fkey2(){const k=$('#fk').value.trim();try{k?localStorage.setItem(FKEY,k):localStorage.removeItem(FKEY)}catch{}close();toast('Food search saved')}
});
