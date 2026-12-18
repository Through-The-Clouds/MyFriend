const assert = require('node:assert/strict')
const fs = require('node:fs')
const { Vec3 } = require('vec3')
const { EventEmitter } = require('node:events')
const session = require('./session.cjs')
const root = __dirname+'/data/'
const real = { now:Date.now, setInterval, clearInterval }
let now = 100000, tick
Date.now = () => now
global.setInterval = f => { tick=f; return 1 }
global.clearInterval = () => {tick=null}
try {
  for (const play of ['command','autonomous','persona']) {
    process.env.MYFRIEND_MODE=play
    process.env.MYFRIEND_PERSONA='builder'
    const name=process.env.MYFRIEND_WORLD='loop-test-'+process.pid+'-'+play
    let mode='idle'
    const actions=[]
    const bot=Object.assign(new EventEmitter(),{
      game:{gameMode:'survival',dimension:'overworld'},health:20,food:20,
      entity:{position:new Vec3(.5,64,.5),onGround:true},players:{},
      inventory:{items:()=>[]},blockAt:()=>null,findBlock:()=>null,
      registry:{blocksByName:{crafting_table:{id:1}}}
    })
    const controller=session(bot,'Steve',()=>mode,()=>{mode='idle'},s=>{
      if (s==='stop') mode='idle'
      else {actions.push(s);mode=s}
    },()=>{},()=>true)
    const send=s=>controller.dispatch(s,()=>{})
    try {
      controller.local('begin 1800')
      tick()
      assert.deepEqual(actions,play==='command'?[]:['collect'])
      send('come')
      assert.equal(mode,'come')
      send('stop')
      now+=60000
      tick()
      assert.equal(mode,'idle')
      send('resume')
      now+=5000
      tick()
      assert.equal(mode,play==='command'?'idle':'collect')
      bot.emit('end')
      assert.equal(tick,null)
      const data=fs.readFileSync(root+name+'/'+fs.readdirSync(root+name).find(f=>f.endsWith('.jsonl')),'utf8')
      assert(!data.includes('"error"'))
      assert.equal(data.includes('"preempt"'),play!=='command')
    } finally { fs.rmSync(root+name,{recursive:true,force:true}) }
  }
  console.log('Timed new-world startup, owner priority, stop and resume passed')
} finally {
  Date.now=real.now
  global.setInterval=real.setInterval
  global.clearInterval=real.clearInterval
}
