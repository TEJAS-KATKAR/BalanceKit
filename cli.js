#!/usr/bin/env node
const argv=process.argv.slice(2)
const json=argv.includes('--json')
const [action,file,...args]=argv.filter(a=>a!=='--json')
try {
  const usage='Usage: balancekit [--json] run|check|compare|optimize|inspect|loot|combat|find|export <config.json> [candidate.json | player ID | node ID [builds.json] | node field min max steps | outcome [profile] [node]]\n       balancekit mcp'
  if(action==='--help'||action==='-h'){console.log(usage);process.exit(0)}
  if(action==='--version'){console.log(require('./package.json').version);process.exit(0)}
  // MCP Registry clients start the package's default command.
  if(action==='mcp')return require('./mcp')
  if(!['run','check','compare','optimize','inspect','loot','combat','find','export'].includes(action)||!file)
    throw Error(usage)
  const read=path=>JSON.parse(require('node:fs').readFileSync(path,'utf8').replace(/^\uFEFF/,''))
  const input=read(file)
  const bk=input?.version===1?require('./scenario'):require('./core')
  const [node,field,min,max,steps]=args
  const grid={node,field,min:Number(min),max:Number(max),steps:Number(steps)}
  if(['loot','combat','find','compare'].includes(action)&&!bk.loot)throw Error(action+' requires a scenario project')
  if(action==='compare'&&!node)throw Error('Supply both baseline and candidate scenarios')
  const result=action==='compare'?bk.compare(input,read(node))
    :action==='export'?require('./exchange').encode(input)
    :action==='find'?bk.findPlayers(input,{outcome:node,profile:field,node:min})
    :action==='combat'?bk.combat(input,node,field?read(field):[])
    :action==='loot'?bk.loot(input,node)
    :action==='inspect'?bk.inspect(input,Number(args[0]))
    :action==='optimize'?bk.optimize(input,grid):bk.run(input)
  if(action==='check'&&!json){
    const failures=require('./scenario').failures(result)
    if(result.pass)console.log('All checks passed.')
    else for(const {message} of failures)console.log('FAIL '+message)
  }else console.log(JSON.stringify(result,null,2))
  if(['check','compare','optimize'].includes(action)&&!(result.report??result).pass) process.exitCode=1
} catch(e) { console.error(e.message); process.exitCode=2 }
