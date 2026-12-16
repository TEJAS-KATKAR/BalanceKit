const test=require('node:test')
const assert=require('node:assert/strict')
const path=require('node:path')
const {spawnSync}=require('node:child_process')
const pkg=require('../package.json')
const server=require('../server.json')
const root=path.join(__dirname,'..')
test('MCP Registry entry matches the npm package',()=>{
  const [npm]=server.packages
  assert.equal(server.name,pkg.mcpName)
  assert.equal(server.version,pkg.version)
  assert.equal(npm.identifier,pkg.name)
  assert.equal(npm.version,pkg.version)
  assert.ok(server.description.length<=100)
})
test('the registry launch command starts the MCP server',()=>{
  const args=server.packages[0].packageArguments.map(a=>a.value)
  const input=['initialize','tools/list'].map((method,id)=>JSON.stringify({jsonrpc:'2.0',id,method})).join('\n')+'\n'
  const proc=spawnSync(process.execPath,[pkg.bin[pkg.name],...args],{cwd:root,input,encoding:'utf8'})
  assert.equal(proc.status,0,proc.stderr)
  const [init,list]=proc.stdout.trim().split('\n').map(s=>JSON.parse(s).result)
  assert.deepEqual(init.serverInfo,{name:pkg.name,version:pkg.version})
  assert.equal(list.tools.length,13)
})
