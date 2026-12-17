const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const {spawnSync}=require('node:child_process')
const root=path.resolve(__dirname,'..')
const cli=path.join(root,'cli.js')
const run=(args,cwd)=>spawnSync(process.execPath,[cli,...args],{encoding:'utf8',cwd})

test('example prints a built-in scenario as JSON',()=>{
  const r=run(['example','harbor'])
  assert.equal(r.status,0,r.stderr)
  assert.deepEqual(JSON.parse(r.stdout),require('../examples/harbor.json'))
})

test('example with no name lists the scenario examples only',()=>{
  const r=run(['example'])
  assert.equal(r.status,0,r.stderr)
  const names=r.stdout.trim().split('\n')
  for(const name of ['harbor','mill','gacha','roguelite','foundry','summit'])assert.ok(names.includes(name),name)
  for(const notExample of ['builds','quarry','tuned'])assert.ok(!names.includes(notExample),notExample)
})

test('example output is a file check can read',t=>{
  const printed=run(['example','mill'])
  assert.equal(printed.status,0,printed.stderr)
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'balancekit-'))
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}))
  const file=path.join(tmp,'mill.json')
  fs.writeFileSync(file,printed.stdout)
  const checked=run(['check',file])
  assert.equal(checked.status,0,checked.stderr)
  assert.match(checked.stdout,/All checks passed\./)
})

test('example rejects an unknown name and exits 2',()=>{
  const r=run(['example','nope'])
  assert.equal(r.status,2)
  assert.match(r.stderr,/Unknown example "nope"/)
  assert.match(r.stderr,/harbor/)
})

test('help lists every supported command on its own line',()=>{
  const r=run(['--help'])
  assert.equal(r.status,0,r.stderr)
  const lines=r.stdout.split('\n')
  for(const name of ['run','check','compare','optimize','inspect','loot','combat','find','export','mcp','example','--json','--version']){
    assert.ok(lines.some(line=>line.startsWith('  '+name+' ')),name)
  }
})

test('help explains exit codes 0, 1 and 2',()=>{
  const r=run(['--help'])
  assert.equal(r.status,0,r.stderr)
  assert.match(r.stdout,/Exit codes:/)
  for(const code of ['0','1','2'])assert.match(r.stdout,new RegExp('^  '+code+'  ','m'),code)
})

test('example never reads outside examples/',()=>{
  for(const name of ['../package','..%2fpackage','/etc/passwd','harbor.json']){
    const r=run(['example',name])
    assert.equal(r.status,2,name)
    assert.match(r.stderr,/Available examples:/,name)
  }
})

test('check names the invalid JSON file exactly as typed',t=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'balancekit-'))
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}))
  fs.writeFileSync(path.join(tmp,'broken.json'),'{')
  const r=run(['check','./broken.json'],tmp)
  let parserMessage
  try{JSON.parse('{')}catch(e){parserMessage=e.message}
  assert.equal(r.status,2)
  assert.equal(r.stderr.trim(),'./broken.json: '+parserMessage)
})

test('check names the missing file and exits 2',t=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'balancekit-'))
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}))
  const r=run(['check','nope.json'],tmp)
  assert.equal(r.status,2)
  assert.equal(r.stderr.trim(),"Can't find nope.json")
})

test('compare names the second file when its JSON is broken',t=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'balancekit-'))
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}))
  fs.copyFileSync(path.join(root,'examples','mill.json'),path.join(tmp,'baseline.json'))
  fs.writeFileSync(path.join(tmp,'broken candidate.json'),'{')
  const r=run(['compare','baseline.json','broken candidate.json'],tmp)
  assert.equal(r.status,2)
  assert.match(r.stderr,/^broken candidate\.json: .+/)
})

test('check reads a UTF-16LE file with FF FE header',t=>{
  const printed=run(['example','mill'])
  assert.equal(printed.status,0,printed.stderr)
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'balancekit-'))
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}))
  const file=path.join(tmp,'mill-utf16.json')
  const utf16WithBom=Buffer.concat([Buffer.from([0xff,0xfe]),Buffer.from(printed.stdout,'utf16le')])
  fs.writeFileSync(file,utf16WithBom)
  const checked=run(['check',file])
  assert.equal(checked.status,0,checked.stderr)
  assert.match(checked.stdout,/All checks passed\./)
})

test('check reads UTF-8 files with and without BOM',t=>{
  const printed=run(['example','mill'])
  assert.equal(printed.status,0,printed.stderr)
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'balancekit-'))
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}))
  const noBomFile=path.join(tmp,'mill-utf8.json')
  const bomFile=path.join(tmp,'mill-utf8-bom.json')
  fs.writeFileSync(noBomFile,printed.stdout,'utf8')
  fs.writeFileSync(bomFile,'\uFEFF'+printed.stdout,'utf8')
  for(const f of [noBomFile,bomFile]){
    const checked=run(['check',f])
    assert.equal(checked.status,0,checked.stderr)
    assert.match(checked.stdout,/All checks passed\./)
  }
})

test('check names broken JSON in UTF-16LE and exits 2',t=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'balancekit-'))
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}))
  const brokenName='broken-utf16.json'
  const file=path.join(tmp,brokenName)
  const brokenUtf16=Buffer.concat([Buffer.from([0xff,0xfe]),Buffer.from('{','utf16le')])
  fs.writeFileSync(file,brokenUtf16)
  const r=run(['check',brokenName],tmp)
  let parserMessage
  try{JSON.parse('{')}catch(e){parserMessage=e.message}
  assert.equal(r.status,2)
  assert.equal(r.stderr.trim(),brokenName+': '+parserMessage)
})