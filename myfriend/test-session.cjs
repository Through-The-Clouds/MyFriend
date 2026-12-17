const assert=require('node:assert/strict')
const {EventEmitter}=require('node:events')
const fs=require('node:fs')
const bot=Object.assign(new EventEmitter(),{
 game:{gameMode:'creative'},entity:{position:{toArray:()=>[1,2,3]}},
 inventory:{items:()=>[]},health:20,food:20
})
process.env.MYFRIEND_WORLD='test-session-'+process.pid
const folder=__dirname+'/data/'+process.env.MYFRIEND_WORLD
const calls=[]
let mode='idle'
const session=require('./session.cjs')(bot,'owner',()=>mode,()=>{mode='idle'},
 s=>{calls.push(s);mode=s},()=>{},()=>true)
try{
 session.local('begin 900')
 assert(!fs.existsSync(folder))
 bot.game.gameMode='survival'
 session.local('begin 900')
 session.chat('private text')
 const send=s=>session.dispatch(s,()=>{})
 send('follow')
 send('pause')
 send('resume')
 bot.game.gameMode='creative'
 bot.emit('game')
 assert.equal(mode,'idle')
 send('place torch')
 assert.deepEqual(calls,['follow','follow'])
 bot.emit('end')
 const log=fs.readFileSync(folder+'/'+fs.readdirSync(folder).find(f=>f.endsWith('.jsonl')),'utf8')
 assert(!log.includes('private text'))
 assert(log.includes('disconnect'))
 console.log('Session tests passed')
}finally{
 bot.emit('end')
 fs.rmSync(folder,{recursive:true,force:true})
}
