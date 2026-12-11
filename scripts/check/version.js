// 배포 전 검사 1 — 앱 버전이 변경 기록에 있는지, 스크립트 문법이 맞는지
// 실행: node scripts/check/version.js   (실패하면 종료 코드 1)
const fs=require('fs'), vm=require('vm');
const idx=fs.readFileSync('index.html','utf8'), adm=fs.readFileSync('admin.html','utf8');
const bad=[];
const m=idx.match(/const APPVER='([^']+)'/);
if(!m)bad.push('index.html에서 APPVER를 찾지 못함');
else{
  const line=adm.split('\n').find(l=>l.startsWith('const CHANGELOG='))||'';
  if(!line)bad.push('admin.html에서 CHANGELOG 줄을 찾지 못함');
  else if(!line.includes('"v'+m[1]+'"'))bad.push('변경 기록(admin.html CHANGELOG)에 v'+m[1]+' 줄이 없음 — 앱과 같은 커밋에 변경 기록을 넣을 것');
  console.log('앱 버전 v'+m[1]);
}
for(const [name,src] of [['index.html',idx],['admin.html',adm]]){
  const re=/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g; let k=0, x;
  while((x=re.exec(src))){ k++; if(/type=["']?(application\/(ld\+)?json|text\/template)/.test(x[0].slice(0,200)))continue;
    try{ new vm.Script(x[1],{filename:name+'#'+k}); }catch(e){ bad.push(name+' 스크립트 '+k+' 문법 오류: '+e.message); } }
  console.log(name+' 스크립트 '+k+'개 문법 확인');
}
try{ new vm.Script(fs.readFileSync('sw.js','utf8'),{filename:'sw.js'}); console.log('sw.js 문법 확인'); }catch(e){ bad.push('sw.js 문법 오류: '+e.message); }
if(bad.length){ console.error('\n실패:\n- '+bad.join('\n- ')); process.exit(1); }
console.log('통과');
