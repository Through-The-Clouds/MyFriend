const { Movements, goals } = require('mineflayer-pathfinder')
const terrain = new Set(['stone','dirt','grass_block','andesite','granite','diorite','deepslate'])
const dangerous = /lava|water|fire|magma|cactus|powder_snow|campfire/
function editable (bot, block) {
  if (!block || !terrain.has(block.name) || bot.awareness?.protected(block.position)) return false
  if (!['grass_block','dirt'].includes(block.name) && !bot.inventory.items().some(i=>i.name.endsWith('_pickaxe'))) return false
  const p=block.position
  if (Object.values(bot.entities).some(e=>e.type==='player' && e.position.distanceTo(p.offset(.5,1,.5))<1.1)) return false
  for (const d of [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0],[0,-1,0]]) {
    const b=bot.blockAt(p.offset(...d))
    if (!b || dangerous.test(b.name) || /chest|furnace|barrel|crafting_table|_bed|planks|door|torch|rail|redstone|_sign|sand$|gravel/.test(b.name)) return false
  }
  return true
}

async function travel (bot, goal, active, sneak, force=false) {
  if (!force) {
    const normal=await require('./navigate.cjs').navigate(bot,goal,active,sneak)
    if (!active() || normal==='Arrived!' || sneak() || bot.game.gameMode!=='survival') return normal
  }
  if (!active() || bot.entity.isInWater || bot.entity.isInLava || goal.distanceTo(bot.entity.position)>96) return 'Unsafe adaptive route.'
  const old=bot.pathfinder.movements
  const target=new goals.GoalNear(goal.x,goal.y,goal.z,1)
  const changes=(force || process.env.MYFRIEND_MODE!=='command') && process.env.MYFRIEND_TERRAIN!=='off' && bot.game.gameMode==='survival'
  let count=0
  const moves=new Movements(bot)
  Object.assign(moves,{canDig:changes,allow1by1towers:changes,allowParkour:false,maxDropDown:2,
    infiniteLiquidDropdownDistance:false,allowSprinting:false,dontCreateFlow:true,dontMineUnderFallingBlock:true,
    digCost:8,placeCost:9,scafoldingBlocks:changes ? ['dirt','cobblestone'].map(k=>bot.registry.itemsByName[k].id) : []})
  for (const block of bot.registry.blocksArray) if (dangerous.test(block.name)) moves.blocksToAvoid.add(block.id)
  moves.exclusionAreasBreak.push(b=>count<10 && editable(bot,b) ? 0 : 100)
  moves.exclusionAreasPlace.push(b=>count>=10 || !b?.position || bot.awareness?.protected(b.position) ? 100 : 0)
  const record=(old,b)=>{
    if (!active() || !old || !b || b.position.distanceTo(bot.entity.position)>5) return
    if (b.name==='air' && terrain.has(old.name)) count++
    if (old.name==='air' && ['dirt','cobblestone'].includes(b.name)) {
      count++
      bot.awareness?.mark(b.position,b.name,true)
    }
    if (count>=10) bot.pathfinder.setGoal(null)
  }
  bot.on('blockUpdate',record)
  bot.pathfinder.setMovements(moves)
  const reset=()=>{
    bot.removeListener('blockUpdate',record)
    if (bot.pathfinder.movements===moves) bot.pathfinder.setMovements(old)
  }
  bot.resetAdaptive=reset
  const timeout=setTimeout(()=>{if(active())bot.pathfinder.setGoal(null)},25000)
  try {
    await bot.pathfinder.goto(target)
    if (active() && goal.distanceTo(bot.entity.position)<2) return 'Arrived!'
  } catch (e) {
    if (active()) return 'Adaptive route stopped: '+e.message
  } finally {
    clearTimeout(timeout)
    reset()
    if (bot.resetAdaptive===reset) bot.resetAdaptive=null
  }
  return 'Adaptive route incomplete.'
}

// Build from the rear toward the entrance. No floor replacement or door sealing.
function blueprint (p, dx, dz) {
  const cells=[]
  for (const depth of [3,2,1]) {
    for (const y of [0,1,2]) {
      for (const side of [-1,1,0]) {
        if (!side && depth!==3 && y!==2) continue
        cells.push(p.offset(dx*depth+dz*side,y,dz*depth-dx*side))
      }
    }
  }
  return cells
}
async function shelter (bot, material, active) {
  if (!/^[a-z_]+_planks$/.test(material)) return 'Need planks.'
  const p=bot.entity.position.floored()
  const site=[[1,0],[-1,0],[0,1],[0,-1]].map(d=>blueprint(p,...d)).find(cells=>
    cells.filter(q=>q.y===p.y+2).every(q=>{
      const floor=bot.blockAt(q.offset(0,-3,0))
      return ['dirt','grass_block','stone'].includes(floor?.name) &&
        [0,-1,-2].every(y=>bot.blockAt(q.offset(0,y,0))?.name==='air') &&
        !Object.values(bot.entities).some(e=>e.type==='player' && e.position.xzDistanceTo(q.offset(.5,0,.5))<1)
    }))
  if (!site) return 'No clear flat 3x3 site.'
  if (bot.inventory.items().filter(i=>i.name===material).reduce((s,i)=>s+i.count,0)<site.length) return 'Need 23 matching planks.'
  let built=0
  for (const q of site) {
    if (!active() || Object.values(bot.entities).some(e=>e.type==='player' && e.position.xzDistanceTo(q.offset(.5,0,.5))<.85)) break
    await require('./field.cjs')(bot,'set '+material+' '+q.toArray().join(' '),active)
    if (bot.blockAt(q)?.name!==material) break
    built++
  }
  return built===site.length ? 'Shelter complete.' : 'Shelter incomplete: '+built+'/'+site.length
}
module.exports={travel,editable,blueprint,shelter}
