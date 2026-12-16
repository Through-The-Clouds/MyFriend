const data=require('minecraft-data')('1.20.1')
const Block=require('prismarine-block')('1.20.1')
const {Vec3}=require('vec3')
const bot={version:'1.20.1',physics:require('prismarine-physics').Physics(data,{}),inventory:{slots:[]},entity:{position:new Vec3(202,63,120),velocity:new Vec3(0,-0.0784,0),onGround:true,effects:{}}}
const {navigate}=require('./navigate.cjs')
const {PlayerState}=require('prismarine-physics')
async function test(type){
 const climb=type==='ladder',water=type==='water'
 const entity=bot.entity
 entity.position=new Vec3(.5,64,.5)
 entity.velocity=new Vec3(0,-.0784,0)
 entity.metadata={6:climb?0:3}
 entity.isInWater=water
 entity.onGround=!water
 bot.physics.playerHeight=climb?1.8:.6
 bot.food=20
 bot.oxygenLevel=20
 const end=climb?new Vec3(.5,68,1.5):new Vec3(.5,64,5.5)
 bot.blockAt=pos=>{
  const p=pos.floored()
  const name=p.y<64?'stone':climb?(p.y>=68?'air':p.z===1?'stone':p.z===0?'ladder':'air'):p.y===65?'stone':water&&p.y===64?'water':'air'
  const b=Block.fromStateId(data.blocksByName[name].defaultState,0)
  b.position=p;return b
 }
 let controls={}
 bot.clearControlStates=()=>{controls={left:false,right:false,forward:false,back:false,sprint:false,jump:false,sneak:false}}
 bot.clearControlStates()
 bot.setControlState=(k,v)=>{controls[k]=v}
 bot.look=async(y,p)=>{entity.yaw=y;entity.pitch=p}
 bot.waitForTicks=async n=>{
  for(let i=0;i<n;i++){
   const s=new PlayerState(bot,controls)
   bot.physics.simulatePlayer(s,{getBlock:bot.blockAt}).apply(bot)
  }
 }
 const result=await navigate(bot,end,()=>true,()=>false)
 console.log(type,result,entity.position)
 if(result!=='Arrived!')process.exitCode=1
}
;(async()=>{for(const t of ['crawl','water','ladder'])await test(t)})()
