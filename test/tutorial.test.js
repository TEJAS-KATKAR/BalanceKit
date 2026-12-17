const test=require('node:test')
const assert=require('node:assert/strict')
const {spawnSync}=require('node:child_process')
const path=require('node:path')
const sim=require('../scenario')
const baseline=require('../examples/tutorial.json')
const corrected=require('../examples/tutorial-fixed.json')

test('flat-price tutorial exposes the opening wait and fixes it with starter coins',()=>{
  assert.ok(baseline.nodes.every(n=>n.cost===120))
  assert.deepEqual(corrected,{
    ...baseline,currencies:[{...baseline.currencies[0],initial:40}]
  })
  for(const [project,waits,total,pass] of [
    [baseline,[60,30,15],105,false],
    [corrected,[40,30,15],85,true]
  ]){
    const report=sim.run(project)
    assert.equal(report.completion,1)
    assert.deepEqual(report.nodes.map(n=>[n.id,n.p90]),
      [['bench',waits[0]],['tools',waits[1]],['lamp',waits[2]]])
    assert.ok(report.nodes.slice(1).every(n=>n.p90<report.nodes[0].p90))
    assert.equal(report.finish.p90,total)
    assert.deepEqual(report.checks.map(c=>c.pass),[true,pass,pass])
    assert.equal(report.pass,pass)
  }
})

test('tutorial check reports regression exit 1 and corrected exit 0',()=>{
  for(const [file,expected] of [['tutorial.json',1],['tutorial-fixed.json',0]]){
    const r=spawnSync(process.execPath,['cli.js','check','examples/'+file],{
      cwd:path.join(__dirname,'..'),encoding:'utf8'
    })
    assert.equal(r.status,expected,r.stderr)
    if(expected)assert.match(r.stdout,/FAIL bench P90 time/)
    else assert.match(r.stdout,/All checks passed/)
  }
})
