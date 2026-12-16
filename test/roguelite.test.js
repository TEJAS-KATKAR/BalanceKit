const test=require('node:test')
const assert=require('node:assert/strict')
const sim=require('../scenario')
const roguelite=require('../examples/roguelite.json')
const node=(report,id)=>report.nodes.find(n=>n.id===id)

test('roguelite example passes its checks with the fixed seed',()=>{
  assert.equal(roguelite.seed,4242)
  const r=sim.run(roguelite)
  assert.equal(r.pass,true)
  assert.equal(r.completion,0.758)
  assert.equal(node(r,'skirmish').success,0.813)
  assert.equal(node(r,'boss').reach,0.813)
  assert.equal(Number(node(r,'boss').success.toFixed(4)),0.9323)
  assert.equal(node(r,'relic').reach,0.478)
})

test('a tougher boss fails the boss success and completion checks',()=>{
  const hard=structuredClone(roguelite)
  node(hard,'boss').enemyHealth=110
  const r=sim.run(hard)
  assert.equal(r.pass,false)
  assert.equal(r.completion,0.268)
  assert.equal(Number(node(r,'boss').success.toFixed(4)),0.3296)
  assert.deepEqual(r.checks.filter(c=>!c.pass).map(c=>c.metric).sort(),['completion','success'])
})
