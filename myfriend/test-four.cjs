const data=require('minecraft-data')('1.20.1')
const Block=require('prismarine-block')('1.20.1')
const {Vec3}=require('vec3')
const bot={version:'1.20.1',physics:require('prismarine-physics').Physics(data,{}),inventory:{slots:[]},entity:{position:new Vec3(202,63,120),velocity:new Vec3(0,-0.0784,0),onGround:true,effects:{}}}
const {plan}=require('./route.cjs')
function get(pos){
 const p=pos.floored(),{x,y,z}=p
 const solid=z===91&&y===73&&[169,165,160,155].includes(x)
 const b=Block.fromStateId(data.blocksByName[solid?'stripped_spruce_log':'air'].defaultState,0)
 b.position=p;return b
}
for(const x of [165.48,165.8,165.95,165.05]){
 bot.entity.position=new Vec3(x,74,91.5)
 bot.entity.velocity=new Vec3(0,-.0784,0)
 const log=[]
 for(let n=0;n<9&&bot.entity.position.x>=156;n++){
  const r=plan(bot,new Vec3(143.4,76,91.5),{get})
  if(!r.frames)break
  for(const f of r.frames){
   bot.entity.yaw=r.angle
   const state=new(require('prismarine-physics').PlayerState)(bot,f.control)
   bot.physics.simulatePlayer(state,{getBlock:get}).apply(bot)
  }
  log.push(r.kind+bot.entity.position.x.toFixed(3))
 }
 console.log(x,log)
 if(Math.floor(bot.entity.position.x)!==155||!bot.entity.onGround)process.exitCode=1
}
