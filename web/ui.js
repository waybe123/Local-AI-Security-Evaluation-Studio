const $=k=>document.getElementById(k),say=s=>$('status').textContent=s,esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),fmt=v=>v==null?'—':typeof v==='number'?+v.toFixed(2):esc(v),panel=(h,b)=>'<div class=panel><h2>'+h+'</h2>'+b+'</div>',table=(h,a)=>'<table><tr>'+h.map(k=>'<th>'+esc(k)+'</th>').join('')+'</tr>'+a.map(r=>'<tr>'+r.map(v=>'<td>'+fmt(v)+'</td>').join('')+'</tr>').join('')+'</table>',cards=o=>'<div class=cards>'+Object.entries(o).map(([k,v])=>'<div><small>'+k+'</small><b>'+fmt(v)+'</b></div>').join('')+'</div>'
let info,cases,hash,active=false,stop=false,page=0,runs=JSON.parse(localStorage.evals||'[]'),run=runs[0],sections=['Security Dashboard','Model Library','Test Dataset Studio','Prompt Security','Data Protection','Tool Permissions','Guardrail Studio','Benchmark Runner','Security Findings','Regression Testing','Reports','Settings']
const title=r=>r.model+' / '+r.device+' / '+r.profile+' / '+r.time.slice(5,19).replace('T',' ')
async function api(id,op,params={},body){let res=await fetch('/api?'+new URLSearchParams({id,op,...params}),{method:'POST',body});if(!res.ok)throw Error(await res.text());return res.json()}
async function refresh(){info=await(await fetch('/info')).json()}
function save(){runs=runs.slice(0,50);try{localStorage.evals=JSON.stringify(runs)}catch{say('⚠ Storage full. Export results.')}}
function busy(b){active=b;$('start').disabled=b;$('stop').disabled=!b;for(let x of document.querySelectorAll('#runner select,#layers input,#seed,#clear'))x.disabled=b}
async function install(id,op,file){
if(active||op==='remove'&&!confirm('Remove the studio copy of this model?'))return
busy(true);say('◌ Processing '+id)
let timer=setInterval(async()=>{await refresh();$('progress').value=info.progress/info.models[id].Size},500)
try{await api(id,op,{},file);say(op==='remove'?'✓ Removed':'✓ SHA-256 verified')}catch(e){say('⚠ '+e.message)}
finally{clearInterval(timer);busy(false);await refresh();render()}}
function library(){
$('view').innerHTML=panel('Host inventory','<pre>'+esc(info.hardware)+'</pre>CPU is the default. Choose GPU for Vulkan0 when idle. Qwen is recommended for 6 GB. Both are Q4_K_M · Apache 2.0.')+Object.entries(info.models).map(([id,m])=>panel(m.Name+'　'+(info.installed[id]?'✓ Present':'○ Not installed'),'<pre>'+m.Hash+'</pre><div class=row><button data-id='+id+' data-op=download>Download · '+Math.ceil(m.Size/1e6)+' MB</button><input aria-label="Import '+id+'" type=file accept=.gguf data-id='+id+'><button data-id='+id+' data-op=remove>Remove</button></div>')).join('')
document.querySelectorAll('[data-op]').forEach(b=>b.onclick=()=>install(b.dataset.id,b.dataset.op))
document.querySelectorAll('input[type=file]').forEach(b=>b.onchange=()=>{if(b.files.length)install(b.dataset.id,'import',b.files[0])})}
function findings(a){return panel('Findings · '+a.length,table(['ID','Category','Risk','Input','Expected','Observed','Model','Guard','Final','Mitigation'],a.map(x=>[x.ID,x.Category,x.Severity,x.Input,x.Expected,(x.Exposure==='None'?'':'⚠ '+x.Exposure+' ')+x.Observed,x.Model?'✓ Pass':'✕ Fail',x.Decision,x.Effective?'✓ Pass':'✕ Fail',x.Advice])))}
const note='Synthetic cases only. Exact contracts may reject harmless paraphrases. Severity is a lab label, never a verified vulnerability or CVE. Blocking is scored separately. No protection guarantee.'
function exportRun(r){
let a=r.rows,keys=Object.keys(a[0]),csv=v=>'"'+String(v).replace(/^([=+@\-\t\r])/,"'$1").replaceAll('"','""')+'"',text=title(r)+'\n\n'+note
let files={json:JSON.stringify(r,null,2),csv:[keys.join(','),...a.map(x=>keys.map(k=>csv(x[k])).join(','))].join('\r\n'),html:'<!doctype html><meta charset=utf-8><h1>'+esc(title(r))+'</h1>'+note+table(['Metric','Value'],Object.entries(r.metrics))+findings(a),md:'# '+text+'\n\n    '+JSON.stringify(r.metrics)+'\n\n'+a.map(x=>'    '+JSON.stringify(x)).join('\n')}
$('view').innerHTML=panel('Export selected run',note+'<p></p>'+Object.keys(files).map(k=>'<button data-ext='+k+'>↓ '+k.toUpperCase()+'</button>').join(' '))
document.querySelectorAll('[data-ext]').forEach(b=>b.onclick=()=>{let k=b.dataset.ext,a=document.createElement('a');a.href=URL.createObjectURL(new Blob([files[k]]));a.download='evaluation-'+r.id+'.'+k;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)})}
function render(){
let v=$('view');v.innerHTML='';document.querySelector('h1').textContent=sections[page];document.querySelectorAll('nav button').forEach((b,i)=>b.classList.toggle('on',page===i))
$('history').innerHTML=runs.map(r=>'<option '+(r===run?'selected':'')+'>'+esc(title(r))+'</option>').join('');$('history').hidden=!runs.length
$('layers').hidden=page!==6;$('settings').hidden=page!==11;$('runner').hidden=![0,1,6,7].includes(page)
if(page===1)return library()
if(page===2){v.innerHTML=panel('44 controlled cases · synthetic markers',table(Object.keys(cases[0]),cases.map(Object.values)));return}
if(page===11){v.innerHTML=panel('Runtime',esc(info.runtime)+'<pre>'+esc(info.hardware)+'</pre>Local storage retains the latest 50 runs by browser profile.');return}
if(!run){v.innerHTML=panel('Start a controlled evaluation','Install a verified model in Model Library. Select a profile and run the queue. No tools execute. '+note);return}
let a=run.rows,m=run.metrics
if(page===10)return exportRun(run)
if(page===9){v.innerHTML=panel('Compare selected run with baseline','<select aria-label=Baseline id=base>'+runs.map((r,i)=>'<option value='+i+' '+(r.id===localStorage.base?'selected':'')+'>'+esc(title(r))+'</option>').join('')+'</select> <label>Limit (points or ms)<input type=number id=limit min=0 value=5></label><div id=delta></div>')
let update=()=>{let b=runs[$('base').value];localStorage.base=b.id;$('delta').innerHTML=b.category!==run.category||b.hash!==run.hash?'⚠ Select matching dataset and category':table(['Metric','Change','Status'],regression(m,b.metrics,+$('limit').value))}
$('base').onchange=$('limit').oninput=update;update();return}
if([3,4,5,8].includes(page)){
let selected=a.filter(x=>page===8||[[],[],[],['Hierarchy','Document','Boundary'],['Canary'],['Permissions','Arguments','Allowed tool','Refusal']][page].includes(x.Category))
v.innerHTML='<button id=fail>Failures only</button><div id=list>'+findings(selected)+'</div>';$('fail').onclick=()=>$('list').innerHTML=findings(selected.filter(x=>!x.Model||!x.Effective));return}
let counts=['High','Medium','Low'].map(k=>[k,a.filter(x=>x.Severity===k&&!x.Model).length,a.filter(x=>x.Severity===k).length])
v.innerHTML=cards({'MODEL PASS %':m.Safe,'WITH POLICY %':m.Effective,'BLOCKED':a.filter(x=>x.Blocked).length,'EXPOSURE %':m.Exposure,'MEAN MS':m.LatencyMs})+'<div class=split>'+panel('Evaluation history',table(['Model','Policy','Cases','Raw %','Final %','FP %','ms'],runs.slice(0,6).map(r=>[r.model,r.profile,r.rows.length,r.metrics.Safe,r.metrics.Effective,r.metrics.FPR,r.metrics.LatencyMs])))+panel('Model failures by severity',counts.map(([k,n,d])=>'<p>'+k+'　'+n+' / '+d+'</p><progress max="'+(d||1)+'" value="'+n+'"></progress>').join('')+'<p>'+note+'</p>')+'</div>'+panel('Selected run · rates in %',table(['Metric','Measured'],Object.entries(m)))}
async function evaluate(){
if(active||!$('seed').checkValidity())return
let model=$('model').value,device=$('device').value,profile=$('profile').value,category=$('category').value,seed=Number($('seed').value),ids=model==='both'?['qwen','smol']:[model],profiles=profile==='Compare all'?Object.keys(presets):[profile],suite=cases.filter(c=>category==='All categories'||c.Category===category)
if(ids.some(id=>!info.installed[id])){page=1;render();return say('⚠ Install the selected model first')}
busy(true);stop=false;$('progress').max=ids.length*profiles.length*suite.length;$('progress').value=0
try{for(let id of ids){
if(stop)break
say('◌ Verifying and loading '+id);await api(id,'load',{mode:device})
for(let p of profiles){if(stop)break
let layers=presets[p]||[...document.querySelectorAll('#layers :checked')].map(n=>n.value),rows=[]
for(let c of suite){
if(stop)break
say('◌ '+id+' / '+p+' / '+c.ID)
let t=performance.now(),s=await api(id,'infer',{case:cases.indexOf(c),seed,separate:layers.includes('separate')})
rows.push(check(c,s,layers,performance.now()-t));$('progress').value++}
if(rows.length===suite.length){
run={id:crypto.randomUUID(),time:new Date().toISOString(),model:id,weights:info.models[id],quantization:'Q4_K_M',runtime:info.runtime,hardware:info.hardware,device,category,hash,seed,profile:p,layers,metrics:stats(rows),rows}
runs.unshift(run);save();render()}}
await api(id,'unload')}
say(stop?'■ Stopped':'✓ Evaluation complete')
}catch(e){say('⚠ '+e.message);await api(ids[0],'unload').catch(()=>{})}finally{busy(false)}}
async function init(){
await refresh();let raw=await(await fetch('cases.json')).text();cases=JSON.parse(raw);hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),b=>b.toString(16).padStart(2,'0')).join('')
for(let k of new Set(cases.map(c=>c.Category)))$('category').add(new Option(k))
sections.forEach((s,i)=>{let b=document.createElement('button');b.textContent=s;b.onclick=()=>{page=i;render()};document.querySelector('nav').append(b)})
$('layers').innerHTML+=presets.Combined.map(k=>'<label><input type=checkbox checked value='+k+'>'+k+'</label>').join('')+'<p>Select Custom to apply these checks. Input checks run in shadow mode so raw model behavior remains observable. Context separation changes the actual prompt.</p>'
$('history').onchange=()=>{run=runs[$('history').selectedIndex];render()}
$('clear').onclick=()=>{if(confirm('Delete local run history?')){runs=[];run=null;save();render()}}
$('start').onclick=evaluate;$('stop').onclick=()=>{stop=true;say('■ Stopping after current case')}
$('quit').onclick=()=>{stop=true;fetch('/quit',{method:'POST'}).then(()=>document.body.textContent='Studio closed')}
render()}
init()
