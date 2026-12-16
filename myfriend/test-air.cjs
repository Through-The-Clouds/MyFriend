const data=require('minecraft-data')('1.20.1')
const Block=require('prismarine-block')('1.20.1')
const {Vec3}=require('vec3')
const bot={version:'1.20.1',physics:require('prismarine-physics').Physics(data,{}),inventory:{slots:[]},entity:{position:new Vec3(202,63,120),velocity:new Vec3(0,-0.0784,0),onGround:true,effects:{}}}
const {plan}=require('./route.cjs')
bot.food=20
for(const drop of [1,2,3,4]){
 bot.entity.position=new Vec3(96.1349,81,90.6518)
 const get=pos=>{
 const p=pos.floored()
 const solid=(p.x===96&&p.z===90&&p.y===80)||(p.x<=91&&p.x>=89&&p.z>=88&&p.z<=92&&p.y===80-drop)
 const b=Block.fromStateId(data.blocksByName[solid?'spruce_planks':'air'].defaultState,0)
 b.position=p;return b
 }
 const r=plan(bot,new Vec3(90.45,81-drop,91.41),{get})
 if(drop<=3)require("assert")(r.frames&&r.frames.at(-1).pos.y===81-drop&&r.frames.at(-1).pos.x<92);else require("assert")(!r.frames)
 console.log(drop,r.kind,r.frames?.at(-1).pos,r.frames?.filter(f=>f.control.left||f.control.right||f.control.back).length)
}
