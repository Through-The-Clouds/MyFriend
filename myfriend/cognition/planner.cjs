const fs = require('node:fs')
const path = require('node:path')
const clamp = n => Math.min(1, Math.max(0, n))
function profile (name, file) {
  if (!/^[a-z0-9_-]+$/.test(name)) throw Error('Invalid persona name')
  const p = JSON.parse(fs.readFileSync(file || path.join(__dirname, '../personas', name + '.json'),'utf8'))
  for (const k of ['shelter','social','explore','caution']) {
    if (!Number.isFinite(p[k]) || clamp(p[k]) !== p[k]) throw Error('Invalid weight ' + k)
  }
  if (typeof p.voice !== 'string') throw Error('Missing persona voice')
  return {shelter:p.shelter, social:p.social, explore:p.explore, caution:p.caution, voice:p.voice}
}

function mood (p, previous, secondsAway, health, night, elapsed) {
  const goal = clamp((secondsAway / 60) * p.social + (20 - health) / 20 + (night ? p.caution * .3 : 0))
  const anxiety = previous + (goal - previous) * (1 - Math.exp(-elapsed / 8))
  return { anxiety, mood: anxiety > .7 ? 'alarmed' : anxiety > .32 ? 'uneasy' : 'calm' }
}

function choices (bot, p, state) {
  const bag = {}
  for (const i of bot.inventory.items()) bag[i.name] = (bag[i.name] || 0) + i.count
  const list = []
  const add = (score, command, reason) => list.push({ score, command, reason })
  const find = re => Object.keys(bag).find(k => re.test(k))
  const pick = find(/_pickaxe$/)
  const log = find(/_log$/)
  const wood = Object.keys(bag).filter(k=>k.endsWith('_planks')).sort((a,b)=>bag[b]-bag[a])[0]
  const count = bag[wood] || 0
  const food = find(/^(bread|apple|carrot|baked_potato|cooked_(beef|porkchop|chicken|mutton|rabbit|salmon|cod))$/)
  if (bot.food <= 16 && food) add(160, 'eat ' + food, 'hunger')
  if (state.away >= 30 && state.tracked && state.distance < 95) {
    add(40 + p.social * 45 + state.anxiety * 30, 'come', 'regroup')
  }
  const night = bot.time?.isDay === false
  const build = !state.built && (p.shelter >= .7 || night)
  const table = bot.findBlock({matching:bot.registry.blocksByName.crafting_table.id,maxDistance:5})
  if (table) state.workbench=table.position
  if (!table && state.workbench && bot.blockAt(state.workbench)?.name!=='crafting_table') {
    state.table=false
    delete state.workbench
  }
  if (!table && state.workbench && bot.blockAt(state.workbench)?.name==='crafting_table' &&
      bot.entity.position.distanceTo(state.workbench)<18 && (!pick || (bag.cobblestone>=3 && !find(/_sword$/)))) {
    const q=state.workbench
    add(81,'go '+[q.x+.5,q.y+1,q.z+.5].join(' '),'return to workbench')
  }
  const needsWood = !pick || build || !find(/_sword$/)
  if (needsWood && log && count < (build ? 23 : 8)) add(99, 'craft ' + log.replace('_log','_planks') + ' 4', 'stock planks')
  if (needsWood && !log && count < (build ? 23 : 8)) add(count < 3 ? 94 : 65, 'collect', 'gather timber')
  if (!table && bag.crafting_table) add(106, 'place crafting_table', 'set up camp')
  if (!table && !bag.crafting_table && count >= 4 && !state.table && needsWood) add(94, 'craft crafting_table', 'workbench')
  if ((!pick || !find(/_sword$/)) && !(bag.stick >= 2) && count >= 2) add(91, 'craft stick 4', 'handles')
  if (!pick && table && count >= 3 && bag.stick >= 2) add(98, 'craft wooden_pickaxe', 'first pick')
  const stone = bag.cobblestone || 0
  if (pick && stone < 8 && !state.stocked) add(76, 'collect stone 3', 'stone supply')
  if (table && stone >= 3 && bag.stick >= 2 && pick && !find(/^(stone|iron|diamond|netherite)_pickaxe$/)) add(90,'craft stone_pickaxe','upgrade')
  if (table && stone >= 2 && bag.stick && !find(/_sword$/)) add(89,'craft stone_sword','defense')
  if (build && count >= 23) add(82 + p.shelter * 24, 'shelter ' + wood, 'shelter')
  if (pick && !bag.coal && !bag.torch) add(58 + p.caution * 12,'collect coal_ore 2','fuel')
  if (bag.coal && !bag.stick && count>=2 && !bag.torch) add(85,'craft stick 4','torch handles')
  if (bag.coal && bag.stick && !bag.torch) add(93,'craft torch 4','lighting')
  if (bag.torch && !state.lit && (state.built || night)) add(90,'place torch','light camp')
  if (find(/^(stone|iron|diamond|netherite)_pickaxe$/) && !bag.raw_iron && !bag.iron_ingot) add(66,'collect iron_ore 3','iron')
  if (table && stone >= 8 && !state.furnace && !bag.furnace) add(72,'craft furnace','smelting')
  if (bag.furnace) add(80,'place furnace','set up furnace')
  if (table && pick && !bag.shield && bag.iron_ingot && count>=6 && bot.inventory.slots?.[45]?.name!=='shield') add(97,'craft shield','protection')
  if (bag.shield && bot.inventory.slots?.[45]?.name !== 'shield') add(115,'guard','equip shield')
  if (state.explore && !night && bot.food > 8) add(15 + p.explore * 50, state.explore, 'scout')
  return list.sort((a,b) => b.score - a.score)
}

