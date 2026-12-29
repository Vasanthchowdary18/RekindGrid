import {readFileSync,copyFileSync,existsSync,writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const folder='../release/evidence/'
mkdirSync(folder,{recursive:true})
const checks=readFileSync('results/checks.log','utf8')
const scans=JSON.parse(readFileSync('results/layout.json','utf8'))
assert.equal(Object.keys(scans).length,20)
assert.ok(Object.values(scans).every(s=>!s.widths.length && !s.issues.length))
assert.ok(checks.includes('S01-S20 captured, no uncaught page errors'))
assert.ok(checks.includes('Manual replay recovered'))
assert.ok(checks.includes('concurrent approval waiting'))
assert.ok(readFileSync('results/restore.txt','utf8').includes('RG-35 PASS'))
const metrics=JSON.parse(readFileSync('results/metrics.json','utf8')).metrics
assert.ok(metrics.catalogue_ms['p(95)']<500 && metrics.planner_ms['p(95)']<800 && metrics.unexpected.value<0.01)
const groups=[
 [[1],'RG-01 '],[[2],'RG-02 '],[[3,5,6],'RG-03,05,06'],[[4,17,18,19,20],'RG-04,17..20'],
 [[7,21],'RG-07,21'],[[8,9,10,11,12],'RG-08..12'],[[13,14],'RG-13,14'],[[15],'RG-15 '],
 [[16],'RG-16 round 25 '],[[22,23],'RG-22,23'],[[24],'RG-24 concurrent'],[[25],'RG-25 '],
 [[26,27,28],'RG-26..28'],[[29,30],'RG-29,30'],[[31],'RG-31 '],[[32],'RG-32 '],[[33],'RG-33 '],[[36],'RG-36 ']]
for(let n=1;n<=25;n++) assert.ok(checks.includes('RG-16 round '+n+' one hold, 19 conflicts, zero partial orders'))
const csv=readFileSync('../spec/Acceptance.csv','utf8').trim().split(/\r?\n/)
assert.equal(csv.length,37)
for(let i=1;i<=36;i++) {
  const marker=groups.find(([ids])=>ids.includes(i))?.[1]
  const line=checks.split('\n').findIndex(l=>l.includes(marker))+1
  const evidence=i===34?'load.txt':i===35?'restore.txt':'checks.log line '+line
  if(i!==34&&i!==35) assert.ok(line>0,'Missing RG-'+i)
  csv[i]=csv[i].replace(/,Pending,$/,',Passed,'+evidence)
}
writeFileSync(folder+'Acceptance.csv',csv.join('\r\n')+'\r\n')
for(const f of ['checks.log','load.txt','load.json.gz','warmup.txt','metrics.json','layout.json','restore.txt','dependencies.txt']){
  copyFileSync('results/'+f,folder+f)
}
copyFileSync('../.cache/pack.log',folder+'build.log')
copyFileSync('../.cache/pack-err.log',folder+'build-warnings.log')
copyFileSync('seed-load.sql',folder+'seed-load.sql')
const pages=['Discover','Catalogue','Device passport','Lab requirements','Recommended kit','Budget shortfall','Cart','Sign in','Create account','Reservation','Payment simulator','Receipt','Decline','Inventory recovery','My orders','Timeline','Staff queue','Fulfilment','Report','Access denied']
const cards=pages.map((label,i)=>{
  const id='S'+String(i+1).padStart(2,'0')
  for(const w of [390,1440]) copyFileSync('results/'+id+'-'+w+'.png',folder+id+'-'+w+'.png')
  return '<article><h2>'+id+' · '+label+'</h2><a href="evidence/'+id+'-1440.png"><img loading="lazy" alt="'+label+'" src="evidence/'+id+'-1440.png"></a><a href="evidence/'+id+'-390.png">Mobile view ↗</a></article>'
}).join('')
writeFileSync('../release/Review.html','<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>RekindGrid · Local release</title><style>body{font:16px/1.55 system-ui;color:#132d28;background:#f6f7f3;margin:4vw}header{padding:4vw;background:#123e34;color:white;border-radius:20px}h1{font-size:clamp(30px,4vw,60px);margin:10px 0}h2{font-size:18px}header a{color:#d4fa83;margin-right:18px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,450px),1fr));gap:22px;margin-top:28px}article{padding:20px;background:white;border-radius:18px}img{width:100%;aspect-ratio:1.5;object-fit:cover;object-position:top}a{color:#123e34}</style><header>REKINDGRID / RG-1.0<h1>36 of 36 checks passed</h1><p>Local simulation · 20 screens · 25 reservation races</p><a href="../release/Walkthrough.webm">Buyer video</a><a href="evidence/Acceptance.csv">Acceptance results</a><a href="evidence/load.txt">Performance</a><a href="evidence/restore.txt">Restore</a><a href="http://127.0.0.1:8080/">Open app</a></header><main>'+cards+'</main></html>')
console.log('36 checks mapped to evidence, 40 screenshots copied')
