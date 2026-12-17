const assert=require('node:assert/strict')
const {Vec3}=require('vec3')
const registry=require('minecraft-data')('1.20.1')
const Block=require('prismarine-block')('1.20.1')
const {Recipe}=require('prismarine-recipe')(registry)
const {parse,pick,execute}=require('./items.cjs')
const id=name=>registry.itemsByName[name].id
const item=(name,count=1)=>({name,count,type:id(name)})
function block(name,x=2){
 const b=Block.fromStateId(registry.blocksByName[name].defaultState,0)
 b.position=new Vec3(x,0,0)
 return b
}
const ore=block('iron_ore')
assert.equal(pick(ore,[item('wooden_pickaxe')]),undefined)
assert.equal(pick(ore,[item('stone_pickaxe'),item('diamond_pickaxe')]).name,'diamond_pickaxe')
assert.equal(pick(block('oak_log'),[item('stick')]),null)
assert.equal(parse('craft minecraft:stick 8').name,'stick')
for(const bad of ['store','give stick -2','take coal 65','equip stone 2','craft stick 0','collect dirt 2 now'])assert(parse(bad).error)
const bag=[item('stone_pickaxe'),item('oak_log',4)]
let target=ore,closed=0,dug=0
const bot={
 registry,entity:{position:new Vec3(0,0,0)},
 inventory:{items:()=>bag,emptySlotCount:()=>20},
 findBlocks:()=>[target.position],world:{raycast:()=>target},
 blockAt:p=>p.equals(target.position)?target:block('air'),
 equip:async i=>{bot.heldItem=i},canDigBlock:()=>true,
 dig:async()=>{dug++;bag.push(item('raw_iron'));target=block('air')},
 waitForTicks:async()=>{},nearestEntity:()=>null,
 recipesFor:(type,meta,n,table)=>Recipe.find(type,null).filter(r=>!r.requiresTable||table),
 craft:async(r,n,table)=>{
  if(r.requiresTable)assert.equal(table.name,'crafting_table')
  const name=registry.items[r.result.id].name
  bag.push(item(name,r.result.count))
 },
 openContainer:async()=>({
  containerItems:()=>[item('coal',5)],
  withdraw:async(t,m,n)=>bag.push(item('coal',n)),
  deposit:async(t,m,n)=>{bag.find(i=>i.type===t).count-=n},
  close:()=>closed++
 }),
 lookAt:async()=>{},toss:async(t,m,n)=>{bag.find(i=>i.type===t).count-=n}
}
const player={position:new Vec3(1,0,0)}
const run=(s,alive=()=>true)=>execute(bot,parse(s),alive,()=>player,()=>true)
;(async()=>{
 assert.match(await run('collect iron_ore'),/raw_iron \+1/)
 assert.equal(bot.heldItem.name,'stone_pickaxe')
 target=ore
 await assert.rejects(run('collect iron_ore',()=>false),/Stopped/)
 assert.equal(dug,1)
 assert.match(await run('craft oak_planks 5'),/oak_planks 8/)
 target=block('crafting_table')
 assert.match(await run('craft wooden_pickaxe'),/wooden_pickaxe 1/)
 assert.match(await run('equip wooden_pickaxe'),/Holding wooden_pickaxe/)
 target=block('chest')
 assert.match(await run('take coal 5'),/coal 5/)
 assert.match(await run('store coal 2'),/coal -2/)
 assert.match(await run('take coal 6'),/Not enough/)
 assert.equal(closed,3)
 assert.match(await run('give coal 3'),/coal x3/)
 assert.match(await run('give coal 2'),/Only 0/)
 console.log('Item commands, tools, mining, recipes, transfers and cancellation passed')
})().catch(e=>{console.error(e);process.exitCode=1})
