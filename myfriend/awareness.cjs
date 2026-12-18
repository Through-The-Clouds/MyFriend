const fs = require('node:fs')
const { Vec3 } = require('vec3')

const priorities = { emergency: 0, separated: 2, decision_needed: 3, mood: 3, hurt: 1, danger: 1, death: 0, mode: 0, chat: 2, sound: 1, owner: 3, result: 3, idle: 3, due: 3 }
function enqueue (queue, data) {
  data.priority = priorities[data.kind] ?? 4
  const i = queue.findIndex(e => e.priority > data.priority)
  queue.splice(i < 0 ? queue.length : i, 0, data)
  if (queue.length > 200) {
    const lowest = queue.at(-1).priority
    queue.splice(queue.findIndex(e => e.priority === lowest), 1)
  }
}
function diff (before, after) {
  const changes = {}
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) changes[key] = after[key] ?? null
  }
  return changes
}
function awareness (bot, owner, emit, interrupt) {
  let file, memory = {}, last = {}, baseline = {}, tick = 0, danger, previousOwner, sound = 0, swing = 0
  const timers = new Map()
  const pos = p => p.floored().toArray()
  const player = () => bot.players?.[owner]?.entity
  const key = p => bot.game.dimension + ':' + pos(p).join(',')
  const save = () => {
    if (!file) return
    fs.writeFileSync(file + '.tmp', JSON.stringify(memory))
    fs.renameSync(file + '.tmp', file)
  }
  function mark (p, name, placed = false) {
    if (!file) return
    const k = key(p)
    if (memory[k]?.name === name && (!placed || memory[k].placed)) return
    memory[k] = { name, placed, time: Date.now() }
    save()
  }
  bot.on('blockUpdate', (old, block) => {
    if (!file || !block) return
    const k = key(block.position)
    if (memory[k] && memory[k].name !== block.name) {
      delete memory[k]
      save()
    }
  })
  bot.on('playerCollect', (who, item) => {
    if (file && who === bot.entity) emit('pickup', item.getDroppedItem?.()?.name || item.name)
  })
  bot.on('entitySwingArm', e => {
    if (file && e === player() && Date.now() - swing > 4500) {
      swing = Date.now()
      emit('owner', ['swing', e.heldItem?.name, pos(e.position)])
    }
  })
  bot.on('soundEffectHeard', (name, p) => {
    if (file && /creeper[._]primed|explode|skeleton[._]shoot|tnt[._]primed/.test(name) && Date.now() - sound > 500) {
      sound = Date.now()
      emit('sound', [name, pos(p)])
    }
  })
  function sample () {
    const me = bot.entity
    const other = player()
    const bag = {}
    for (const i of bot.inventory.items()) bag[i.name] = (bag[i.name] || 0) + i.count
    const tool = bot.heldItem
    const distance = other && other.position.distanceTo(me.position)
    const range = !other ? 'untracked' : distance < 7 ? 'near' : distance > 24 ? 'far' : 'around'
    if (previousOwner && previousOwner !== range) emit('owner', [range, other && pos(other.position)])
    previousOwner = range
    const state = {
      dimension: bot.game.dimension, mode: bot.game.gameMode, difficulty: bot.game.difficulty,
      day: bot.time?.isDay, rain: bot.isRaining, health: bot.health, food: bot.food,
      oxygen: bot.oxygenLevel, water: me.isInWater, position: pos(me.position),
      velocity: me.velocity?.toArray().map(x => +x.toFixed(2)),
      facing: [me.yaw, me.pitch], pose: me.height,
      held: tool?.name, durability: tool?.maxDurability ? tool.maxDurability - tool.durabilityUsed : null,
      owner: other ? [pos(other.position), other.heldItem?.name, other.yaw, other.pitch] : null, bag
    }
    if (last.bag) {
      const changes = diff(last.bag, bag)
      if (Object.keys(changes).length) emit('inventory', changes)
      if (last.day !== state.day) emit('daylight', state.day)
    }
    last = state
    return state
  }
  function update () {
    if (!file || !bot.entity) return
    const me = bot.entity
    const risk = me.isInLava ? 'lava' : me.isInWater && bot.oxygenLevel <= 4 ? 'air' : null
    if (risk && !danger) {
      interrupt()
      emit('emergency', risk)
    }
    if (risk || danger) bot.setControlState('jump', !!risk)
    danger = risk
    if (++tick % 5) return
    sample()
    for (const [id, time] of timers) {
      if (Date.now() >= time) { timers.delete(id); emit('due', id) }
    }
    if (tick % 100 === 0 && bot.findBlocks) {
      const ids = ['crafting_table','chest','furnace','iron_ore','coal_ore','lava'].map(n => bot.registry.blocksByName[n].id)
      for (const p of bot.findBlocks({ matching: ids, maxDistance: 10, count: 12 })) {
        const b = bot.blockAt(p)
        if (b) mark(p, b.name)
      }
    }
  }
  return {
    mark, update, schedule: (id, seconds) => timers.set(id, Date.now() + seconds * 1000),
    protected: p => !!memory[key(p)]?.placed,
    open (folder) {
      file = folder + '/landmarks.json'
      if (fs.existsSync(file)) memory = JSON.parse(fs.readFileSync(file))
      for (const [k, record] of Object.entries(memory)) {
        const [dim, coords] = k.split(':')
        if (dim !== bot.game.dimension) continue
        const b = bot.blockAt(new Vec3(...coords.split(',').map(Number)))
        if (b && b.name !== record.name) delete memory[k]
      }
      save()
    },
    close () { file = null; timers.clear() },
    read (full) {
      const state = sample()
      const data = full ? state : diff(baseline, state)
      if (!full && data.bag) data.bag = diff(baseline.bag || {}, state.bag)
      baseline = state
      return data
    },
    memory: () => memory
  }
}
module.exports = { awareness, enqueue, diff }
