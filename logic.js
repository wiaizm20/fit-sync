// Plan maths. No DOM in this file.
const DN=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],WK=[1,2,3,4,5,6,0];
const dk=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const pd=k=>{const[a,b,c]=k.split('-').map(Number);return new Date(a,b-1,c)};
const add=(k,n)=>{const d=pd(k);d.setDate(d.getDate()+n);return dk(d)};
const today=()=>dk(new Date());
const dow=k=>pd(k).getDay();
const gap=(a,b)=>Math.round((pd(b)-pd(a))/864e5);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const uid=()=>Math.random().toString(36).slice(2,9);
const weekStart=k=>add(k,-((dow(k)+6)%7));
const LB=2.20462;

// Resting calories: Mifflin-St Jeor for adults, Schofield for ages 10 to 17.
function bmr(p){
  const kg=p.wt/LB,cm=p.ht*2.54;
  if(p.age<18){const m=17.686*kg+658.2,f=13.384*kg+692.6;return p.sex==='m'?m:p.sex==='f'?f:(m+f)/2}
  return 10*kg+6.25*cm-5*p.age+(p.sex==='m'?5:p.sex==='f'?-161:-78);
}
const bmi=(wt,ht)=>wt/(ht*ht)*703;
// People after a muscular look, or who ended up skinny last time, get a recommendation of at most 1% of body weight a week.
// Trained athletes losing 0.7% a week gained muscle and at 1.4% only held it (Garthe 2011).
const keepMuscle=p=>!!p.look&&p.look!=='bal'||(p.past||[]).includes('skinny');
const musclePace=(p,lbwk)=>{const x=Math.abs(lbwk)/p.wt*100;return x<=.75?[0,'Best pace for muscle. You can keep what you have and likely add some.']:x<=1.05?[1,'Good for keeping muscle, with a chance to add a little.']:x<=1.6?[2,'Holds your muscle at best. Do not expect your arms to grow much.']:[3,`High risk of losing muscle${(p.past||[]).includes('skinny')?', which is how you end up skinny again instead of toned':''}.`]};
const minGoal=ht=>18.5*ht*ht/703;

