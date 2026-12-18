const assert=require('node:assert/strict')
const {Vec3}=require('vec3')
const {EventEmitter}=require('node:events')
const registry=require('minecraft-data')('1.20.1')
const Block=require('prismarine-block')('1.20.1')
const World=require('prismarine-world/src/worldsync')
const {profile,mood,scheduler,choices}=require('./cognition/planner.cjs')
const {combat,safeStep,cooldown}=require('./combat.cjs')
const {blueprint,travel,editable,shelter}=require('./adaptive.cjs')
const p=new Vec3(.5,64,.5)
const cells=new Map()
const blockAt=v=>{
  const q=v.floored()
  const b=Block.fromStateId(registry.blocksByName[cells.get(q.toString()) || (q.y<64?'grass_block':'air')].defaultState,0)
  b.position=q
  return b
}
let bag=[]
const bot=Object.assign(new EventEmitter(),{
  registry,game:{gameMode:'survival'},time:{isDay:true},food:20,health:20,
  entity:{position:p,onGround:true,velocity:new Vec3(0,0,0)},players:{},entities:{},
  inventory:{items:()=>bag,slots:[]},findBlock:()=>null,blockAt,
  world:{getBlock:blockAt,raycast:World.prototype.raycast},equip:async()=>{},
  placeBlock:async(ref,d)=>cells.set(ref.position.plus(d).toString(),'birch_planks')
})
const watch=profile('watchful'), explorer=profile('explorer')
assert.throws(()=>profile('../session'))
assert.deepEqual(profile('default',__dirname+'/personas/explorer.json'),explorer)
const awayState={workbench:new Vec3(6,64,0)}
cells.set(awayState.workbench.toString(),'crafting_table')
assert(choices(bot,explorer,awayState).some(c=>c.reason==='return to workbench'))
cells.clear()
assert(mood(watch,0,45,20,false,10).anxiety>mood(explorer,0,45,20,false,10).anxiety)
const tasks=[],events=[]
const create=play=>scheduler(bot,'Steve',k=>events.push(k),(s,cb)=>{tasks.push(s);cb('No pickup confirmed.')},play,watch)
const t=Date.now()
create('command').tick(t,true)
assert.equal(tasks.length,0)
const plan=create('persona')
plan.tick(t,true)
assert.equal(tasks[0],'collect')
plan.tick(t+3500,true)
assert.notEqual(tasks[1],'collect')
plan.tick(t+31000,false)
assert(events.includes('separated')&&events.includes('decision_needed'))
bot.food=12
bag=[{name:'bread',count:1}]
assert.equal(choices(bot,watch,{})[0].command,'eat bread')
bot.food=20
bag=[{name:'birch_planks',count:24}]
assert.equal(choices(bot,watch,{})[0].command,'shelter birch_planks')
assert(!choices(bot,explorer,{}).some(c=>c.command.startsWith('shelter')))
const cellsToBuild=blueprint(p.floored(),1,0)
assert.equal(new Set(cellsToBuild.map(String)).size,23)
assert(!cellsToBuild.some(q=>q.z===0&&q.x===1&&q.y<66))
assert(safeStep(bot,1,0))
cells.set(new Vec3(1,63,0).toString(),'air')
assert(!safeStep(bot,1,0))
cells.clear()
assert(cooldown('stone_axe')>cooldown('iron_sword'))
const controls={}, hits=[]
let enemy={type:'mob',name:'creeper',height:1.7,position:p.offset(2,0,0)}
Object.assign(bot,{setControlState:(k,v)=>{controls[k]=v},lookAt:async()=>{},
  nearestEntity:filter=>filter(enemy)?enemy:null,attack:e=>hits.push(e.name)})
const fight=combat(bot,()=>true,()=>{},()=>{})
fight.tick(t)
fight.tick(t+150)
assert.equal(hits.length,1)
assert(controls.back)
enemy.type='player'
fight.tick(t+2000)
assert(!controls.back)
assert.equal(hits.length,1)
enemy.type='mob'
bot.inventory.slots[45]={name:'shield'}
bot.activateItem=offhand=>{controls.shield=offhand}
bot.deactivateItem=()=>{controls.shield=false}
const shield=combat(bot,()=>true,()=>{},()=>{})
shield.fuse([2,64,0])
shield.tick(Date.now())
assert.equal(hits.length,1)
assert(controls.shield)
shield.reset()
assert(!controls.shield)
const floor=blockAt(p.offset(0,-1,0))
assert(editable(bot,floor))
bot.awareness={protected:()=>true}
assert(!editable(bot,floor))
delete bot.awareness
const old={}
bot.pathfinder={
  movements:old,setMovements(m){this.movements=m},
  async goto(){
    const moves=this.movements
    assert(moves.allow1by1towers)
    assert(moves.scafoldingBlocks.includes(registry.itemsByName.dirt.id))
    const node={x:0,y:64,z:0,remainingBlocks:3}
    const neighbors=[]
    cells.set(new Vec3(1,63,0).toString(),'air')
    moves.getMoveForward(node,{x:1,z:0},neighbors)
    assert(neighbors.some(n=>n.toPlace.length===1))
    moves.getMoveUp(node,neighbors)
    assert(neighbors.some(n=>n.y===65&&n.toPlace.length===1))
    cells.clear()
    cells.set(new Vec3(1,64,0).toString(),'dirt')
    bot.pathfinder.bestHarvestTool=()=>null
    const tunnel=[]
    moves.getMoveForward(node,{x:1,z:0},tunnel)
    assert(tunnel.some(n=>n.toBreak.length===1))
    bot.awareness={protected:()=>true}
    const denied=[]
    moves.getMoveForward(node,{x:1,z:0},denied)
    assert.equal(denied.length,0)
    delete bot.awareness
    cells.clear()
  }
}
;(async()=>{
  assert.equal(await travel(bot,p,()=>true,()=>false,true),'Arrived!')
  assert.equal(bot.pathfinder.movements,old)
  assert.equal(await shelter(bot,'birch_planks',()=>true),'Shelter complete.')
  assert.equal(cells.size,23)
  console.log('Planning, moods, combat, bridge, tower and shelter passed')
})().catch(e=>{console.error(e);process.exitCode=1})