function scheduler (bot, owner, event, dispatch, play, p) {
  let last = 0, away, reported, next = 0, chatUntil = 0, lastRequest = 0, intent
  const state = { anxiety:0, mood:'calm' }
  const cooldown = new Map()
  const misses = new Map()
  function sample (now) {
    const player = bot.players[owner]?.entity
    const d = player?.position.distanceTo(bot.entity.position) ?? Infinity
    if (d <= 24) {
      if (reported) event('reunited',Math.round(d))
      away = null
      reported = false
    } else away ??= now
    state.away = away == null ? 0 : (now - away) / 1000
    state.distance = Math.round(d)
    state.tracked = !!player
    if (state.away >= 30 && !reported) {
      reported = true
      event('separated',{distance:state.distance,tracked:state.tracked})
    }
    const feeling = mood(p,state.anxiety,state.away,bot.health,bot.time?.isDay === false,last ? (now-last)/1000 : 1)
    if (feeling.mood !== state.mood) event('mood',feeling.mood)
    Object.assign(state,feeling)
    last = now
  }
  function tick (now, idle) {
    if (now-last < 1000) return
    sample(now)
    if (state.dimension!==bot.game.dimension) {
      for (const k of ['home','table','workbench','lit','built','previous','furnace']) delete state[k]
      state.dimension=bot.game.dimension
    }
    if (!idle || play === 'command' || now < Math.max(next,chatUntil)) return
    next = now + 3000
    const center = bot.entity.position.floored()
    state.explore = null
    if (!state.home) state.home = center
    // Only scout known, level destinations near the starting area.
    for (const [x,z] of [[6,0],[0,6],[-6,0],[0,-6]]) {
      const q = center.offset(x,0,z)
      if (q.distanceTo(state.home)>18 || q.equals(state.previous || center)) continue
      if (bot.blockAt(q.offset(0,-1,0))?.name === 'grass_block' && [0,1].every(y=>bot.blockAt(q.offset(0,y,0))?.name==='air')) {
        state.explore='go '+[q.x+.5,q.y,q.z+.5].join(' ')
        break
      }
    }
    const options = choices(bot,p,state)
    const choice = options.find(c => (cooldown.get(c.command)||0) <= now)
    if (!choice) {
      if (now-lastRequest >= 12000) { event('decision_needed','No eligible local plan'); lastRequest=now }
      return
    }
    intent = choice
    if (choice.reason==='scout') state.previous=center
    event('intention', { ...choice, mood:state.mood })
    cooldown.set(choice.command,now+5000)
    dispatch(choice.command,text=>{
      if (/Heading to/.test(text)) return
      const failed = /failed|unconfirmed|no |missing|blocked|unsafe|need |deviation|stopped|unable|no pickup|timeout|only |refused|unchanged|incomplete|change: \S+ 0|Mined 0/i.test(text)
      const n = failed ? (misses.get(choice.command)||0)+1 : 0
      misses.set(choice.command,n)
      if (failed) {
        cooldown.set(choice.command,Date.now()+Math.min(120000,10000*2**Math.min(n,4)))
        event('decision_needed',{command:choice.command,attempt:n,text})
      } else {
        if (/Placed crafting_table/.test(text)) state.table=true
        if (/Placed furnace/.test(text)) state.furnace=true
        if (/Placed torch/.test(text)) state.lit=true
        if (/Shelter complete/.test(text)) state.built=true
        if (choice.reason==='regroup') cooldown.set('come',Date.now()+60000)
      }
      if (bot.inventory.items().some(i=>i.name==='cobblestone'&&i.count>=8)) state.stocked=true
    },true)
  }
  return { tick, chat:()=>{chatUntil=Date.now()+3500}, status:()=>({play,profile:p,state,intent}) }
}
module.exports={profile,mood,choices,scheduler}
