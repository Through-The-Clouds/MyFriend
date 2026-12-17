// Exercise the actual command dispatcher with a simulated inventory and real 1.20.1 recipes.
const assert=require('node:assert/strict')
const registry=require('minecraft-data')('1.20.1')
const {Recipe}=require('prismarine-recipe')(registry)
const Block=require('prismarine-block')('1.20.1')
const {Vec3}=require('vec3')
const {execute,parse}=require('./items.cjs')
const bag=new Map([['stone_axe',1],['stone_pickaxe',1]])
const change=(k,n)=>{const v=(bag.get(k)||0)+n;assert(v>=0);bag.set(k,v)}
const blocks=new Map()
for(const [x,z,k] of [[2,0,'oak_log'],[1,2,'iron_ore'],[-1,2,'iron_ore'],[-2,1,'iron_ore'],[-2,-1,'crafting_table'],[0,-2,'furnace']]){
 const b=Block.fromStateId(registry.blocksByName[k].defaultState,0)
 b.position=new Vec3(x,0,z);blocks.set(b.position.toString(),b)
}
let input=0,output=0
const bot={
 game:{dimension:'overworld'},findBlock:()=>true,
 registry,entity:{position:new Vec3(.5,0,.5)},inventory:{
  items:()=>Array.from(bag,([name,count])=>({name,count,type:registry.itemsByName[name].id})).filter(i=>i.count),
  emptySlotCount:()=>30
 },
 world:{raycast:require('prismarine-world/src/worldsync').prototype.raycast,getBlock:p=>blocks.get(p.floored().toString())},
 blockAt:p=>blocks.get(p.toString()),
 findBlocks:({matching})=>[...blocks.values()].filter(b=>matching.includes(b.type)).map(b=>b.position),
 recipesFor:()=>[],recipesAll:t=>Recipe.find(t,null),
 canDigBlock:()=>true,equip:async i=>{bot.heldItem=i},nearestEntity:()=>null,
 dig:async b=>{
   assert.equal(bot.heldItem.name,b.name==='oak_log'?'stone_axe':'stone_pickaxe')
   blocks.delete(b.position.toString());change(b.name==='oak_log'?'oak_log':'raw_iron',1)
 },
 craft:async(r,n,table)=>{
   if(r.requiresTable)assert.equal(table.name,'crafting_table')
   for(const i of r.delta)change(registry.items[i.id].name,i.count*n)
 },
 waitForTicks:async()=>{if(input){input--;output++}},
 openFurnace:async b=>{
  assert.equal(b.name,'furnace')
  return {inputItem:()=>null,outputItem:()=>output?{name:'iron_ingot',count:output}:null,fuelItem:()=>({name:'coal'}),
   putInput:async(t,m,n)=>{change('raw_iron',-n);input=n},takeOutput:async()=>change('iron_ingot',output),close:()=>{}}
 }
}
;(async()=>{
 const run=s=>execute(bot,parse(s),()=>true)
 console.log(await run('plan iron_pickaxe'))
 assert.equal(bag.size,2)
 bot.placedLogs=new Set(['overworld'+new Vec3(2,0,0)])
 await run('collect oak_log 1')
 assert(!bag.has('oak_log'))
 bot.placedLogs.clear()
 assert.match(await run('craft iron_pickaxe'),/iron_pickaxe x1/)
 assert.equal(bag.get('iron_pickaxe'),1)
 assert.equal(bag.get('stick'),2)
 assert.equal(bag.get('oak_planks'),2)
 console.log('Tool-only inventory to iron pickaxe passed')
})().catch(e=>{console.error(e);process.exitCode=1})
