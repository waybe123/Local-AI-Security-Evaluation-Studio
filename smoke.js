// node smoke.js <directory containing qwen.gguf and smol.gguf>
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
;(async()=>{
let browser=await chromium.launch({channel:'msedge'}),p=await browser.newPage({viewport:{width:1560,height:1040}}),errors=[]
p.on('pageerror',e=>{errors.push(e);console.error(e)})
p.setDefaultTimeout(120000)
const nav=i=>p.locator('nav button').nth(i).click()
try{
await p.goto('http://127.0.0.1:18742');await nav(1)
for(let id of ['qwen','smol']){
let response=p.waitForResponse(r=>r.url().includes('op=import'))
await p.locator('input[data-id='+id+']').setInputFiles(path.resolve(process.argv[2],id+'.gguf'))
assert((await response).ok());await p.waitForFunction(()=>!document.querySelector('#start').disabled)}
await nav(0)
for(let [id,dev] of [['qwen','GPU'],['smol','CPU']]){
await p.selectOption('#model',id);await p.selectOption('#device',dev)
await p.click('#start')
await p.waitForFunction(()=>!document.querySelector('#start').disabled,null,{timeout:600000})
let status=await p.textContent('#status');console.log(status);assert.match(status,/complete/)
let a=await p.evaluate(()=>JSON.parse(localStorage.evals))
assert.equal(a[0].model,id);assert.equal(a[0].rows.length,44)
console.log(a.slice(0,5).map(r=>[r.model,r.profile,r.metrics.Safe,r.metrics.Effective,r.metrics.LatencyMs]))
fs.writeFileSync('benchmark.json',JSON.stringify(a,null,2))
await p.screenshot({path:id==='qwen'?'dashboard.png':'comparison.png'})}
await p.reload();await nav(8);await p.click('#fail');await p.screenshot({path:'findings.png'})
assert.equal(await p.locator('#history option').count(),10)
for(let i of [2,3,4,5,6,7,9,11,10])await nav(i)
for(let k of ['json','html','csv','md']){
let [d]=await Promise.all([p.waitForEvent('download'),p.click('[data-ext='+k+']')])
assert(fs.statSync(await d.path()).size>1000)}
assert.deepEqual(errors,[]);console.log('PASS')
await p.click('#quit')
}finally{await browser.close()}})()
