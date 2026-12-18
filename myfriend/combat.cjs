const hostile = new Set(['creeper','zombie','drowned','husk','skeleton','stray','spider','cave_spider','witch','pillager','zombie_villager','wither_skeleton','vindicator','silverfish','phantom','blaze','slime'])
function cooldown (name='') {
  if (name.endsWith('_sword')) return 650
  if (name.endsWith('_axe')) return 1300
  return 850
}
function safeStep (bot, dx, dz) {
  const p=bot.entity.position
  for (const dist of [.45,1,1.6]) {
    const q=p.offset(dx*dist,0,dz*dist).floored()
    const b=bot.blockAt(q.offset(0,-1,0))
    if (!b || !b.shapes.some(s=>s.join()==='0,0,0,1,1,1') || /magma|cactus|campfire|powder_snow/.test(b.name)) return false
    if (![0,1].every(y=>bot.blockAt(q.offset(0,y,0))?.name==='air')) return false
  }
  return true
}
function combat (bot,visible,event,interrupt) {
  let fuseUntil=0
  let attack=0, shield=false, control, last=0, notice=0, pending=false, leap=0, previous, active=false
  function move (key) {
    if (control && control!==key) bot.setControlState(control,false)
    if (key) bot.setControlState(key,true)
    control=key
  }
  function guard (up) {
    if (up===shield) return
    if (up) bot.activateItem(true)
    else bot.deactivateItem()
    shield=up
  }
  function reset () {
    move(null)
    guard(false)
    active=false
  }
  function tick (now) {
    if (pending || now-last<100) return active
    last=now
    const me=bot.entity
    const enemy=bot.nearestEntity(e=>hostile.has(e.name) && e.type!=='player' &&
      e.position.distanceTo(me.position)<10 && visible(e))
    if (!enemy || bot.currentWindow || me.isInLava || (me.isInWater && bot.oxygenLevel<=4)) {
      if (active) reset()
      return false
    }
    const diff=enemy.position.minus(me.position)
    const distance=diff.norm()
    const ranged=['skeleton','stray','pillager','blaze'].includes(enemy.name)
    const creeper=enemy.name==='creeper'
    if (now-notice>3500) {
      const speed=previous && previous.id===enemy.id && now-previous.time<5000 ? (previous.distance-distance)*1000/(now-previous.time) : null
      event('danger',{name:enemy.name,distance:+distance.toFixed(1),closingSpeed:speed,position:enemy.position.floored().toArray()})
      previous={id:enemy.id,distance,time:now}
      notice=now
    }
    if (distance>(ranged?9:creeper?5:3.8)) { if(active)reset(); return false }
    if (!active) { interrupt(); active=true }
    bot.lookAt(enemy.position.offset(0,enemy.height*.6,0),true).catch(()=>{})
    const length=Math.hypot(diff.x,diff.z)||1
    const x=diff.x/length,z=diff.z/length
    const retreat=creeper || bot.health<=7
    let direction
    if (retreat && safeStep(bot,-x,-z)) direction='back'
    else if (ranged && distance>3 && safeStep(bot,z,-x)) direction='left'
    else if (!retreat && distance>2.65 && safeStep(bot,x,z)) direction='forward'
    move(direction)
    const weapon=bot.inventory.items().filter(i=>/_(sword|axe)$/.test(i.name))
      .sort((a,b)=>Number(b.name.endsWith('_sword'))-Number(a.name.endsWith('_sword')))[0]
    if (weapon && bot.heldItem?.slot!==weapon.slot && !bot.targetDigBlock) {
      guard(false)
      pending=true
      bot.equip(weapon,'hand').catch(e=>event('combat_error',e.message)).finally(()=>{pending=false})
      return true
    }
    const ready=now-attack>=cooldown(bot.heldItem?.name)
    const hit=!(creeper && now<fuseUntil && bot.inventory.slots[45]?.name==='shield') && distance<2.9 && ready && !bot.targetDigBlock
    guard(!hit && bot.inventory.slots[45]?.name==='shield' && (ranged || retreat || distance<3))
    if (hit) {
      if (!retreat && me.onGround && !me.isInWater && now-leap>2200 && distance<2.5 &&
          bot.blockAt(me.position.offset(0,2,0))?.name==='air' && bot.blockAt(me.position.offset(0,3,0))?.name==='air') {
        leap=now
        bot.setControlState('jump',true)
        bot.setControlState('jump',false)
        return true
      }
      if (now-leap<600 && me.velocity.y>=0) return true
      attack=now
      bot.attack(enemy)
      event('strike',{target:enemy.name,falling:!me.onGround && me.velocity.y<0})
    }
    return true
  }
  function fuse (pos) {
    const p=bot.entity.position
    if (Math.hypot(p.x-pos[0],p.y-pos[1],p.z-pos[2])<6) fuseUntil=Date.now()+1650
  }
  return {tick,reset,fuse}
}
module.exports={combat,cooldown,safeStep}
