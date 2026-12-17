'use strict'
const $=id=>document.getElementById(id)
const bk=BalanceKit
let current=bk.run(), baseline=current
const time=Scenario.duration,seconds=time
const groups=[
  ['Simulation',{players:'Players',seed:'Random seed',stages:'Upgrades',target:'P90 limit (sec)'}],
  ['Progression',{income:'Coins / second',price:'Base price',growth:'Price growth ×',boost:'Income growth ×'}],
  ['Price spike',{wall:'Spike level',surcharge:'Price multiplier ×'}]
]
function dialog(title,content){
  $('heading').textContent=title
  $('body').innerHTML=content
  document.querySelector('dialog').showModal()
}
$('close').onclick=()=>document.querySelector('dialog').close()
function warning(err){
  dialog('Check your configuration','<p id="message"></p>')
  $('message').textContent=err.message
}
for(const [name,fields] of groups){
  $('fields').insertAdjacentHTML('beforeend','<h3>'+name+'</h3>')
  for(const [key,label] of Object.entries(fields)){
    const [lo,hi]=bk.bounds[key]
    $('fields').insertAdjacentHTML('beforeend','<label>'+label+'<input id="'+key+'" min="'+lo+'" max="'+hi+'" step="'+(bk.integers.includes(key)?1:0.01)+'" type="number"></label>')
    $(key).onchange=()=>{
      const next={...current.config,[key]:$(key).valueAsNumber}
      if(key==='stages')next.wall=Math.min(next.stages,next.wall)
      try{current=bk.run(next)}catch(e){warning(e)}
      render()
    }
  }
}
function graph(){
  const w=$('graph').clientWidth
  if(!w)return
  const h=w<490?218:Math.min(510,Math.max(275,window.innerHeight*.42))
  const p=$('percentile').value, c=current.config
  const n=Math.max(c.stages,baseline.config.stages)
  const max=Math.max(c.target,...[...current.levels,...baseline.levels].map(l=>l[p]))
  const unit=10**Math.floor(Math.log10(max/4))
  const top=Math.ceil(max/unit)*unit
  const x=i=>72+(w-86)*(i-1)/(n-1), y=s=>h-32-(h-52)*s/top
  const path=r=>r.levels.map(l=>x(l.level)+','+y(l[p])).join(' ')
  const label=(a,b,v,anchor='middle')=>'<text x="'+a+'" y="'+b+'" text-anchor="'+anchor+'" fill="var(--muted)" font-size="11">'+v+'</text>'
  let svg='<defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="var(--blue)" stop-opacity=".28"/><stop offset="1" stop-color="var(--blue)" stop-opacity=".015"/></linearGradient></defs>'
  for(let i=0;i<=4;i++){
    const v=i*top/4
    svg+=label(63,y(v)+4,time(v),'end')+
      '<path stroke="var(--line)" d="M72 '+y(v)+'H'+(w-14)+'"/>'
  }
  svg+='<path d="M72 '+y(c.target)+'H'+(w-14)+'" stroke="var(--bad)" stroke-dasharray="5 5"/>'
  svg+='<polyline fill="none" stroke="var(--purple)" stroke-dasharray="6 5" stroke-width="2.5" points="'+path(baseline)+'"/>'
  svg+='<polygon fill="url(#fade)" points="72,'+y(0)+' '+path(current)+' '+x(c.stages)+','+y(0)+'"/>'
  svg+='<polyline stroke="var(--blue)" stroke-width="3" stroke-linejoin="round" fill="none" points="'+path(current)+'"/>'
  for(let i=1;i<=n;i++){
    if((i-1)%Math.ceil(24*n/(w-86))===0)svg+=label(x(i),h-10,i)
    const l=current.levels[i-1]
    if(!l)continue
    const color=l[p]>c.target?'var(--bad)':'var(--blue)'
    svg+='<circle cx="'+x(i)+'" cy="'+y(l[p])+'" r="5" stroke="'+color+'" stroke-width="2.5" fill="var(--surface)"/>'
    if(l.level===current.worst.level && p==='p90')svg+='<circle cx="'+x(i)+'" cy="'+y(l[p])+'" r="11" fill="'+color+'" opacity=".18"/>'
  }
  $('graph').innerHTML='<svg height="'+h+'" role="img" aria-label="Upgrade wait in seconds by level. Exact P90 values in Balance tests.">'+svg+'</svg>'
  function detail(level){
    const wait=r=>r.levels[level-1]?seconds(r.levels[level-1][p]):'—'
    $('hover').textContent='Level '+level+'   ·   Current '+wait(current)+'   /   Baseline '+wait(baseline)
  }
  $('graph').onpointermove=e=>detail(Math.max(1,Math.min(n,1+Math.round((e.clientX-$('graph').getBoundingClientRect().left-72)*(n-1)/(w-86)))))
  $('graph').onpointerleave=()=>detail(current.worst.level)
  detail(current.worst.level)
}
function table(head,rows,rowHeader=false){
  return '<table><thead><tr>'+head.map(v=>'<th scope="col">'+v+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map(row=>'<tr>'+row.map((v,i)=>rowHeader&&i===0?'<th scope="row">'+v+'</th>':'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
}
function waitTable(){
  const percentiles=['p10','p50','p90']
  const values=run=>run.levels.map(level=>percentiles.map(p=>seconds(level[p])))
  const currentValues=values(current),baselineValues=values(baseline)
  const count=Math.max(currentValues.length,baselineValues.length)
  const rows=Array.from({length:count},(_,i)=>[
    i+1,
    ...(currentValues[i]||['—','—','—']),
    ...(baselineValues[i]||['—','—','—']),
    time(current.config.target)
  ])
  $('graphValues').innerHTML=table(
    ['Level','Current P10','Current P50','Current P90','Baseline P10','Baseline P50','Baseline P90','Limit'],
    rows,
    true
  ).replace('<table>','<table><caption>Wait times by upgrade level</caption>')
}
function selectedReplay(){
  const c=current.config, el=$('player')
  el.max=c.players
  el.value=Math.min(c.players,Math.max(1,Math.floor(Number(el.value)||1)))
  const player=Number(el.value)
  return {player,events:bk.inspect(c,player)}
}
function replayCsv(events){
  return ['Level,Cost,Coins/s,Wait (seconds),Elapsed (seconds)',...events.map(e=>
    [e.level,e.cost,e.rate,e.wait,e.elapsed].join(','))].join('\r\n')+'\r\n'
}
function downloadReplay(){
  const {player,events}=selectedReplay()
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([replayCsv(events)],{type:'text/csv;charset=utf-8'}))
  link.download='quarry-player-'+player+'-replay.csv'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),2000)
}
function replay(){
  const {events}=selectedReplay()
  $('journey').innerHTML=table(['Level','Cost','Coins/s','Wait','Elapsed'],events.map(e=>
    [e.level,e.cost,Number(e.rate.toPrecision(4)),'<span class="'+(e.wait>current.config.target?'bad':'')+'">'+time(e.wait)+'</span>',time(e.elapsed)]))
}
function render(){
  const {config:c,pass,failed,worst,finish,stalled}=current
  for(const k of Object.keys(c))$(k).value=c[k]
  $('metrics').innerHTML=[
    ['Median finish',time(finish.p50),'All '+c.stages+' upgrades',''],
    ['Peak P90 wait',time(worst.p90),'Level '+worst.level,pass?'good':'bad'],
    ['Over limit',Number((100*stalled/c.players).toFixed(2))+'%',stalled.toLocaleString('en')+' of '+c.players.toLocaleString('en')+' players','']
  ].map(([a,b,d,cl])=>'<div><label>'+a+'</label><strong class="'+cl+'">'+b+'</strong><small>'+d+'</small></div>').join('')
  $('finding').innerHTML=pass?
    '<span class="icon ok">✓</span><div><h2>All levels meet the P90 target</h2><p>'+stalled+' individual players still wait longer than '+time(c.target)+' at least once.</p></div>':
    '<span class="icon">!</span><div><h2>Bottleneck at level '+worst.level+'</h2><p>P90 wait exceeds your '+time(c.target)+' limit by '+seconds(worst.p90-c.target)+'. '+(failed.includes(c.wall)&&c.surcharge>1?'Try Optimize to tune the spike price.':'Try lowering price growth or increasing income.')+'</p></div>'
  $('pass').textContent=(c.stages-failed.length)+' / '+c.stages+' passed'
  $('tests').innerHTML=table(['Level','P90','Limit','Result'],current.levels.map(l=>[l.level,seconds(l.p90),time(c.target),l.p90>c.target?'<span class="bad">Fail</span>':'<span class="good">Pass</span>']))
  waitTable()
  replay()
  graph()
}
$('percentile').onchange=graph
$('player').onchange=replay
$('replayCsv').onclick=downloadReplay
window.onresize=graph
for(const btn of document.querySelectorAll('[data-tab]'))btn.onclick=()=>{
  for(const other of document.querySelectorAll('[data-tab]')){
    $(other.dataset.tab).hidden=other!==btn
    other.classList.toggle('active',other===btn)
    other.setAttribute('aria-pressed',String(other===btn))
  }
  graph()
}
$('baseline').onclick=()=>{baseline=current;render()}
$('reset').onclick=()=>{current=baseline;render()}
$('tune').onclick=()=>{
  const {after,before,result:r,pass,validation}=bk.optimize(current.config)
  dialog('Optimize the spike price','<p>Level '+r.config.wall+' · Keep the highest multiplier on a 0.01 grid that meets the limit, down to 1×. Other settings stay fixed.</p>'+
    table(['Metric','Current','Proposed'],[['Multiplier',before+'×',after+'×'],['Peak P90',seconds(current.worst.p90),seconds(r.worst.p90)],['Median finish',time(current.finish.p50),time(r.finish.p50)],['Failed levels',current.failed.length,r.failed.length]])+
    '<p>'+(pass?'All 32 seeds passed with 5% headroom at the spike. Worst spike P90 '+seconds(validation.worstSpike)+'.':validation.failedSeeds.length+' of 32 seeds failed. No robust fix on this grid.')+'</p>'+
    (pass&&after!==before?'<button class="primary" id="apply">Apply changes</button>':'<p>No further reduction on this grid.</p>'))
  if($('apply'))$('apply').onclick=()=>{const previous=current.worst.p90
    current=r;render();$('close').click()
    $('finding').querySelector('div').insertAdjacentHTML('beforeend','<p>Multiplier '+before+'× → '+after+'× · Peak P90 '+time(previous)+' → '+time(r.worst.p90)+'</p>')}
}
$('import').onclick=()=>$('file').click()
$('file').onchange=async()=>{
  const f=$('file').files[0]
  if(!f)return
  try{
    if(f.size>65536)throw Error('Use a configuration file under 64 KiB.')
    current=baseline=bk.run(JSON.parse(await f.text()))
    render()
  }catch(e){warning(e)}
  $('file').value=''
}
$('export').onclick=()=>{
  dialog('Export run','<p>Save a reproducible config, comparison card, complete report, or data-only Luau module.</p><button id="json">Config JSON</button><button id="card">Share card PNG</button><button id="report">Report JSON</button><button id="luau">Luau table</button>')
  $('card').onclick=shareCard
  for(const k of ['json','report','luau'])$(k).onclick=()=>{
    const data=k==='luau'?'return {\n'+Object.entries(current.config).map(([a,b])=>'    '+a+' = '+b+',').join('\n')+'\n}':JSON.stringify(k==='json'?current.config:{current,baseline},null,2)
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([data],{type:'text/plain'}))
    link.download=k==='luau'?'Quarry.luau':k==='json'?'quarry.json':'quarry-report.json'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),2000)
  }
}
$('about').onclick=()=>dialog('How Crystal Quarry works','<p>Players earn coins and buy upgrades immediately. Every purchase increases income. One level has an extra price multiplier.</p><p>Each simulated player has a seeded activity factor (60–120%) and a per-level variation (85–115%). Everyone finishes. These are model assumptions, not live analytics.</p><p>The P90 test passes if at least 90% of players finish that upgrade within the limit. Over limit counts anyone who exceeded it at least once.</p><p>Edit values to rerun. Reset restores your baseline. Import replaces both runs. Optimize previews one change. Export your config before closing this page.</p>')
$('agents').onclick=()=>{
  dialog('Connect an agent','<p>With Node.js 20+, run this command in a terminal. On Windows, put <code>cmd /c</code> before <code>npx</code>. For another client, use it as the stdio server command.</p><select id="client" aria-label="Agent"><option>Codex</option><option>Claude Code</option><option>Other MCP client</option></select><p><textarea readonly id="command" rows="3" aria-label="Setup command"></textarea><br><button type="button" id="copyCommand">Copy setup command</button></p><p>After setup, copy this prompt into your agent. Only share data you want the provider to receive.</p><textarea readonly id="prompt" rows="6" aria-label="Example prompt"></textarea><br><button type="button" id="copyPrompt">Copy prompt</button><p id="copyStatus" role="status"></p><p>The tools compute results from the supplied config. Your browser session stays separate.</p>')
  $('client').onchange=()=>$('command').value=['codex mcp add balancekit -- ','claude mcp add --transport stdio balancekit -- ',''][$('client').selectedIndex]+'npx -y --package=balancekit balancekit-mcp'
  $('client').onchange()
  $('prompt').value='Use BalanceKit run_simulation and optimize_parameters with this config. Explain the worst level and compare before and after. '+JSON.stringify(current.config)
  for(const k of ['command','prompt'])$(k).onclick=()=>$(k).select()
  for(const [k,label] of [['command','Setup command'],['prompt','Prompt']])$('copy'+(k==='command'?'Command':'Prompt')).onclick=()=>copyField(k,label)
}
async function copyField(k,label){
  const field=$(k)
  try{
    await navigator.clipboard.writeText(field.value)
    $('copyStatus').textContent=label+' copied.'
  }catch{
    field.select()
    $('copyStatus').textContent='Clipboard access is blocked. '+label+' is selected; copy it manually.'
  }
}
function shareCard(){
  const canvas=document.createElement('canvas')
  canvas.width=1200
  canvas.height=630
  const ctx=canvas.getContext('2d')
  const mint='#8fafff',purple='#c1a2ff',white='#f4f7ff',gray='#b8bfc9'
  ctx.fillStyle='#10161f'
  ctx.fillRect(0,0,1200,630)
  function write(value,x,y,size,color){
    ctx.fillStyle=color
    ctx.font='bold '+size+'px Arial'
    ctx.fillText(value,x,y)
  }
  write('BalanceKit   /   CRYSTAL QUARRY',65,70,24,mint)
  write('How long do players wait for an upgrade?',65,150,49,white)
  write('Peak P90 wait   ·   '+seconds(baseline.worst.p90)+'   →   '+seconds(current.worst.p90),65,228,39,white)
  const max=Math.max(current.worst.p90,baseline.worst.p90)
  const n=Math.max(current.config.stages,baseline.config.stages)
  for(const [run,color] of [[baseline,purple],[current,mint]]){
    ctx.strokeStyle=color
    ctx.lineWidth=6
    ctx.setLineDash(run===baseline?[14,10]:[])
    ctx.beginPath()
    for(const l of run.levels){
      const x=75+1040*(l.level-1)/(n-1),y=492-l.p90*202/max
      ctx.lineTo(x,y)
      ctx.fillStyle=color
      ctx.fillRect(x-5,y-5,10,10)
      if(run===baseline || l.level>baseline.config.stages)write(l.level,x-8,526,19,gray)
    }
    ctx.stroke()
  }
  write('Baseline',65,588,23,purple)
  write('Current',195,588,23,mint)
  write('Simulated players   ·   '+baseline.config.players+' vs '+current.config.players,660,588,22,gray)
  const link=document.createElement('a')
  link.href=canvas.toDataURL()
  link.download='balancekit-comparison.png'
  link.click()
}
render()
