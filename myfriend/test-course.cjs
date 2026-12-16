const data=require('minecraft-data')('1.20.1')
const Block=require('prismarine-block')('1.20.1')
const {Vec3}=require('vec3')
const bot={version:'1.20.1',physics:require('prismarine-physics').Physics(data,{}),inventory:{slots:[]},entity:{position:new Vec3(202,63,120),velocity:new Vec3(0,-0.0784,0),onGround:true,effects:{}}}
const {plan}=require('./route.cjs')
function get(pos){
 const p=pos.floored(),{x,y,z}=p
 const solid=(x>=165&&x<=166&&z>=89&&z<=92&&y===74)||(x===169&&z===91&&y===74)||(x===173&&z===92&&y===73)||(x>=177&&x<=179&&z>=89&&z<=93&&y===73)
 const b=Block.fromStateId(data.blocksByName[solid?'spruce_planks':'air'].defaultState,0)
 b.position=p;return b
}
for(const [start,end] of [[new Vec3(177.49,74,91.34),new Vec3(165.53,75,90.5)],[new Vec3(165.53,75,90.5),new Vec3(178,74,92)]]){
 bot.entity.position=start
 for(let i=0;i<9&&bot.entity.position.distanceTo(end)>.95;i++){
  const r=plan(bot,end,{get})
  if(!r.frames){console.log('blocked');break}
  bot.entity.position=r.frames.at(-1).pos
  console.log(r.kind,bot.entity.position.toString())
 }
 if(bot.entity.position.distanceTo(end)>.95)process.exitCode=1
}
