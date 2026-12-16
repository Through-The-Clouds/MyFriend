const data=require('minecraft-data')('1.20.1')
const Block=require('prismarine-block')('1.20.1')
const {Vec3}=require('vec3')
const bot={version:'1.20.1',physics:require('prismarine-physics').Physics(data,{}),inventory:{slots:[]},entity:{position:new Vec3(202,63,120),velocity:new Vec3(0,-0.0784,0),onGround:true,effects:{}}}
const {plan}=require('./route.cjs')
function get(pos){
 const p=pos.floored(),{x,y,z}=p
 const name=x===116&&z===90&&y===76?'spruce_fence':x>=110&&x<=112&&y===77&&z>=88&&z<=92?'spruce_planks':'air'
 const b=Block.fromStateId(data.blocksByName[name].defaultState,0)
 b.position=p;return b
}
const end=new Vec3(111.6488,78,90.36)
bot.entity.position=new Vec3(116.24165636,77.5,90.46780293)
for(const kind of ['sneak','sprint-jump']){
 const r=plan(bot,end,{get})
 console.log(r.kind,r.frames?.at(-1).pos)
 require('assert').strictEqual(r.kind,kind)
 for(const f of r.frames){
  bot.entity.yaw=r.angle
  bot.physics.simulatePlayer(new(require('prismarine-physics').PlayerState)(bot,f.control),{getBlock:get}).apply(bot)
 }
}
require('assert')(bot.entity.onGround&&bot.entity.position.distanceTo(end)<.94)
