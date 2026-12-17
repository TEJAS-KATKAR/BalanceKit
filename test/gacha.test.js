const test=require('node:test')
const assert=require('node:assert/strict')
const sim=require('../scenario')
const project=require('../examples/gacha.json')

function withPity(pity){
  const s=structuredClone(project)
  s.nodes[1].pity=pity
  return s
}

test('pity guarantees the featured character within ten pulls',()=>{
  const r=sim.loot(withPity(10),'banner')
  const lumen=r.items[2]
  assert.equal(lumen.atLeastOne,1)
  assert.equal(r.forced>0,true)
})

test('without pity the featured chance matches the binomial solution',()=>{
  const r=sim.loot(withPity(0),'banner')
  const p=project.nodes[1].items[2].weight/100
  assert.ok(Math.abs(r.items[2].atLeastOne-(1-(1-p)**10))<1e-9)
  assert.equal(r.forced,0)
})

test('seeded run shows pity raises the featured share from about 40% to every player',()=>{
  const withGuarantee=sim.run(withPity(10)).nodes[1]
  const without=sim.run(withPity(0)).nodes[1]
  assert.equal(withGuarantee.hits[2]/withGuarantee.visits,1)
  const share=without.hits[2]/without.visits
  assert.ok(Math.abs(share-(1-0.95**10))<0.05,'share '+share)
})

test('saving time P90 is reported for the save node',()=>{
  const report=sim.run(project)
  const save=report.nodes[0]
  assert.ok(save.p90>0)
  assert.ok(save.p90<1200)
  assert.equal(report.pass,true)
})