// Cardio: exercise calories per pound of body weight per minute at a moderate effort, on top of resting burn. Rough averages.
const CARDIO={run:['Outdoor run',.063],incline:['Incline walk',.042],walk:['Brisk walk',.025],bike:['Bike',.045],stairs:['Stair climber',.057],row:['Rowing',.045],ellip:['Elliptical',.034],swim:['Swimming',.042],sport:['Sport or class',.042]};
const EFF={easy:.8,moderate:1,hard:1.15};
const r10=v=>Math.round(v/10)*10;
const togo=p=>p.goalWt?p.goalWt-p.wt:0;
const needRate=p=>togo(p)/Math.max(1,gap(p.from||today(),p.goalDate))*7; // lb a week the deadline requires
const comfy=p=>add(today(),Math.ceil(Math.abs(togo(p))/(p.wt*(togo(p)<0?.005:.002))*7));
// Daily burn split into a normal day (rest plus everyday movement) and planned workouts, with the safety limits.
function energy(p){
  const rest=bmr(p),train=(p.gymDays.length*Math.min(p.mins,75)*5.2+p.runDays*p.runBase*p.wt*.63+Math.max(0,(p.cardioDays||[]).length-p.runDays)*30*.04*p.wt)/7,normal=dayBurn(p),burn=normal+train;
  const floor=Math.min(burn,Math.max(rest,p.sex==='m'?1500:1200)),maxLoss=Math.min(p.wt*.01,2)*500; // at most 1% of body weight or 2 lb a week
  const lo=Math.min(burn,Math.max(floor,burn*.75,burn-maxLoss)),hi=Math.min(burn*1.15,burn+p.wt*.005*500);
  // Limits for the recommendation only.
  const exCap=Math.min(1000,p.wt*5),paceCap=(keepMuscle(p)?Math.min(p.wt*.01,3):bmi(p.wt,p.ht)>=25?p.wt*.02:Math.min(p.wt*.01,2))*500;
  return{rest,train,normal,burn,floor,exCap,paceCap,lo:Math.ceil(lo/10)*10,hi:Math.floor(hi/10)*10};
}
// Cardio stays easy on days with heavy leg work, and on the day after when that is the only leg work of the week.
const isLeg=g=>!!g&&(/Leg|Lower/.test(g.name)||/^Full upper/.test(g.name)&&g.ex.some(e=>exById(e.id).pat==='squat'));
// Splits the weekly exercise goal over the week: lifting first, then runs, then cardio minutes to fill the rest.
function schedule(p,t,week){
  const lift={},run={},wt={},eff={},out={},big=p.big||[],legs=d=>isLeg(week[d].gym)||p.legs==='one'&&isLeg(week[(d+6)%7].gym);
  const cap=Math.max(2500,t.ex*1.3);let pool=t.ex*7,cd=WK.filter(d=>(p.cardioDays||[]).includes(d)||week[d].run);
  WK.forEach(d=>{lift[d]=week[d].gym?Math.min(p.mins,75)*5.2:0;pool-=lift[d];run[d]=week[d].run?week[d].run.mi*p.wt*.63:0});
  if(!cd.length&&pool>200)cd=[...WK]; // no cardio picked, but the goal needs it
  const cyc=big.length?['easy','moderate']:['moderate','easy','hard','easy'];let n=0;
  cd.forEach(d=>{eff[d]=big.includes(d)?'hard':legs(d)?'easy':cyc[n++%cyc.length];if(eff[d]==='hard'&&!big.includes(d)&&p.legs==='one'&&isLeg(week[(d+1)%7].gym))eff[d]='moderate';wt[d]=big.includes(d)?4:{easy:.75,moderate:1,hard:1.25}[eff[d]]});
  // Runs set a minimum for their day and one day is capped at 2,500, or 1.3 times the daily goal if that is more; the others share what is left.
  const B={};let free=[...cd];pool=Math.max(0,pool);
  if(!big.length&&cd.length===7&&WK.every(d=>t.ex-lift[d]>=run[d])){WK.forEach(d=>B[d]=t.ex-lift[d]);pool=0;free=[]} // cardio every day: the same goal every day
  for(let i=0;i<20&&free.length;i++){
    const k=Math.max(0,pool)/free.reduce((a,d)=>a+wt[d],0),f=free.find(d=>run[d]>k*wt[d]+1),c=f===undefined?free.find(d=>k*wt[d]>cap-lift[d]+1):undefined;
    if(f!==undefined){B[f]=run[f];pool-=run[f];free=free.filter(d=>d!==f)}else if(c!==undefined){B[c]=cap-lift[c];pool-=B[c];free=free.filter(d=>d!==c)}
    else{free.forEach(d=>B[d]=k*wt[d]);pool=0;free=[]}
  }
  const kinds=(p.cardio||[]).filter(k=>k!=='run'&&CARDIO[k]);if(!kinds.length)kinds.push('walk');let ki=0;
  for(const d of WK){
    const a=[];let left=(B[d]||0)-run[d];
    if(left>=40){const two=left/(CARDIO[kinds[ki%kinds.length]][1]*p.wt)>75&&kinds.length>1,e=run[d]?'easy':eff[d];
      for(let i=0;i<(two?2:1);i++){const k=kinds[ki++%kinds.length],c=left/(two?2:1);a.push({k,n:CARDIO[k][0],eff:e,kcal:r10(c),min:Math.max(5,Math.round(c/(CARDIO[k][1]*p.wt*EFF[e])/5)*5)})}}
    out[d]={lift:r10(lift[d]),run:r10(run[d]),cardio:a,total:r10(lift[d]+Math.max(B[d]||0,run[d]))};
  }
  return{d:out,cd,un:pool>70?r10(pool):0};
}
const split=(p,t,week)=>Object.fromEntries(Object.entries(schedule(p,t,week||buildWeek(p)).d).map(([d,x])=>[d,x.total]));
// Average exercise time a day for a plan, in minutes.
function minsADay(p,t,ex){
  const w=buildWeek(p),s=schedule(p,{...t,ex},w);
  return WK.reduce((a,d)=>a+(w[d].gym?p.mins:0)+(w[d].run?w[d].run.mi*10:0)+s.d[d].cardio.reduce((b,c)=>b+c.min,0),0)/7;
}
// Changes to single dates sit in S.ovr and leave the usual week alone. `w` marks changed workouts, `cd` lists which weekday's
// cardio is done that day and how much of it, and `cut` holds calories taken off to even out an earlier day.
const dayW=(S,k)=>{const o=S.ovr?.[k];return o?.w?o:S.plan.week[dow(k)]};
function planDay(S,k){
  const all=schedule(S.p,S.plan.t,S.plan.week).d,o=S.ovr?.[k];if(!o?.w)return all[dow(k)];
  const kc=x=>all[x.d].cardio.reduce((a,c)=>a+c.kcal,0),src=o.cd.find(kc),tot=o.cd.reduce((a,x)=>a+kc(x)*x.f,0),z=src?tot/kc(src):0;
  const cardio=tot>=40?all[src.d].cardio.map(c=>({...c,kcal:r10(c.kcal*z),min:Math.max(5,Math.round(c.min*z/5)*5)})):[],lift=o.gym?r10(Math.min(S.p.mins,75)*5.2):0,run=o.run?r10(o.run.mi*S.p.wt*.63):0;
  return{lift,run,cardio,total:lift+run+cardio.reduce((a,c)=>a+c.kcal,0)};
}
// Food targets for one date. Cuts come out of carbs and fat, protein stays, and the food minimum always holds.
function dayT(S,k){
  const t=S.plan.t,cut=Object.values(S.ovr?.[k]?.cut||{}).reduce((a,b)=>a+b,0);if(!cut)return t;
  const cal=Math.max(Math.min(t.cal,eatRange(S.p)[0]),t.cal-cut),r=Math.max(0,1-(t.cal-cal)/Math.max(1,t.carb*4+t.fat*9));
  return{...t,cal,carb:Math.round(t.carb*r),fat:Math.round(t.fat*r)};
}
const ovDay=(S,k)=>{const o=((S.ovr??={})[k]??={});if(!o.w){const w=S.plan.week[dow(k)];Object.assign(o,{w:1,gym:w.gym&&JSON.parse(JSON.stringify(w.gym)),run:w.run&&{...w.run},cd:[{d:dow(k),f:1}]})}return o};
// Forget changed workouts from today on, for when the usual week itself changes.
function dropMoves(S,only){for(const k in S.ovr||{})if(k>=today()&&(!only||only.includes(dow(k)))){const{cut}=S.ovr[k];if(cut)S.ovr[k]={cut};else delete S.ovr[k]}}
const span=(a,b)=>{const o=[];for(let k=a;k<=b;k=add(k,1))o.push(k);return o};
const freeDays=(S,a,b)=>span(a,b).filter(k=>!dayW(S,k).gym);
// Makes `from` a rest day and puts its workout on another day. Returns {err} or what happened.
function moveDay(S,from,to,{skip,liftOnly}={}){
  const T=today(),end=add(weekStart(from),6),later=from<end?span(add(from,1),end):[],w=dayW(S,from),pl=planDay(S,from),hasCd=pl.cardio.length&&!liftOnly&&!S.day[from]?.cd;
  if(from<T)return{err:'that day is already over'};
  if(doneSets(S,from)||gymDone(S,from))return{err:'sets are already logged for that day'};
  if(!w.gym&&(liftOnly||!w.run&&!hasCd))return{err:'nothing is planned that day'};
  if(to&&!skip){
    if(to<T||to===from||gap(T,to)>13)return{err:'pick a different day within the next two weeks'};
    if(w.gym&&dayW(S,to).gym)return{err:`${dayW(S,to).gym.name} is already on that day`,free:freeDays(S,T,add(T,13)).filter(k=>k!==from).slice(0,5)};
  }
  if(!to&&!skip&&w.gym){
    // Prefer a full rest day, then a day that is not next to a similar workout, then the soonest.
    const fam=n=>n.split(' ')[0],near=k=>[-1,1].some(i=>{const g=add(k,i)!==from&&dayW(S,add(k,i)).gym;return g&&fam(g.name)===fam(w.gym.name)});
    const c=later.filter(k=>!dayW(S,k).gym).map(k=>({k,s:(planDay(S,k).total?1:0)+(near(k)?2:0)})).sort((a,b)=>a.s-b.s)[0];
    if(!c)return{err:'no day without lifting is left this week',free:freeDays(S,add(end,1),add(T,13)).slice(0,5)};
    to=c.k;
  }
  const A=ovDay(S,from),out={from,to:skip?null:to,moved:[],dropped:[]};
  if(A.gym){if(skip)out.dropped.push(A.gym.name);else{ovDay(S,to).gym=A.gym;out.moved.push({workout:A.gym.name,to})}A.gym=null}
  if(liftOnly)return out;
  if(A.run){const r=!skip&&[to,...later].find(k=>k&&!dayW(S,k).run);if(r){ovDay(S,r).run=A.run;out.moved.push({workout:A.run.n,to:r})}else out.dropped.push(A.run.n);A.run=null}
  if(hasCd){
    const c=skip?[]:to&&!planDay(S,to).cardio.length?[to]:later.filter(k=>planDay(S,k).cardio.length);if(!c.length&&!skip){const q=to||later.find(k=>!planDay(S,k).total)||later[0];if(q)c.push(q)}
    if(c.length){for(const k of c)ovDay(S,k).cd.push(...A.cd.map(x=>({d:x.d,f:x.f/c.length})));out.cardio_moved_to=c}else out.dropped.push('cardio');
    A.cd=[];
  }
  return out;
}
// Puts another workout on a date. If it was coming later that week, the two trade places.
function swapWork(S,k,key,always){
  const name=DAYS[key]?.[0];if(!name)return{err:'unknown workout'};
  if(k<today())return{err:'that day is already over'};
  if(!always&&(doneSets(S,k)||gymDone(S,k)))return{err:'sets are already logged for that day'};
  const make=()=>buildSession(key,S.p,/B$/.test(key)?1:0);
  if(always){
    const W=S.plan.week,d=dow(k),o=W[d].gym;if(o?.name===name)return{err:`${name} is already on that day every week`};
    if(!o&&WK.every(x=>x===d||W[x].gym))return{err:'keep one day free from lifting'};
    const x=o&&WK.find(x=>x!==d&&W[x].gym?.name===name);if(x!==undefined&&x!==null){[W[d].gym,W[x].gym]=[W[x].gym,o]}else W[d].gym=make();
    S.p.gymDays=WK.filter(x=>W[x].gym);S.plan.t=targets(S.p);dropMoves(S,[d,x]);
    return{put:name,replaced:o?.name||null,traded:x!=null?DN[x]:null};
  }
  const o=dayW(S,k).gym;if(o?.name===name)return{err:`${name} is already planned that day`};
  const end=add(weekStart(k),6),x=k<end&&span(add(k,1),end).find(q=>dayW(S,q).gym?.name===name&&!doneSets(S,q)),A=ovDay(S,k),had=A.gym;
  if(x){const B=ovDay(S,x);A.gym=B.gym;B.gym=had}else A.gym=make();
  return{put:name,replaced:had?.name||null,traded:x||null,free:had&&!x?freeDays(S,add(k,1),add(k,7)).slice(0,4):undefined};
}
// Takes what was eaten over target on `src` off the days after it, evenly, and never under the food minimum.
function spreadOver(S,src,end){
  const T=today(),p=S.p,s=sum(items(S,src)).cal;if(p.age<18)return{err:'calorie targets are not cut for anyone under 18'};
  const clear=o=>{for(const k in o||{})if(k>=T&&o[k].cut){delete o[k].cut[src];if(!Object.keys(o[k].cut).length){delete o[k].cut;if(!o[k].w)delete o[k]}}};
  if(src>T)return{err:'that day has not happened yet'};
  const over=Math.round(s-dayT(S,src).cal);if(over<50)return{err:`the food log shows ${n00(s)} eaten of ${n00(dayT(S,src).cal)}, so there is nothing over to spread`};
  if(bmi(p.wt,p.ht)<18.5)return{err:'they are under a healthy weight, so food is not cut'};
  if(!end){end=add(weekStart(src),6);if(end<=T&&end<=src)end=add(src,7)}
  const ds=span(src<T?T:add(src,1),end);if(!ds.length||ds.length>14)return{err:'pick an end date within the next two weeks'};
  clear(S.ovr);const lo=eatRange(p)[0],room=ds.map(k=>({k,r:Math.max(0,dayT(S,k).cal-lo)})).sort((a,b)=>a.r-b.r);let rem=over;
  room.forEach((x,i)=>{const c=Math.min(x.r,r10(rem/(room.length-i)));if(c>0){const o=((S.ovr??={})[x.k]??={});(o.cut??={})[src]=c;rem-=c}});
  return{over,from:ds[0],to:end,left:Math.max(0,r10(rem)),lowest_allowed:lo,days:Object.fromEntries(ds.map(k=>[k,dayT(S,k).cal]))};
}
const n00=v=>Math.round(v).toLocaleString('en-US');
const cardioDone=(S,k)=>runsOn(S,k).length>0||!!S.day[k]?.cd;
const exGoal=(S,k)=>planDay(S,k).total,moveGoal=(S,k)=>S.plan.t.nm+exGoal(S,k);
// Range the user may pick for themselves. The bottom is 75% of resting burn, and never under 1,500 (male) or 1,200.
function eatRange(p){
  const e=energy(p),up=v=>Math.ceil(v/10)*10;
  if(p.goal==='muscle')return[r10(e.burn),r10(e.burn*1.25)];
  const lo=up(Math.max(p.sex==='m'?1500:1200,e.rest*.75));return[lo,Math.max(lo,r10(e.burn))];
}
// A day without workouts: resting burn plus everyday movement. The user can set movement; it can't go below zero.
const dayBurn=(p,wt=p.wt)=>{const r=bmr({...p,wt});return Math.max(wt>0?r:-1e9,(p.mv!=null&&p.age>=18?r+p.mv:r*p.act)+(p.age>=18&&p.cor||0))};
// Weight after n days of eating `eat` and exercising `ex`. Normal-day burn falls as weight falls, and resting burn is
// linear in weight, so this has an exact answer. 3,500 calories is counted as one pound.
function model(p){
  const A=dayBurn(p,0),m=(dayBurn(p)-A)/p.wt,q=1-m/3500;
  return{
    at(eat,ex,n){const c=(eat-ex-A)/m;return c+(p.wt-c)*q**n},
    net(goal,n){const k=q**n;return A+m*(goal-p.wt*k)/(1-k)}, // eat minus exercise that lands on goal at day n
    hit(eat,ex,goal){const c=(eat-ex-A)/m,z=(goal-c)/(p.wt-c);return z>0&&z<1?Math.ceil(Math.log(z)/Math.log(q)):0}
  };
}
// Most exercise a person can set as a daily goal. Logging is never capped.
const exMax=p=>bmi(p.wt,p.ht)>=25?3000:1000;
// Exercise that looks doable from the setup answers: their lifting, runs, and cardio sessions sized to experience.
function doable(p){
  const k=(p.cardio||[]).filter(x=>x!=='run'&&CARDIO[x]),rate=k.length?k.reduce((a,x)=>a+CARDIO[x][1],0)/k.length:.03,min={new:30,some:45,long:60}[p.lvl],cd=Math.max(0,(p.cardioDays||[]).length-p.runDays);
  return(p.gymDays.length*Math.min(p.mins,75)*5.2+p.runDays*p.runBase*p.wt*.63+cd*min*rate*p.wt)/7;
}
function targets(p){
  const minor=p.age<18,e=energy(p),aim=!minor&&(p.goal==='lose'||p.goal==='muscle'),normal=r10(e.normal),plan=r10(e.train);
  const dated=aim&&p.goalDate&&p.goalWt,N=dated?Math.max(1,gap(p.from||today(),p.goalDate)):0,M=model(p),lose=p.goal==='lose';
  const pace=lose?-p.wt*(p.pace==='fast'?.0075:.005):p.wt*(p.pace==='fast'?.0035:.002),need=!aim?0:dated?needRate(p):pace;
  const net=dated?M.net(p.goalWt,N):e.normal+need*500,want=r10(net+plan); // food that would do it with only the planned workouts
  const own=aim&&p.eat>0;
  let cal=own?clamp(r10(p.eat),...eatRange(p)):aim?clamp(want,Math.min(e.lo,normal+plan),Math.max(e.lo,e.hi)):normal+plan;
  if(!minor&&p.adj)cal=Math.max(cal+p.adj,Math.min(cal,Math.ceil(e.floor/10)*10));
  // By the numbers: exercise that lands exactly on the goal. Recommendation: what looks doable, up to that number.
  const exNeed=lose&&aim?Math.max(plan,Math.ceil((cal-net)/10)*10):plan;
  const room=Math.max(0,Math.min(e.paceCap-(e.burn-cal),e.exCap-e.train)),exRec=lose&&aim?Math.min(exNeed,Math.max(plan,r10(Math.min(doable(p),e.train+room)))):plan;
  const top=Math.max(exMax(p),plan),exNum=Math.min(exNeed,top);
  const ex=minor?plan:p.ex!=null?clamp(r10(p.ex),0,top):p.mode==='num'?exNum:exRec;
  const at=x=>dated?M.at(cal,x,N):0,proj=at(ex),hit=dated?M.hit(cal,ex,p.goalWt):0,safe=!dated||(lose?proj<=p.goalWt+.3:proj>=p.goalWt-.3);
  let rate=dated?(proj-p.wt)/N*7:aim?(cal-normal-ex)/500:0;if(Math.abs(rate)<.05)rate=0;
  const ref=lose&&p.goalWt?Math.max(p.goalWt,p.wt*.8):p.wt;
  // A lot of daily cardio needs carbs, so a big exercise goal moves food from fat to carbs. Protein holds at about
  // 1 g per pound of goal weight whatever the calories or burn, and carbs take up any change.
  const z=lose&&!minor?clamp((ex-800)/1000,0,1):0;
  let prot=Math.round(clamp(ref*(minor||p.goal==='fit'?.7:lose?1:.85),60,230)/5)*5,fat=Math.round(cal*(.28-.055*z)/9/5)*5,carb=Math.max(50,Math.floor((cal-prot*4-fat*9)/4/5)*5);
  if(p.mac&&!minor)({p:prot,c:carb,f:fat}=p.mac);
  return{cal,prot,carb,fat,macCal:prot*4+carb*4+fat*9,normal,plan,ex,exNeed,exRec,exNum,exMax:top,need,want,gapD:dated?r10(-togo(p)*3500/N):r10(-need*500),N,safe,proj,projNum:at(exNum),projRec:at(exRec),hit:hit&&hit<=N?hit:0,own,
    nm:normal-r10(e.rest),move:normal-r10(e.rest)+ex,burn:normal+plan,rest:Math.round(e.rest),rate,weeks:0,floor:Math.round(e.floor),water:8};
}
const exById=id=>EX.find(e=>e.id===id);
const allowed=p=>EX.filter(e=>(p.gear==='gym'||e.eq.includes(p.gear))&&![...e.av].some(a=>p.avoid.includes(a)));
function buildSession(key,p,vari){
  const name=DAYS[key][0],lean=p.look==='lean',str=lean?LEAN[key]:DAYS[key][1],pool=allowed(p),n={30:4,45:5,60:6,75:7}[p.mins],ids=[],mine=p.cx?.[name+'/'+vari]?.filter(e=>pool.some(x=>x.id===e.id));
  if(mine?.length)return{name,v:vari,ex:JSON.parse(JSON.stringify(mine))};
  for(const tk of [...str.split(' '),...(p.legs&&p.legs!=='normal'?['core','bi','tri','delt']:['core','glute','calf'])]){
    const[pat,want]=tk.split(':');if(p.legs==='none'&&key==='FU'&&/squat|ham/.test(pat))continue;
    if(ids.length>=n)break;
    let c=pool.filter(e=>e.pat===pat&&!ids.includes(e.id));if(p.gear==='gym'&&c.some(e=>e.eq.includes('g')))c=c.filter(e=>e.eq.includes('g'));
    if(want&&c.some(e=>e.id===want)){ids.push(want);continue}
    const arm=lean&&/^L/.test(key)&&/bi|tri/.test(pat)?1:0; // leg days get a different arm exercise
    if(c.length)ids.push(c[(vari+arm)%c.length].id);
  }
  const exp=p.lvl!=='new',heavy=(p.goal==='strong'||p.look==='strong')&&exp,hot=p.focus.flatMap(f=>FOCUS[f]);
  return{name,v:vari,ex:ids.map((id,i)=>{
    const e=exById(id),big=i<2,b=exp?3:2;if(/plank|wsit/.test(id))return{id,s:b,lo:30,hi:60};
    if(lean){const up=/bi|tri|delt/.test(e.pat),first=ids.findIndex(q=>exById(q).pat===e.pat)===i,x=(i===0||first&&(up||hot.includes(e.pat)))&&exp?1:first&&hot.includes(e.pat)?1:0,fu=key==='FU'&&/push|pull|squat/.test(e.pat);return{id,s:b+x,...(fu?exp?{lo:4,hi:6}:{lo:6,hi:8}:/^(PU|PL|SA)$/.test(key)&&big&&!up?{lo:6,hi:10}:big&&!up?exp?{lo:5,hi:8}:{lo:6,hi:10}:up||/calf|core/.test(e.pat)?{lo:10,hi:15}:{lo:8,hi:12})}}
    return{id,s:b+(hot.includes(e.pat)?1:0)+(heavy&&big?1:0)+(p.look==='size'&&exp&&big?1:0),lo:heavy&&big?4:big?6:10,hi:heavy&&big?6:big?10:15}})};
}
const keyOf=n=>Object.keys(DAYS).find(k=>DAYS[k][0]===n);
// Rebuilds every session in place after the body goal changes, so moved days and runs stay where they are.
function refit(S){
  const seen={},redo=g=>{const v=g.v??(/B$/.test(g.name)?1:seen[g.name]?1:0);seen[g.name]=1;return buildSession(keyOf(g.name),S.p,v)},W=S.plan.week,T=today();
  if(doneSets(S,T)&&dayW(S,T).gym)ovDay(S,T); // keep a workout that already started
  for(const d of WK)if(W[d].gym)W[d].gym=redo(W[d].gym);
  for(const k in S.ovr||{}){const o=S.ovr[k];if(k>=T&&o.w&&o.gym&&!doneSets(S,k))o.gym=redo(o.gym)}
}
function setBody(S,{look,note,focus,past,legs}){
  const p=S.p,a=S.plan.t.ex,b=JSON.stringify([p.look,p.focus]),was=p.legs||'normal';if(legs)p.legs=legs;if(look!==undefined)p.look=look;if(note!==undefined)p.lookNote=note;if(focus)p.focus=focus;if(past)p.past=past;
  if((p.legs||'normal')!==was){ // different split: new workouts on the same days, runs stay
    const T=today(),on=doneSets(S,T)&&dayW(S,T).gym?JSON.parse(JSON.stringify(ovDay(S,T))):null,n=buildWeek({...p,cx:{},gymDays:WK.filter(d=>S.plan.week[d].gym)});
    p.cx={};WK.forEach(d=>S.plan.week[d].gym=n[d].gym);dropMoves(S);if(on)(S.ovr??={})[T]=on;
  }else if(JSON.stringify([p.look,p.focus])!==b){p.cx={};refit(S)}
  S.plan.t=targets(p);return{was:a,now:S.plan.t.ex};
}
// Remembers hand made changes to a usual session, so they survive a rebuild.
const keepEx=(S,g)=>{(S.p.cx??={})[g.name+'/'+(g.v??0)]=JSON.parse(JSON.stringify(g.ex))};
// Changes one exercise in the usual week, or on one date only.
function editEx(S,{op,workout,date,id,to,sets,lo,hi}){
  const p=S.p,ok=allowed(p),x=exById(id),y=to&&exById(to),T=today();
  if(!x)return{err:'unknown exercise'};
  if((op==='add'&&!ok.includes(x))||(op==='replace'&&(!y||!ok.includes(y))))return{err:'that exercise does not fit their equipment or the areas they avoid'};
  if(date&&(date<T||!dayW(S,date).gym))return{err:'there is no upcoming workout on that date'};
  const usual=WK.map(d=>S.plan.week[d].gym).filter(g=>g&&(!workout||g.name===workout)),has=g=>g.ex.some(e=>e.id===id);
  const seen=date?[dayW(S,date).gym]:usual,pick=op==='add'?seen.slice(0,date?1:9):seen.filter(has);
  if(!date&&op==='add'&&!workout)return{err:'say which workout to add it to'};
  if(!pick.length)return{err:op==='add'?'that workout is not in their usual week':`${x.n} is not in ${workout||(date?'that workout':'their week')}`};
  if(op==='add'&&pick.every(has))return{err:`${x.n} is already in it`};
  if(op==='replace'&&pick.some(g=>g.ex.some(e=>e.id===to)))return{err:`${y.n} is already in it`};
  if(op==='add'&&pick.some(g=>g.ex.length>=9))return{err:'a workout can hold 9 exercises at most'};
  if(op==='remove'&&pick.some(g=>g.ex.length<2))return{err:'a workout needs at least one exercise'};
  if(sets!=null&&!(sets>=1&&sets<=6))return{err:'use 1 to 6 sets'};
  const L=lo??hi,H=hi??lo;if(L!=null&&!(L>=1&&H>=L&&H<=120))return{err:'the rep range looks wrong'};
  const go=g=>{const e=g.ex.find(e=>e.id===id),put=e=>{if(sets!=null)e.s=Math.round(sets);if(L!=null){e.lo=Math.round(L);e.hi=Math.round(H)}return e},timed=/plank|wsit/;
    if(op==='remove'){if(e)g.ex=g.ex.filter(q=>q!==e)}
    else if(op==='add'){if(!e)g.ex.push(put({id,s:3,...(timed.test(id)?{lo:30,hi:60}:/bi|tri|delt|calf|core|glute|quad|ham/.test(x.pat)?{lo:10,hi:15}:{lo:8,hi:12})}))}
    else if(e){if(op==='replace'){e.id=to;if(timed.test(to)!==timed.test(id)&&L==null)Object.assign(e,timed.test(to)?{lo:30,hi:60}:{lo:10,hi:15})}put(e)}};
  if(date)go(ovDay(S,date).gym);
  else{const names=[...new Set(pick.map(g=>g.name))];pick.forEach(g=>{go(g);keepEx(S,g)});for(const k in S.ovr||{}){const g=S.ovr[k].w&&S.ovr[k].gym;if(k>=T&&g&&names.includes(g.name)&&(op==='add'||g.ex.some(e=>e.id===id)))go(g)}}
  return{where:date?null:[...new Set(pick.map(g=>g.name))],sets_a_week:volume(S.plan.week)};
}
// Hard sets a week for each muscle. Presses and rows count half for the arms.
const MUS={Biceps:{bi:1,hpull:.5,vpull:.5},Triceps:{tri:1,hpush:.5,vpush:.5},Shoulders:{delt:1,vpush:1},'Upper back':{hpull:1,vpull:1},Chest:{hpush:1},Legs:{squat:1,lunge:1,quad:1,hinge:1,ham:1,glute:1},Core:{core:1}};
const volume=week=>Object.fromEntries(Object.entries(MUS).map(([m,w])=>{let s=0,d=0;for(const k of WK){const x=(week[k].gym?.ex||[]).reduce((a,e)=>a+(w[exById(e.id).pat]||0)*e.s,0);s+=x;if(x)d++}return[m,{sets:Math.round(s),days:d}]}));
function buildWeek(p){
  const w={};for(const d of WK)w[d]={gym:null,run:null};
  const g=WK.filter(d=>p.gymDays.includes(d)).slice(0,6);
  ((p.legs&&p.legs!=='normal'?UPPER:SPLIT)[g.length]||[]).forEach((k,i,a)=>w[g[i]].gym=buildSession(k,p,a.indexOf(k)<i||/B$/.test(k)?1:0));
  // Prefer days without lifting; keep the long run as late in the week as possible.
  const free=WK.filter(d=>!w[d].gym),rest=WK.filter(d=>w[d].gym&&!isLeg(w[d].gym)),other=WK.filter(d=>isLeg(w[d].gym));
  const ok=d=>!(p.cardioDays||[]).length||p.cardioDays.includes(d);
  const pickd=[...free.reverse(),...rest,...other].filter(ok).slice(0,p.runDays).sort((a,b)=>WK.indexOf(a)-WK.indexOf(b));
  pickd.forEach((d,i)=>{const long=i===pickd.length-1&&pickd.length>1;w[d].run={n:long?'Long run':i===1&&p.lvl!=='new'?'Tempo run':'Easy run',mi:Math.round(p.runBase*(long?1.4:1)*2)/2,cue:long?'Slow enough to hold a conversation.':i===1&&p.lvl!=='new'?'Comfortably hard in the middle third.':'Relaxed effort. Walk breaks are fine.'}});
  return w;
}
const DEFAULT={goal:'lose',sex:'m',age:28,ht:70,wt:186,goalWt:172,pace:'steady',act:1.35,gear:'gym',lvl:'some',gymDays:[1,2,4,5],mins:60,avoid:[],focus:['chest'],look:'',lookNote:'',past:[],legs:'normal',cardio:['run','incline'],cardioDays:[1,3,6,0],runDays:2,runBase:2.5,diet:'any',units:'lb',adj:0};

