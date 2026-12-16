const data=require('minecraft-data')('1.20.1')
const Block=require('prismarine-block')('1.20.1')
const {Vec3}=require('vec3')
const bot={version:'1.20.1',physics:require('prismarine-physics').Physics(data,{}),inventory:{slots:[]},entity:{position:new Vec3(202,63,120),velocity:new Vec3(0,-0.0784,0),onGround:true,effects:{}}}
const {plan}=require('./route.cjs')
function test(name,height,goal=8,opts={},material='stone',expect=true){
 const start=new Vec3(.5,64,.5)
 bot.entity.position=start
 const end=new Vec3(.5,64+height(goal),goal+.5)
 function get(pos){
  const p=pos.floored(),h=64+height(p.z)
  const type=p.y<h?'stone':p.y===h?material:'air'
  const b=Block.fromStateId(data.blocksByName[type==='stone'&&p.y>=h?'air':type].defaultState,0)
  b.position=p
  return b
 }
 if(material!=='stone'){
 const h=Math.max(0,...get(start).shapes.map(s=>s[4]))
 start.y+=h;end.y+=h
 }
 let steps=[]
 for(let i=0;i<16&&bot.entity.position.distanceTo(end)>.85;i++){
  const r=plan(bot,end,{get,...opts})
  if(!r.frames)break
  bot.entity.position=r.frames.at(-1).pos
  steps.push(r.kind+bot.entity.position.z.toFixed(1))
 }
 const ok=bot.entity.position.distanceTo(end)<=.85
 console.log(name,ok,steps.join(' '))
 if(ok!==expect)process.exitCode=1
}
test('up',z=>Math.min(5,Math.max(0,z)))
test('down',z=>-Math.min(5,Math.max(0,z)))
test('sneak up',z=>Math.min(4,Math.max(0,z)),6,{sneak:true})
test('gaps',z=>z%3?-10:0,9)
test('rise jumps',z=>z%3?-10:z/3,9)
test('4 drop',z=>z>=2?-4:0,8,{},'stone',false)
test('void',z=>z>=1&&z<7?-10:0,8,{},'stone',false)
for(const m of ['snow','oak_slab','white_carpet'])test(m,()=>0,8,{},m)
test('sneak down',z=>-Math.min(4,Math.max(0,z)),6,{sneak:true})
test('ice',()=>0,10,{},'ice')
test('4 inclusive',z=>z%4?-10:0,8)
test('steps',z=>Math.min(4,Math.floor(z/2)),8,{},'oak_stairs')
test('ice jump',()=>0,6,{jumpOnly:true},'ice')
test('3 drop',z=>z>=2?-3:0)
bot.food=5
test('low food',()=>0,8,{},'stone')
bot.food=20
test('manual down',z=>z>=2?-1:0,4,{jumpOnly:true})
test('manual down two',z=>z>=2?-2:0,4,{jumpOnly:true})
