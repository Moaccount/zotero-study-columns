// Run with node verify.js [--library]. Library mode reads metadata on localhost only.
const fs=require('node:fs'), assert=require('node:assert/strict'), path=require('node:path'),vm=require('node:vm');
const papers=JSON.parse(fs.readFileSync(path.join(__dirname,'src/papers.json'),'utf8'));
const env={PAPERS:papers};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'src/classify.js'),'utf8'),env);
const parse=env.classify;
assert.equal(new Set(papers.map(p=>p.doi)).size,24);
for(const r of papers){
 for(const q of [{doi:'https://doi.org/'+r.doi.toUpperCase()},{title:r.title},{extra:'DOI: '+r.doi}]){
  const vals=parse(q);
  for(const k of ['cn','domain','method','keywords','level'])assert.equal(vals[k],r[k]);
 }
}
assert.equal(parse({title:'预算与家庭消费'}).cn,'预算与家庭消费');
assert.equal(parse({title:'No known topic'}).domain,'');
assert.equal(parse({title:'No known topic'}).cn,'');
assert.equal(parse({title:'New work',extra:'中文题名：另一篇文章',tags:['在读']}).cn,'另一篇文章');
assert.equal(parse({title:'New work',tags:['在读']}).status,'在读');
assert.equal(parse({title:'绿色消费与助推',abstract:'本文采用双重差分分析'}).method,'双重差分');
assert.ok(parse({title:'Defaults in retirement savings',abstract:'We conduct a field experiment'}).method.includes('现场实验'));
console.log('Passed classification, DOI/title, tags and missing metadata tests');
async function checkLibrary(){
 const response=await fetch('http://127.0.0.1:23119/api/users/0/items/top?limit=100&tag='+encodeURIComponent('行为经济学研一阅读'),{signal:AbortSignal.timeout(8000)});
 assert.ok(response.ok);
 const items=await response.json();const seen=new Set();
 for(const {data:d} of items){
   const v=parse({title:d.title,doi:d.DOI,extra:d.extra,abstract:d.abstractNote,tags:d.tags.map(t=>t.tag)});
   const expected=papers.find(p=>p.title===d.title);
   if(!expected)continue;
   for(const k of ['cn','domain','keywords','method','level'])assert.equal(v[k],expected[k]);
   seen.add(expected.doi);
 }
 assert.equal(seen.size,24); console.log('Verified 24/24 actual Zotero records against offline classification');
}
if(process.argv.includes('--library'))checkLibrary().catch(e=>{console.error(e);process.exitCode=1});
const aiEnv={PAPERS:papers,URL};
vm.runInNewContext(['classify','llm','plugin'].map(f=>fs.readFileSync(path.join(__dirname,'src',f+'.js'),'utf8')).join('\n'),aiEnv);
const {endpoint,parsePrediction,makeBody,applicable}=aiEnv;
assert.equal(endpoint('https://example.test'),'https://example.test/v1/chat/completions');
assert.equal(endpoint('https://example.test/api/v3/'),'https://example.test/api/v3/chat/completions');
assert.equal(endpoint('http://127.0.0.1:8000/v1/chat/completions/'),'http://127.0.0.1:8000/v1/chat/completions');
for(const url of ['http://example.test','https://test:pass@example.test','https://example.test/?key=secret','file:///a','http://localhost.evil.test','https://example.test/#key'])assert.throws(()=>endpoint(url));
const predicted=parsePrediction('```json\n{"domain":["a","a","b","c"],"method":"实验；问卷","keywords":["1","2","3","4","5","6"],"level":"随便","status":"已读"}\n```');
assert.equal(predicted.domain,'a、b');assert.equal(predicted.method,'实验、问卷');assert.equal(predicted.keywords,'1、2、3、4、5');
assert.equal(predicted.status,undefined);assert.equal(predicted.level,undefined);
for(const bad of ['null','{"status":"已读"}','{"domain":[{}]}','not json'])assert.throws(()=>parsePrediction(bad));
assert.ok(!makeBody({key:'privateKey',model:'abc',rules:'test'},{title:'mock'}).includes('privateKey'));
aiEnv.Services={prefs:{getStringPref:()=>'{"keywords":"手写"}'}};
const result=applicable({key:'test',libraryID:1,getField:k=>k==='extra'?'研究方法：访谈':'',getTags:()=>[{tag:'研究领域：社会学'}]},predicted);
assert.equal(Object.keys(result).length,0);
console.log('Passed API URL, output filtering, credential separation and override tests');
