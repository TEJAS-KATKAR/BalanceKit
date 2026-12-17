const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {execFileSync}=require('node:child_process')
const vm=require('node:vm')
const root=path.resolve(__dirname,'..')
test('offline samples match the versioned examples',()=>{
  require('../samples')
  for(const name of ['harbor','mill','builds','summit','foundry','gacha','roguelite'])assert.deepEqual(globalThis.samples[name],require('../examples/'+name+'.json'))
})
test('offline bundle includes editor assets, no remote fonts or linked scripts',t=>{
  const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'balancekit-'))
  const out=path.join(tmp,'app.html')
  t.after(()=>{fs.unlinkSync(out);fs.rmdirSync(tmp)})
  execFileSync(process.execPath,[path.join(root,'bundle.js'),out])
  const html=fs.readFileSync(out,'utf8')
  assert.doesNotMatch(html,/<script src=|<link rel="stylesheet"|@import/)
  for(const file of ['studio.js','core.js','scenario.js','app.js','editor.js','samples.js','exchange.js','ui.js','studio.css','style.css'])
    assert.ok(html.includes(fs.readFileSync(path.join(root,file),'utf8')),file)
})
test('Connect agent copy buttons announce success and fall back to selection',async()=>{
  const src=fs.readFileSync(path.join(root,'app.js'),'utf8')
  const fn=src.match(/^async function copyField\([\s\S]*?^}/m)
  assert.ok(fn,'copyField not found in app.js')
  assert.match(src,/<p id="copyStatus" role="status"><\/p>/)
  const run=(writeText)=>{
    const els={command:{value:'npx -y --package=balancekit balancekit-mcp',selected:false,select(){this.selected=true}},copyStatus:{textContent:''}}
    const copy=vm.runInNewContext(fn[0]+'\ncopyField',{$:id=>els[id],navigator:{clipboard:{writeText}}})
    return {els,copy}
  }
  let copied=null
  const ok=run(async v=>{copied=v})
  await ok.copy('command','Setup command')
  assert.equal(copied,'npx -y --package=balancekit balancekit-mcp')
  assert.equal(ok.els.copyStatus.textContent,'Setup command copied.')
  assert.equal(ok.els.command.selected,false)
  const blocked=run(async()=>{throw new Error('denied')})
  await blocked.copy('command','Setup command')
  assert.equal(blocked.els.command.selected,true)
  assert.equal(blocked.els.copyStatus.textContent,'Clipboard access is blocked. Setup command is selected; copy it manually.')
})