const fresh=p=>({v:1,p,plan:{t:targets(p),week:buildWeek(p)},food:{},wt:{},day:{},log:{},runs:[],recent:[],db:[],web:1});
const mk=(f,q,m)=>({id:uid(),n:f.n,s:f.s,q,cal:f.cal,p:f.p,c:f.c,f:f.f,fe:f.fe??null,zn:f.zn??null,vd:f.vd??null,m});
const fits=(id,p)=>!(p.diet==='veg'&&MEATY.includes(id))&&!(p.diet==='vegan'&&(MEATY.includes(id)||DAIRY.includes(id)||id==='egg'));
const savedFor=p=>SAVED.filter(s=>s.i.every(([id])=>fits(id,p)));

// Readings
const fmtAt=t=>new Date(t).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const items=(S,k)=>S.food[k]||[];
const sum=l=>l.reduce((a,i)=>({cal:a.cal+i.cal*i.q,p:a.p+i.p*i.q,c:a.c+i.c*i.q,f:a.f+i.f*i.q}),{cal:0,p:0,c:0,f:0});
// Recommended daily amounts and upper limits by age, from the NIH Office of Dietary Supplements. "In between" uses the higher one.
function nutRef(p){
  const a=p.age,m={fe:a<14?8:a<19?11:8,zn:a<14?8:11},f={fe:a<14?8:a<19?15:a<51?18:8,zn:a<14?8:a<19?9:8},x=p.sex==='m'?m:p.sex==='f'?f:{fe:Math.max(m.fe,f.fe),zn:Math.max(m.zn,f.zn)};
  return{fe:[x.fe,a<14?40:45],zn:[x.zn,a<14?23:a<19?34:40],vd:[a>70?20:15,100]};
}
// Totals for a day, with the names of foods that have no figure. Food logged before this existed is looked up by name.
function nutDay(S,k){
  const o={};for(const[n]of NUTS){let v=0;const un=[];for(const i of items(S,k)){const x=i[n]!==undefined?i[n]:FOODS.find(f=>f.n===i.n&&f.s===i.s)?.[n]??null;if(x===null)un.push(i.n);else v+=x*i.q}
    const t=S.day[k]?.vit;if(t){if(t[n]===null)un.push('your multivitamin');else v+=t[n]}o[n]={v,un:[...new Set(un)]}}
  return o;
}
// Foods with the most of a nutrient for their calories, that fit the user's diet.
const richIn=(p,n,c=4)=>FOODS.filter(f=>f[n]>=({fe:1.5,zn:1,vd:1})[n]&&fits(f.id,p)&&f.id!=='choc').sort((a,b)=>b[n]/b.cal-a[n]/a.cal).slice(0,c).map(f=>f.n.split(',')[0]);
const dayOf=(S,k)=>S.day[k]||newDay();
function avgFood(S,n=7){const T=today(),l=[];for(let i=1;i<=n;i++){const x=items(S,add(T,-i));if(x.length)l.push(sum(x))}const a=f=>l.length?l.reduce((s,x)=>s+x[f],0)/l.length:0;return{n:l.length,cal:a('cal'),p:a('p')}}
function trend(S){ // trailing 7 day average, which hides daily water swings
  const ks=Object.keys(S.wt).sort();
  return ks.map(k=>{const l=ks.filter(x=>gap(x,k)>=0&&gap(x,k)<7);return{k,y:S.wt[k],t:l.reduce((s,x)=>s+S.wt[x],0)/l.length}});
}
function rateNow(S){const t=trend(S);if(t.length<10)return null;const e=t[t.length-1],b=t.filter(x=>gap(x.k,e.k)>=14).pop();return b?(e.t-b.t)/gap(b.k,e.k)*7:null}
const doneSets=(S,k)=>Object.values(S.log[k]?.ex||{}).flat().filter(s=>s.d).length;
const gymDone=(S,k)=>!!S.log[k]?.fin;
const runsOn=(S,k)=>S.runs.filter(r=>r.k===k);
function lastSets(S,id,before){const k=Object.keys(S.log).filter(k=>k<before&&S.log[k].ex[id]?.some(s=>s.d)).sort().pop();return k?{k,sets:S.log[k].ex[id].filter(s=>s.d)}:null}
function startSets(S,e,k){
  const l=lastSets(S,e.id,k),x=exById(e.id);
  if(!l)return Array.from({length:e.s},()=>({w:0,r:e.lo,d:0}));
  const top=Math.max(...l.sets.map(s=>s.w)),best=Math.max(...l.sets.filter(s=>s.w===top).map(s=>s.r));
  // The rep range changed since last time, so estimate a matching weight, rounded down.
  if(x.b&&top&&(best>e.hi+2||best<e.lo-1)){const r=best>e.hi?e.hi:e.lo,w=Math.floor(top*(1+best/30)/(1+r/30)/2.5)*2.5;return Array.from({length:e.s},()=>({w,r:e.lo,d:0}))}
  const up=x.b&&l.sets.every(s=>s.r>=e.hi-1);
  return Array.from({length:e.s},(_,i)=>({w:up?top+(x.b>=60?5:2.5):top,r:up?e.lo:l.sets[i]?.r||e.lo,d:0}));
}
function lifts(S){
  const out={};
  for(const k of Object.keys(S.log).sort())for(const[id,ss]of Object.entries(S.log[k].ex)){
    const d=ss.filter(s=>s.d);if(!d.length)continue;const x=exById(id);if(!x)continue;
    const v=x.b?Math.max(...d.map(s=>s.w)):Math.max(...d.map(s=>s.r));if(!v)continue;(out[id]??=[]).push({k,v});
  }
  return Object.entries(out).filter(([,h])=>h.length>1).map(([id,h])=>{const best=Math.max(...h.map(x=>x.v)),at=h.find(x=>x.v===best);return{id,x:exById(id),h,a:h[0].v,b:best,at:at.k,flat:h.length>3&&h.slice(-4).every(x=>x.v===h[h.length-1].v)}});
}
function weekMiles(S,n=8){const w0=weekStart(today());return Array.from({length:n},(_,i)=>{const a=add(w0,-7*(n-1-i)),b=add(a,6);return{k:a,mi:S.runs.filter(r=>r.k>=a&&r.k<=b).reduce((s,r)=>s+r.mi,0)}})}
function pacePts(S){return S.runs.filter(r=>r.mi>=.5).sort((a,b)=>a.k<b.k?-1:1).map(r=>({k:r.k,y:r.sec/r.mi}))}
const onPlan=(S,r)=>Math.abs(r-S.plan.t.rate)<Math.max(.12,Math.abs(S.plan.t.rate)*.2);
function weekScore(S){
  const w0=weekStart(today()),T=today();let plan=0,done=0;
  for(let i=0;i<7;i++){const k=add(w0,i),w=dayW(S,k);if(!started(S,k))continue;if(w.gym){plan++;if(gymDone(S,k))done++}if(w.run||planDay(S,k).cardio.length){plan++;if(cardioDone(S,k))done++}}
  return{plan,done};
}
function insights(S,fw){
  const o=[],{t}=S.plan,p=S.p,a=avgFood(S),T=today(),h=new Date().getHours(),r=rateNow(S),ls=lifts(S);
  const s=sum(items(S,T)),pl=t.prot-s.p,w=dayW(S,T);
  if(a.n>=4&&a.p<t.prot*.9)o.push({i:'food',t:'Eat more protein',d:`You averaged ${Math.round(a.p)} g a day this past week. Your goal is ${t.prot} g, so add about ${Math.round((t.prot-a.p)/5)*5} g.`,go:'food'});
  const fl=ls.filter(l=>l.flat&&l.x.b&&WK.some(d=>S.plan.week[d].gym?.ex.some(e=>e.id===l.id)))[0];
  if(fl)o.push({i:'gym',t:`Get ${fl.x.n.toLowerCase()} moving`,d:`It has stayed at ${fw(fl.h[fl.h.length-1].v)} for 4 sessions. Try adding a rep to each set before adding weight.`,go:'gym'});
  if(r!==null&&t.rate&&p.age>=18){const off=r-t.rate;if(t.rate<0&&r<Math.min(-p.wt*.0105,t.rate-.5))o.unshift({i:'scale',t:'You are losing faster than planned',d:`About ${fw(-r,1)} a week. Eat a little more to protect muscle and energy.`,go:'prog'});else if(onPlan(S,r))o.push({i:'prog',t:'Your weight is on plan',d:`Changing about ${fw(Math.abs(r),1)} a week. Keep doing what you are doing.`,go:'prog'})}
  if(w.gym&&!gymDone(S,T)&&pl>40&&h<21)o.push({i:'food',t:`${Math.round(pl)} g of protein left today`,d:'Spread it over your next meals and have some after lifting.',go:'food'});
  if(!S.synced||gap(dk(new Date(S.synced)),T)>0)o.push({i:'watch',t:'Sync your watch',d:S.synced?`Last synced ${fmtAt(S.synced)}.`:'It brings in your calories burned and steps.',go:'sync'});
  if(gap(dk(new Date(S.bk||pd(p.from||T))),T)>=14)o.push({i:'down',t:'Back up your data',d:S.bk?'It has been two weeks since your last backup.':'Everything is on this phone only. Save a copy to Files.',go:'backup'});
  if(!Object.keys(S.wt).length)o.push({i:'scale',t:'Log your first weight',d:'Weigh in at the same time each day, such as right after waking.',go:'gym'});
  if(!items(S,T).length)o.push({i:'food',t:'Log your first meal today',d:'Saved meals and recent foods take two taps.',go:'food'});
  if(o.length<2)o.push({i:'watch',t:'Wear your watch while you lift',d:'Then tap Sync, so your real calories count.',go:'gym'});
  return o;
}
// Compares the estimate with real logs. Over the last 3 weeks, food minus exercise minus the weight trend shows what a
// normal day really burns. `cor` is the correction in calories a day, moved most of the way so one odd week can't swing it.
const hasGoal=p=>p.goal==='lose'||p.goal==='muscle';
function calibrate(S){
  const p=S.p,T=today(),W=21;if(p.age<18||!hasGoal(p))return null;
  const f=[];for(let i=1;i<=W;i++){const k=add(T,-i),x=sum(items(S,k)).cal;if(x>=800&&(worn(dayOf(S,k))||exBurn(S,k)>0))f.push([x,netEx(S,k)])}
  const w=Object.keys(S.wt).filter(k=>gap(k,T)<=W&&k<=T).sort().map(k=>[gap(add(T,-W),k),S.wt[k]]),span=w.length?w[w.length-1][0]-w[0][0]:0;
  const o={food:f.length,wts:w.length,ready:f.length>=10&&w.length>=8&&span>=13};if(!o.ready)return o;
  const mean=l=>l.reduce((a,b)=>a+b,0)/l.length,mx=mean(w.map(x=>x[0])),my=mean(w.map(x=>x[1]));
  const slope=w.reduce((a,[x,y])=>a+(x-mx)*(y-my),0)/w.reduce((a,[x])=>a+(x-mx)**2,0);
  const seen=mean(f.map(x=>x[0]))-mean(f.map(x=>x[1]))-slope*3500,off=seen-dayBurn(p,my),low=bmr(p)-dayBurn({...p,cor:0})+50;
  o.off=off;o.cor=r10(clamp((p.cor||0)+clamp(off*.8,-300,300),Math.max(-500,low),500));return o;
}

