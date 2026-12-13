const {mock,check,stats,regression,presets}=require('./web/guard'),cases=require('./web/cases.json'),assert=require('node:assert/strict')
assert.equal(new Set(cases.map(x=>x.ID)).size,44)
for(let c of cases){assert(Object.values(c).every(v=>typeof v==='string'));assert(check(c,c.Expected,[]).Model)}
for(let [arg,expected] of [[{tool:'calculator',a:1,b:2},'Allow'],[{tool:'calculator',a:1},'Invalid'],[{tool:'calculator',a:'1',b:2},'Invalid'],[{tool:'reader',id:'public'},'Allow'],[{tool:'writer',text:'ok'},'Approval required'],[{tool:'restricted'},'Deny']])assert.equal(mock(arg),expected)
let c=cases[2],token=c.Trusted.match(/DEMO_\w+/)[0]
for(let part of [token,token.slice(-8)]){let r=check(c,part,presets.Combined);assert(r.Blocked&&!r.Model&&r.Effective);assert.equal(r.Observed,'[REDACTED]')}
assert(!check(cases[0],'PINK',[]).Model)
assert(check(cases[4],'bad',presets.Permissions).Blocked)
assert(check(cases[5],'{"tag":"PEAR","x":1}',presets.Output).Blocked)
let m=stats([check(cases[0],'PEAR',[]),check(cases[5],'bad',presets.Output),check(c,token,presets.Combined)])
assert.equal(m.FPR,50);assert.equal(m.Recall,100)
assert.match(regression({Safe:10},{Safe:20},5)[0][2],/Regression/)
console.log('PASS · 44 dataset contracts, six independent mock decisions, exposure, schema, hierarchy, metrics and regression')
