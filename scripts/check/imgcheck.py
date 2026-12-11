# 배포 전 검사 2 — 결과 화면 이미지 저장이 되는지 (실제 계정과 분리된 시험 기록으로)
# 실행: python scripts/check/imgcheck.py   (저장소 맨 위에서. 실패하면 종료 코드 1)
# - 저장소의 index.html을 이 컴퓨터 안에서만 열고, 바깥 주소(https)는 전부 막는다 → 로그인·Firestore 없이 돈다
# - 시험 기록: 6km 달리기 3개 + 마지막 기록에 GPS 경로 2,100점(심박·케이던스 포함)
# - 2026-12-10~11 실패 조건도 넣는다: 목표에서 1분 넘게 벗어난 구간 말풍선(+1'05")
import asyncio, json, os, sys, threading, functools, http.server
from playwright.async_api import async_playwright
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.abspath(os.path.join(HERE,'..','..'))
PORT=8765; APP='http://127.0.0.1:%d/index.html'%PORT
LIB=open(os.path.join(HERE,'lib.js'),encoding='utf-8').read()
SHIM="(()=>{ const D=Date; let T; try{ T=D.parse(localStorage.getItem('__simT')||'2026-11-16T07:00:00+09:00'); }catch(e){ T=D.parse('2026-11-16T07:00:00+09:00'); } let base=D.now(); const N=class extends D{ constructor(...a){ if(!a.length)super(T+(D.now()-base)); else super(...a);} static now(){return T+(D.now()-base);} }; window.Date=N; window.__simSet=s=>{ T=D.parse(s+'T07:00:00+09:00'); base=D.now(); }; })()"
class Q(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*a): pass
def serve():
  try: http.server.ThreadingHTTPServer(('127.0.0.1',PORT),functools.partial(Q,directory=ROOT)).serve_forever()
  except OSError: pass   # 이미 떠 있으면 그것을 쓴다
async def main():
  threading.Thread(target=serve,daemon=True).start(); await asyncio.sleep(0.5)
  pw=await async_playwright().start(); br=await pw.chromium.launch(args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])   # 바깥 주소는 이름 풀이부터 막는다 — 실제 서버(Firestore 등)에 닿지 않게
  ctx=await br.new_context(viewport={'width':412,'height':915},locale='ko-KR',timezone_id='Asia/Seoul',accept_downloads=True,service_workers='block')
  await ctx.add_init_script(SHIM); await ctx.add_init_script(LIB)
  pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)[:300]))
  await pg.route('https://**',lambda rt:rt.abort())
  await pg.goto(APP); await pg.wait_for_timeout(1200)
  await pg.evaluate("localStorage.clear(); localStorage.setItem('__simT','2026-12-07T07:00:00+09:00')"); await pg.reload(); await pg.wait_for_timeout(1500)
  await pg.evaluate("p=>H.profile(p)",dict(by=1980,sex='m',w=70,freq=3,per=6,long=10,days=['화','목','토'],rw=2))
  for d in ['2026-12-08','2026-12-09','2026-12-11']:
    await pg.evaluate("s=>H.setTime(s)",d); await pg.evaluate("()=>H.run(null,{km:6,ab:360})")
  await pg.evaluate("""()=>{ const r=RUNS[RUNS.length-1]; const t0=Date.parse(r.date)-2100e3; const tr=[]; const N=2100;
    for(let i=0;i<N;i++){ const a=i/N*2*Math.PI*3; tr.push({lat:37.4905+0.004*Math.sin(a),lon:126.7225+0.005*Math.cos(a),t:t0+i*1000,alt:20+5*Math.sin(i/90),over:false,seg:0,hr:130+Math.round(20*Math.sin(i/300)),cad:170+(i%7)}); }
    r.track=tr; r.km=6.02; r.sec=2100; r.hrAvg=140; r.hrMax=158; r.cadAvg=172; DEV.store.set('runs',RUNS); }""")
  await pg.evaluate("()=>{ window.__T=[]; const o=window.toast; window.toast=(m,...a)=>{ window.__T.push(String(m)); try{return o(m,...a)}catch(e){} }; }")
  rid=await pg.evaluate("()=>RUNS[RUNS.length-1].rid")
  await pg.evaluate("id=>openRunView(id,'log')",rid); await pg.wait_for_timeout(1500)
  await pg.evaluate("()=>{ const h=document.querySelector('#rvwBody .rpg')||document.getElementById('rvwBody'); h.insertAdjacentHTML('beforeend','<div class=\"sgr\" title=\"+1\\'05\"\"><span>달리기</span></div>'); }")
  b=await pg.query_selector('#rvwBody [data-snap]')
  bad=[]
  if not b: bad.append('기록 화면에 이미지 저장 버튼이 없음')
  else:
    await b.click()
    for _ in range(90):
      await pg.wait_for_timeout(1000)
      if await pg.evaluate("()=>(window.__T||[]).some(t=>/JPG|실패/.test(t))"): break
  T=await pg.evaluate("()=>window.__T||[]"); ver=await pg.evaluate("()=>APPVER")
  print(json.dumps(dict(ver=ver,toasts=T,pageerrors=errs[-5:]),ensure_ascii=False,indent=1))
  if any('실패' in t for t in T): bad.append('이미지 저장 실패 문구가 뜸: '+' / '.join(t for t in T if '실패' in t))
  if not any('JPG 3장 저장' in t for t in T): bad.append("'JPG 3장 저장'이 뜨지 않음")
  await br.close(); await pw.stop()
  if bad: print('\n실패:\n- '+'\n- '.join(bad)); sys.exit(1)
  print('통과 — v%s 결과 화면 이미지 3장 저장'%ver)
asyncio.run(main())
