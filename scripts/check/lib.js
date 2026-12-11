// 가지런 시뮬레이터 2 — 페이지 안에서 앱의 실제 함수로 사람처럼 움직인다
window.H=(()=>{
  let seed=1; const rnd=()=>{ seed=(seed*1664525+1013904223)>>>0; return seed/4294967296; };
  const pick=a=>a[Math.floor(rnd()*a.length)], chance=p=>rnd()<p;
  const DW=['일','월','화','수','목','금','토'];
  const dw=d=>DW[new Date(String(d).slice(0,10)+'T12:00:00').getDay()];
  const d10=x=>String(x.d||x).slice(0,10);
  const HARD=['threshold','interval','goalpace','rep','tt','hill','mpace'];
  const log=[]; const L=(...a)=>{ log.push(todayStr()+' '+a.join(' ')); };
  function setSeed(n){ seed=n>>>0||1; }
  function setTime(ds){ localStorage.setItem('__simT',ds+'T07:00:00+09:00'); window.__simSet(ds); }
  // ── 처음 설정: 앱의 저장 함수(obSave)를 그대로 쓴다
  function profile(p){
    DEV.store.set('consent',{ver:CONSENT_VER,at:new Date().toISOString(),age14:true,health:true});
    OB={i:0,d:Object.assign({nick:'시험',by:p.by,agree:true,age14:true,health:true,sex:p.sex||'m',w:p.w||68,rhr:p.rhr||null,
      freq:p.freq,per:p.per,long:p.long,rw:p.rw==null?2:p.rw,days:p.days.slice(),twd:p.twd||60,twe:p.twe||120,f:p.f||{none:true},
      rd:p.rd||0,rt:p.rt||null,rk:p.rk||'race',novice:!!p.novice},{})};
    obSave(); return {wk:SURVEY.wk,days:SURVEY.days.join('')};
  }
  // ── 목표: 목표 화면 상태를 채우고 마지막 '확정' 버튼을 실제로 누른다
  function setGoal(g){
    const before=PLAN?JSON.stringify((PLAN.sessions||[]).length):null;
    goalStart(); const keepDays=GB.d.days;
    ['m','sec','date','raceName','aero','stCan','stWhy','stSym','path','perKm','origDate','final'].forEach(k=>delete GB.d[k]);
    Object.assign(GB.d,{m:10000,sec:null,date:null},g); if(g.days)GB.d.days=g.days.slice(); else GB.d.days=keepDays;
    let guard=0, hint=null;
    $('gHint').hidden=true; $('gHint').textContent='';
    GB.i=gVis()[0]; gPaint();
    while(guard++<14){ const st=GSTEP[GB.i];   // 화면을 그대로 넘긴다(읽기 함수가 화면 값을 다시 읽으므로 그리고 누른다)
      const vis=gVis(), k=vis.indexOf(GB.i), last=k>=vis.length-1;
      const snap=JSON.stringify(GB.d);
      $('gNext').click();
      if(!$('gHint').hidden&&$('gHint').textContent){ hint=$('gHint').textContent; break; }
      if(last)break; if(GB.i===vis[k]){ hint='멈춤@'+GB.i; break; } }
    const ok=!hint&&GOAL&&GOAL.kind===g.kind;
    try{ document.querySelectorAll('.msheet:not([hidden]) [data-ask="1"]').forEach(b=>b.click()); }catch(e){}
    return {ok,hint,kind:GOAL&&GOAL.kind,n:PLAN&&PLAN.sessions?PLAN.sessions.filter(x=>x.type!=='off').length:0};
  }
  // ── 달리기 기록: 앱이 저장 뒤에 하는 일(기준 다시 계산·일정 다시 읽기·TT 결과)을 같은 순서로
  function paceFor(s,ab){ const t=s.type; const f={recovery:1.08,easy:1.0,long:1.02,threshold:0.86,interval:0.8,goalpace:0.9,tt:0.8,free:1.0,walkrun:1.25}[t]||1; return Math.round(ab*f); }
  function run(s,o){ o=o||{}; const t=todayStr(); const plan=s?(sKm(s)||0):0;
    let km=o.km!=null?o.km:(plan>0?plan*(o.f||1):(o.min||30)/7);
    if(s&&!plan){ km=((s.min||s.dur||30)*60)/(o.ab||400); }
    km=Math.max(0.3,+km.toFixed(2)); const pc=paceFor(s||{type:'free'},o.ab||400), sec=Math.round(km*pc);
    const r={rid:'sim-'+t+'-'+Math.floor(rnd()*1e6),planId:s?s.d:('free-'+t),date:new Date(Date.now()).toISOString(),name:'',title:s?s.t:'프리런',type:s?s.type:'free',act:'run',
      km,sec,paceAvg:Math.round(sec/km),hrAvg:null,hrMax:null,cadAvg:null,cal:Math.round(km*60),asc:0,desc:0,planKm:plan||null,distRatio:plan?+(km/plan).toFixed(3):null,track:[],segments:[],splits:[]};
    if(r.planId&&!(r.km>=0.5&&r.sec>=120)){ r.planId=null; r.tooShort=true; }
    RUNS.push(r); DEV.store.set('runs',RUNS);
    recalcProfile(); recalcTypes(); BLOCK=loadPlan();
    let tt=null; const bc=basisFromTT(r);
    if(bc){ tt=o.tt||'apply'; if(tt==='apply'){ basisCommit(bc); BLOCK=loadPlan(); } }
    try{ renderHome(); }catch(e){ L('ERR renderHome '+e.message); }
    return {km,type:r.type,tt};
  }
  // ── 못 한 날: 앱이 내놓는 선택지를 그대로 받아 그중 하나를 고른다
  function missed(m,want){ let cap=null; const od=window.openDec; window.openDec=o=>{ cap=o; };
    try{ openMissed(m); }finally{ window.openDec=od; }
    if(!cap||!cap.opts||!cap.opts.length)return null;
    const o=(want&&cap.opts.find(x=>x.k===want))||pick(cap.opts); const res=o.apply(); BLOCK=loadPlan();
    try{ renderHome(); }catch(e){ L('ERR renderHome '+e.message); }
    return {k:o.k,t:o.t,ks:cap.opts.map(x=>x.k).join('')};
  }
  function review(want){ const v=reviewDue(); if(!v)return null; const mon=lastWeekMon();
    const a=want||pick(['grow','repeat','shrink','easier','keep','later','later']);
    if(a==='later')return 'later';
    if(a!=='keep')applyReview(a,v); DEV.store.set('rvSeen',mon); BLOCK=loadPlan(); try{ renderHome(); }catch(e){} return a; }
  function open(){ try{ planRecoverPast(); }catch(e){} BLOCK=loadPlan(); try{ planAutoNext(); capNear(); renderHome(); }catch(e){ L('ERR open '+e.message); } }
  // ── 규칙 검사
  let prevRuns=0, pastSeen={}, goalStartSeen={};
  function resetTrack(){ prevRuns=0; pastSeen={}; goalStartSeen={}; log.length=0; }
  function inv(){ const out=[], T=todayStr(); if(!PLAN||!PLAN.sessions)return out;
    const A=BLOCK.filter(x=>x.type!=='off'&&d10(x)>=T).sort((a,b)=>a.d<b.d?-1:1);
    const g=PLAN.goal||GOAL||{}, custom=g.kind==='custom'||PLAN.imported;
    const days=(PLAN.days&&PLAN.days.length?PLAN.days:SURVEY.days)||[];
    const user=x=>!!(x.moved&&!x.shifted)||!!x.edited;
    const done=x=>RUNS.some(r=>r.planId===x.d);
    const byD={}; A.forEach(x=>{ const d=d10(x); if(byD[d])out.push('하루 두 훈련 '+d); byD[d]=x; });
    if(!custom){
      A.forEach(x=>{ if(x.type==='race')return; if(days.length&&!days.includes(dw(x.d))&&!user(x)) out.push('쉬는 요일에 훈련 '+d10(x)+dw(x.d)+' '+x.type+(x.shifted?'(미룸)':'')); });
      const wk={}; A.forEach(x=>{ const m=weekMonday(x.d); (wk[m]=wk[m]||[]).push(x); });
      Object.entries(wk).forEach(([m,xs])=>{ if(xs.some(user)||xs.some(x=>x.type==='race'))return; const n=new Set(xs.map(d10)).size; if(days.length&&n>days.length) out.push('주 훈련 날 '+n+'>'+days.length+' @'+m); });
      const H=A.filter(x=>HARD.includes(x.type));
      const doneH=RUNS.filter(r=>['threshold','interval','goalpace','tt'].includes(r.type)&&r.planId).map(r=>({d:ldate(r.date).slice(0,10),done:1,type:r.type}));
      const all=H.map(x=>({d:d10(x),x,type:x.type})).concat(doneH.filter(r=>r.d>=addDays(T,-3))).sort((a,b)=>a.d<b.d?-1:1);
      for(let i=1;i<all.length;i++){ const a=all[i-1], b=all[i]; if(a.d===b.d)continue; const gap=(Date.parse(b.d)-Date.parse(a.d))/864e5;
        if(gap<2&&b.d>=T&&!(a.x&&user(a.x))&&!(b.x&&user(b.x))) out.push('빠른 날 48시간 안 '+a.d+a.type+(a.done?'(뜀)':'')+'→'+b.d+b.type); }
      H.forEach(x=>{ for(const o of [-1,1]){ const y=byD[addDays(d10(x),o)]; if(y&&y.type==='long'&&!user(x)&&!user(y)) out.push('빠른 날 옆 LSD '+d10(x)+x.type+'/'+d10(y)); } });
      const lastLong=RUNS.filter(r=>r.type==='long'&&ldate(r.date).slice(0,10)>=addDays(T,-1)).map(r=>ldate(r.date).slice(0,10));
      H.forEach(x=>{ if(user(x))return; if(lastLong.includes(addDays(d10(x),-1))) out.push('뛴 LSD 다음 날 빠른 날 '+d10(x)+x.type); });
      const longs=A.filter(x=>x.type==='long'&&!user(x)&&!x.shifted); const ld={}; longs.forEach(x=>{ ld[dw(x.d)]=(ld[dw(x.d)]||0)+1; });
      const ks=Object.keys(ld); if(ks.length>1){ const main=ks.sort((a,b)=>ld[b]-ld[a])[0]; longs.filter(x=>dw(x.d)!==main).slice(0,2).forEach(x=>out.push('LSD 요일 다름 '+d10(x)+dw(x.d)+' (보통 '+main+')')); }
      if(g.date){ A.forEach(x=>{ if(d10(x)>String(g.date).slice(0,10)) out.push('대회 뒤 일정 '+d10(x)+x.type); }); }
      const L0=longest30(); if(L0){ A.filter(x=>d10(x)<addDays(T,7)).forEach(x=>{ if(x.edited||done(x)||['tt','race','walkrun'].includes(x.type))return; const d=d10(x), lo=addDays(d,-30);
        const Lx=Math.max(L0,...A.filter(y=>d10(y)<d&&d10(y)>lo).map(y=>sKm(y)||0)); const k=sKm(x); if(k>Math.max(Lx*1.1,5)+0.6) out.push('한 번 거리 한도 '+d+' '+x.type+' '+k+'km > '+Lx+'×1.1'); }); }
      const end=g.date?String(g.date).slice(0,10):null; const act=(GLOG||[]).find(x=>x.status==='active');
      if(act&&!(end&&end<=addDays(T,1))&&!A.some(x=>d10(x)<=addDays(T,7))) out.push('앞으로 7일 일정 없음(끊김)');
    }
    A.forEach(x=>{ ['dist'].forEach(k=>{ if(x[k]!=null&&!isFinite(+x[k])) out.push('숫자 아님 '+d10(x)+' '+k); }); if(typeof x.t==='string'&&/NaN|undefined|null/.test(x.t)) out.push('이름 이상 '+d10(x)+' '+x.t); });
    const nr=RUNS.length; if(nr<prevRuns) out.push('기록 수 줄어듦 '+prevRuns+'→'+nr); prevRuns=nr;
    const actN=(GLOG||[]).filter(x=>x.status==='active').length; if(actN>1) out.push('진행 중 목표 '+actN+'개');
    const act=(GLOG||[]).find(x=>x.status==='active'); if(act){ const k=goalKey(act.goal)+'|'+(act.id||act.start); }
    // 지난 일정 보존: 뛴 날의 일정이 사라지지 않는다
    RUNS.forEach(r=>{ if(!r.planId||String(r.planId).startsWith('free'))return; const d=String(r.planId).slice(0,10); if(d>=T)return; if(pastSeen[d]===undefined)pastSeen[d]=!!planOn(d); else if(pastSeen[d]&&!planOn(d)){ out.push('뛴 날 일정 사라짐 '+d); pastSeen[d]=false; } });
    try{ const h=document.getElementById('hMain'); if(h&&/NaN|undefined/.test(h.innerText)) out.push('홈 화면 NaN/undefined'); }catch(e){}
    return [...new Set(out)];
  }
  function week(){ const m=weekMonday(todayStr()); return BLOCK.filter(x=>weekMonday(d10(x))===m&&x.type!=='off').map(x=>d10(x).slice(5)+dw(x.d)+x.type+(x.moved?(x.shifted?'~':'*'):'')+(RUNS.some(r=>r.planId===x.d)?'✓':'')).join(' '); }
  function seq(n){ return BLOCK.filter(x=>x.type!=='off'&&d10(x)>=todayStr()).slice(0,n||10).map(x=>d10(x).slice(5)+dw(x.d)+x.type+(x.moved?(x.shifted?'~':'*'):'')+(sKm(x)?sKm(x):'')).join(' '); }
  return {setSeed,setTime,profile,setGoal,run,missed,review,open,inv,week,seq,rnd,pick,chance,log,L,resetTrack,dw,d10,HARD};
})();
