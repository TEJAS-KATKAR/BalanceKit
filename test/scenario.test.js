const test=require('node:test')
const assert=require('node:assert/strict')
const sim=require('../scenario')
const sample=require('../examples/harbor.json')
const make=(nodes,changes={})=>({
  version:1,title:'Fixture',seed:42,players:100,start:nodes[0].id,
  profiles:[{name:'One',weight:1,activity:1,skill:1,patience:500}],
  currencies:[{name:'Gold',initial:0,rate:2},{name:'Pearls',initial:1,rate:1}],
  nodes,checks:[{metric:'completion',min:1}],...changes
})
const buy={id:'shop',type:'upgrade',currency:'Gold',cost:20,multiplier:2}
const encounter={id:'reef',type:'combat',health:12,power:3,enemyHealth:10,enemyPower:4,
  critical:0,interval:1,reward:50,currency:'Gold'}
const loot={id:'chest',type:'loot',pulls:4,pity:3,items:[
  {name:'Sand',currency:'Gold',weight:100,value:1},
  {name:'Moon',currency:'Pearls',weight:0,value:10}
]}
test('multi-currency ledger reconciles spending, capped offline income and prestige',()=>{
  const s=make([{...buy,next:'rest'},{id:'rest',type:'offline',duration:50,cap:10,efficiency:0.5,next:'reset'},
    {id:'reset',type:'prestige',currency:'Gold',cost:20,multiplier:3,next:'shop2'},{...buy,id:'shop2',cost:30}])
  const trace=sim.inspect(s,1)
  assert.deepEqual(trace.events.map(e=>e.seconds),[10,50,0,5])
  assert.equal(trace.events[1].wallet.Pearls,16)
  // Prestige triples both rates. After reset, Pearls start at 1 and earn 3/s for 5 s.
  assert.deepEqual(trace.wallet,{Gold:0,Pearls:16})
  const r=sim.run(s)
  for(const [k,v] of Object.entries(r.ledger))assert.equal(v.initial+v.earned-v.spent-v.reset,v.end,k)
  assert.equal(r.ledger.Pearls.reset,15)
})
test('combat resolves player-first ties and routes losses',()=>{
  const loss=make([{...encounter,fail:'retry'}, {...buy,id:'retry'}])
  assert.equal(sim.inspect(loss,1).events[0].rounds,3)
  assert.equal(sim.run(loss).nodes[0].success,0)
  assert.equal(sim.run(loss).nodes[1].visits,100)
  const win=make([{...encounter,power:4}])
  assert.equal(sim.inspect(win,1).wallet.Gold,50)
  assert.equal(sim.run(win).completion,1)
  assert.equal(sim.run(make([encounter])).completion,0)
})
test('pity awards the last item and resets the streak',()=>{
  const trace=sim.inspect(make([loot]),1)
  assert.deepEqual(trace.events[0].drops,[3,1])
  assert.equal(trace.wallet.Pearls,11)
  assert.deepEqual(sim.run(make([loot])).nodes[0].drops,[300,100])
})
test('stall and abandonment are observed and never masquerade as a fast finish',()=>{
  const s=make([{...buy,cost:2000}])
  const report=sim.run(s)
  assert.equal(report.finish,null)
  assert.equal(report.pass,false)
  assert.equal(report.outcomes.abandoned,100)
  s.currencies[0].rate=0
  assert.equal(sim.inspect(s,1).outcome,'blocked')
})
test('graph validation rejects cycles, unreachable nodes and excess work',()=>{
  for(const nodes of [[{...buy,next:'shop'}],[buy,loot],[{...buy,next:'bad'}],[{...buy,cost:NaN}],[{...buy,id:'__proto__'}]])
    assert.throws(()=>sim.run(make(nodes)))
  assert.throws(()=>sim.run(make([{...loot,pulls:1000000}])))
  assert.throws(()=>sim.run(make([buy],{checks:[{metric:'completin',min:0.9}]})))
})
test('optimizer searches the grid and verifies all checks without modifying input',()=>{
  const s=make([buy],{checks:[{metric:'p90',node:'shop',max:6}]})
  const result=sim.optimize(s,{node:'shop',field:'cost',min:8,max:20,steps:7})
  assert.equal(result.value,12)
  assert.equal(result.report.pass,true)
  assert.equal(s.nodes[0].cost,20)
})
test('the playable case reproduces profile counts, outcomes and traces',()=>{
  const a=sim.run(sample)
  assert.deepEqual(a,sim.run(sample))
  const traces=Array.from({length:sample.players},(_,i)=>sim.inspect(sample,i+1))
  assert.equal(a.completion,traces.filter(t=>t.outcome==='finished').length/sample.players)
  for(const p of a.profiles)assert.equal(p.players,traces.filter(t=>t.profile===p.name).length)
  assert.ok(a.nodes.some(n=>n.success>0&&n.success<1))
})
test('wrong node IDs list the valid nodes of the required type',()=>{
  assert.throws(()=>sim.loot(sample,'nope'),{message:'Expected a loot node. Available: cache'})
  assert.throws(()=>sim.combat(sample,'nope'),{message:'Expected a combat node. Available: reef'})
  assert.throws(()=>sim.combat(sample,'cache'),{message:'Expected a combat node. Available: reef'})
})