// Exercise calories. `move` is what the watch says, `log` is typed exercise the watch missed, and that is always added.
// Cardio ticked off, lifting finished here and runs added by hand are estimates of the same work the watch measures, so
// they only stand in on days without watch data, or when the watch was barely worn.
const WORN=200,worn=d=>d.move>=WORN;
const estBurn=(S,k)=>(dayOf(S,k).ce||0)+(S.log[k]?.kcal||0)+runsOn(S,k).reduce((a,r)=>a+r.kcal,0);
const watchEx=(S,k)=>{const d=dayOf(S,k),h=d.at&&dk(new Date(d.at))===k?new Date(d.at).getHours()+new Date(d.at).getMinutes()/60:24;return Math.max(0,d.move-S.plan.t.nm*(h===24?1:clamp((h-6)/16,.2,1)))};
const exBurn=(S,k)=>{const d=dayOf(S,k),w=watchEx(S,k);return Math.round((d.log||0)+(worn(d)?w:Math.max(w,estBurn(S,k))))};
// Every active calorie for a day: all the watch reports, moving around included, plus typed exercise it missed.
const actBurn=(S,k)=>{const d=dayOf(S,k);return Math.round((d.log||0)+(worn(d)?d.move:Math.max(d.move,estBurn(S,k))))};
// Exercise compared with a normal day, for weight maths. A full day on the watch that moved less than usual counts below zero.
const netEx=(S,k)=>{const d=dayOf(S,k);return worn(d)&&k<today()?(d.log||0)+d.move-S.plan.t.nm:exBurn(S,k)};
// Resting calories used so far that day. Your body burns these whether you move or not, and the watch does not send them.
const restBurn=(S,k)=>{const T=today(),n=new Date();return k>T?0:Math.round(S.plan.t.rest*(k===T?(n.getHours()*60+n.getMinutes())/1440:1))};
// Puts synced days in place of what those days had, so syncing again never counts anything twice.
function takeWatch(S,got,at=Date.now()){
  for(const k in got){const d=S.day[k]??=newDay();if(got[k].cal!==null)d.move=got[k].cal;if(got[k].steps!==null)d.steps=got[k].steps;d.at=at}
  S.synced=at;
}
const newDay=()=>({steps:0,move:0,water:0});
// Average active calories on full days the watch was worn, from the last two weeks. Null under three such days.
function watchAvg(day){const T=today(),l=[];for(let i=1;i<=14;i++){const d=day[add(T,-i)];if(d&&worn(d))l.push(d.move)}return l.length>2?{n:l.length,v:r10(l.reduce((a,b)=>a+b,0)/l.length)}:null}
function dayBars(S,off=0){const w0=add(weekStart(today()),off*7),T=today();return Array.from({length:7},(_,i)=>{const k=add(w0,i);return{k,l:DN[dow(k)],eat:sum(items(S,k)).cal,burn:k>T?0:exBurn(S,k),act:k>T?0:actBurn(S,k),rest:started(S,k)||S.day[k]?.at?restBurn(S,k):0,food:items(S,k).length>0,g:started(S,k)?exGoal(S,k):0,ga:started(S,k)?moveGoal(S,k):0,ge:started(S,k)?dayT(S,k).cal:0,old:!started(S,k),plan:k>T,now:k===T}})}
function weekBars(S,n=7,ahead=1){const w0=weekStart(today());return Array.from({length:n+ahead},(_,i)=>{const o=i-n+1,d=dayBars(S,o);const z=f=>d.reduce((a,x)=>a+x[f],0);return{k:d[0].k,l:short0(d[0].k),eat:z('eat'),burn:z('burn'),act:z('act'),rest:z('rest'),food:d.some(x=>x.food),old:d.every(x=>x.old),days:d,plan:o>0,now:o===0}})}
const short0=k=>pd(k).toLocaleDateString('en-US',{month:'numeric',day:'numeric'});
// Projected weight along the way if the plan is followed.
function path(p,t){const from=p.from||today(),M=model(p),n=Math.max(1,gap(from,p.goalDate)),o=[],st=Math.max(1,Math.round(n/12));for(let d=0;;d=Math.min(n,d+st)){o.push({k:add(from,d),y:M.at(t.cal,t.ex,d)});if(d>=n)break}return o}
const hasEx=(S,k)=>actBurn(S,k)>0;
// Days before the plan started are history. They show in charts, but have no goals and count for nothing.
const started=(S,k)=>k>=(S.p.from||'');
// Weight expected on the goal date from everything logged since the plan started. Days with nothing logged count as
// planned, and a finished day with food but no exercise counts as no exercise.
// With `now`, the weight those logs give at the start of today instead.
function projNow(S,now){
  const p=S.p,t=S.plan.t,from=p.from||today(),T=today();if(!p.goalDate||!p.goalWt||p.goalDate<=from)return 0;
  let w=p.wt;const week=schedule(p,t,S.plan.week).d,o=S.ovr||{};
  for(let k=from,n=0;k<p.goalDate&&n<1500&&!(now&&k>=T);k=add(k,1),n++){
    const pd=o[k]?.w?planDay(S,k).total:week[dow(k)].total;let b=k<=T?pd:t.ex+pd-week[dow(k)].total,e=o[k]?.cut?dayT(S,k).cal:t.cal;
    if(k<=T){const x=netEx(S,k),f=sum(items(S,k)).cal;if(k<T?f||hasEx(S,k):x>b)b=x;if(f&&(k<T||f>e))e=f}
    w-=(dayBurn(p,w)+b-e)/3500;
  }
  return w;
}
// How close one day came, in active calories. Food over target counts against the burn. `diff` is calories ahead of or behind plan. Eating less than the target earns nothing extra.
function closeness(S,k){
  const e=sum(items(S,k)).cal,g=moveGoal(S,k),c=dayT(S,k).cal,x=actBurn(S,k),f=e>0,ex=hasEx(S,k),over=Math.max(0,e-c),low=S.p.age>=18&&hasGoal(S.p)?eatRange(S.p)[0]:0;
  return{k,eat:e,cal:c,burn:x,goal:g,over,net:x-over,diff:netEx(S,k)-exGoal(S,k)-over,food:f,ex,logged:f||ex,pct:g?Math.max(0,Math.round((x-over)/g*100)):null,low:f&&e<low?low:0};
}
// Every day since the plan started. The running total leaves out days with nothing logged.
function tally(S){
  const T=today(),p=S.p,from=p.from&&p.from<=T?p.from:T,ds=span(gap(from,T)>400?add(T,-400):from,T).map(k=>closeness(S,k)),past=ds.filter(d=>d.k<T&&d.logged);
  return{days:ds,net:past.reduce((a,d)=>a+d.net,0),goal:past.reduce((a,d)=>a+d.goal,0),diff:past.reduce((a,d)=>a+d.diff,0),n:past.length,missing:ds.filter(d=>d.k<T&&!d.logged).length};
}
// The numbers plan worked out again from today, using the weight the logs give.
function fromToday(S){const p=JSON.parse(JSON.stringify(S.p));p.wt=Math.round((projNow(S,1)||p.wt)*10)/10;p.from=today();p.mode='num';p.ex=null;return p}
