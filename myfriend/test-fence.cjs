const data=require('minecraft-data')('1.20.1')
const Block=require('prismarine-block')('1.20.1')
const {Vec3}=require('vec3')
const bot={version:'1.20.1',physics:require('prismarine-physics').Physics(data,{}),inventory:{slots:[]},entity:{position:new Vec3(202,63,120),velocity:new Vec3(0,-0.0784,0),onGround:true,effects:{}}}
const {plan}=require('./route.cjs')
function get(pos){
 const p=pos.floored(),{x,y,z}=p
 const wood=x>=165&&x<=166&&z>=89&&z<=92||x>=151&&x<=152&&z>=90&&z<=93
 const fence=x===161&&z===90||x===157&&z===91
 const b=Block.fromStateId(data.blocksByName[y!==74?'air':wood?'spruce_planks':fence?'spruce_fence':'air'].defaultState,0)
 b.position=p;return b
}
for(const start of [new Vec3(165,75,92.12),new Vec3(165.5,75,90.5),new Vec3(161.5,75.5,90.5),new Vec3(157.5,75.5,91.5)]){
 bot.entity.position=start
 const end=new Vec3(151.5,75,91.5)
 console.log('start',start)
 for(let i=0;i<6&&bot.entity.position.distanceTo(end)>.94;i++){
  const r=plan(bot,end,{get})
  if(!r.frames){console.log('blocked');break}
  bot.entity.position=r.frames.at(-1).pos
  console.log(r.kind,bot.entity.position.toString())
 }
 if(start.x!==157.5&&bot.entity.position.distanceTo(end)>.94)process.exitCode=1
}
