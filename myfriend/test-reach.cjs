const assert=require('node:assert/strict')
const {Vec3}=require('vec3')
const registry=require('minecraft-data')('1.20.1')
const Block=require('prismarine-block')('1.20.1')
const World=require('prismarine-world/src/worldsync')
const {search}=require('./terrain.cjs')
const {hit}=require('./reach.cjs')
const {execute,parse}=require('./items.cjs')
const cells=new Map()
function put(x,y,z,name){
  const p=new Vec3(x,y,z)
  cells.set(p.toString(),name)
  return p
}
function blockAt(p){
  const pos=p.floored(),name=cells.get(pos.toString())||'air'
  const b=Block.fromStateId(registry.blocksByName[name].defaultState,0)
  b.position=pos
  return b
}
const pos=new Vec3(.5,.0625,.5)
const bot={registry,entity:{position:pos},blockAt,world:{getBlock:blockAt,raycast:World.prototype.raycast}}
for(let x=0;x<5;x++){
  put(x,-1,0,'snow_block')
  put(x,0,0,'light_gray_carpet')
}
const table=put(3,0,0,'crafting_table')
assert.equal(search(bot,new Vec3(2,0,0)).at(-1).p.y,.0625)
assert(hit(bot,pos,table))
const chest=put(3,0,0,'chest')
assert(hit(bot,pos,chest))
put(2,0,0,'stone')
put(2,1,0,'stone')
assert(!hit(bot,pos,chest))
cells.clear()
const wall=put(1,1,0,'stone')
const log=put(2,2,0,'oak_log')
assert(hit(bot,pos,log),'upper face visible over a partial obstruction')
cells.clear()
const bag=[]
Object.assign(bot,{
  inventory:{items:()=>bag,emptySlotCount:()=>32},
  findBlock:()=>true,
  findBlocks:({matching})=>[...cells.keys()].map(s=>new Vec3(...s.match(/-?\d+/g).map(Number))).filter(p=>matching.includes(blockAt(p).type)),
  canDigBlock:()=>true,nearestEntity:()=>null,waitForTicks:async()=>{},
  equip:async tool=>{bot.heldItem=tool},
  dig:async b=>{
    cells.delete(b.position.toString())
    const name=b.name==='stone'?'cobblestone':b.name
    bag.push({type:registry.itemsByName[name].id,name,count:1})
  }
})
;(async()=>{
  put(1,1,0,'oak_log');put(1,2,0,'oak_log')
  assert.match(await execute(bot,parse('collect oak_log 2'),()=>true),/oak_log \+2/)
  bag.push({type:registry.itemsByName.stone_pickaxe.id,name:'stone_pickaxe',count:1})
  put(0,-1,0,'stone');put(1,0,0,'stone');put(2,0,0,'stone')
  assert.match(await execute(bot,parse('collect stone 2'),()=>true),/cobblestone \+2/)
  assert.equal(blockAt(new Vec3(0,-1,0)).name,'stone')
  console.log('Carpet, partial visibility, solid wall, repeated log/stone collection passed')
})().catch(e=>{console.error(e);process.exitCode=1})
