// Terminal-only JSON observations. No disk logging or external API calls.
module.exports=function sense(bot,owner,visible){
  const near=Object.values(bot.entities).filter(e=>e!==bot.entity&&e.position)
  const player=bot.players[owner]?.entity||near.find(e=>e.username===owner)
  const pos=v=>v?.floored().toArray()
  function area(p){
    const b=bot.blockAt(p.offset(0,-.1,0))
    return {position:pos(p),ground:b?.name,biome:b?.biome?.name,
      nearby:near.filter(e=>e!==player&&p.distanceTo(e.position)<=16)
        .sort((a,b)=>p.distanceTo(a.position)-p.distanceTo(b.position)).slice(0,8)
        .map(e=>[e.name,pos(e.position),visible(e)])}
  }
  return {time:bot.time?.timeOfDay,dimension:bot.game.dimension,
    self:{...area(bot.entity.position),health:bot.health,food:bot.food},
    ownerListed:!!bot.players[owner],playerEntities:near.filter(e=>e.type==='player').length,
    owner:player?{...area(player.position),inSight:visible(player),held:player.heldItem?.name}:null,
    items:bot.inventory.items().map(i=>[i.name,i.count])}
}
