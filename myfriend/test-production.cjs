const assert=require('node:assert/strict')
const {Vec3}=require('vec3')
const registry=require('minecraft-data')('1.20.1')
const {Recipe}=require('prismarine-recipe')(registry)
const {plan,smelt}=require('./production.cjs')
const {footing,pace}=require('./mobility.cjs')
const item=(name,count=1)=>({name,count,type:registry.itemsByName[name].id})
let bag=[item('stone_pickaxe'),item('stone_axe')]
const bot={registry,inventory:{items:()=>bag},recipesAll:t=>Recipe.find(t,null),entity:{position:new Vec3(.5,5,.5),velocity:new Vec3(.22,0,0),onGround:true},food:20}
const scan=([id])=>Array({oak_log:1,iron_ore:3,furnace:1,crafting_table:1}[id]||0)
const chain=()=>plan(bot,'iron_pickaxe',1,scan).map(s=>s.name+':'+s.count)
assert.deepEqual(chain(),['oak_log:1','oak_planks:4','stick:4','iron_ore:3','raw_iron:3','iron_pickaxe:1'])
bag=[item('wooden_pickaxe'),item('stick',2)]
assert.throws(chain,/pickaxe/)
bag=[item('stick',2),item('iron_ingot'),item('raw_iron',2)]
assert.deepEqual(chain(),['raw_iron:2','iron_pickaxe:1'])
bag=[item('iron_ingot',3),item('stick',2)]
assert.deepEqual(chain(),['iron_pickaxe:1'])
let block=new Vec3(-2,0,2)
bot.blockAt=p=>({name:'stone',shapes:p.equals(block)?[[0,0,0,1,1,1]]:[]})
assert(footing(bot))
for(const p of [[-3,0,2],[0,-1,0],[0,5,0],[0,0,3]]){
 block=new Vec3(...p);assert(!footing(bot))
}
const follow=(d,c=false)=>pace(bot,{position:bot.entity.position.offset(d,0,0)},c,()=>true)
assert(follow(10).jump&&follow(6).sprint&&!follow(6).jump&&!follow(2).sprint&&!follow(10,true).sprint)
let input=0,output=0,closed=false
bot.waitForTicks=async()=>{if(input){input--;output++}}
bot.openFurnace=async()=>({
 inputItem:()=>null,fuelItem:()=>item('coal'),outputItem:()=>output?item('iron_ingot',output):null,
 putInput:async(t,n,c)=>{assert.equal(t,item('raw_iron').type);input=c},
 takeOutput:async()=>{assert.equal(output,3);output=0},
 close:()=>{closed=true}
})
;(async()=>{
 await smelt(bot,{},3,()=>true)
 assert(closed)
 closed=false
 await assert.rejects(smelt(bot,{},3,()=>false),/Stopped/)
 assert(closed)
 console.log('Production, furnace, footing and follow tests passed')
})().catch(e=>{console.error(e);process.exitCode=1})
