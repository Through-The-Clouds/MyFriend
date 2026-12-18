const {Vec3}=require('vec3')
async function action(bot,msg,active){
 const [verb,key,...args]=msg.split(' ')
 if(verb==='guard'){
  const shield=bot.inventory.items().find(i=>i.name==='shield')
  if(!shield)return 'Missing shield.'
  await bot.equip(shield,'off-hand')
  return 'Shield equipped.'
 }
 if(verb==='shelter')return require('./adaptive.cjs').shelter(bot,key,active)
 if(verb==='go'||verb==='adapt'){
  const xyz=[key,...args].map(Number)
  if(xyz.length!==3||!xyz.every(Number.isFinite))return 'Use go x y z'
  const q=new Vec3(...xyz)
  if(q.distanceTo(bot.entity.position)>96)return 'Too far.'
  return require('./adaptive.cjs').travel(bot,q,active,()=>false,verb==='adapt')
 }
 if(verb==='sleep'){
  if(bot.game.dimension!=='overworld')return 'Cannot sleep here.'
  const bed=bot.findBlock({matching:b=>b.name.endsWith('_bed'),maxDistance:3})
  if(!bed)return 'No nearby bed.'
  await bot.sleep(bed);return 'Sleeping.'
 }
 const item=bot.inventory.items().find(i=>i.name===key)
 if(!item)return 'Missing '+key
 if(verb==='eat'){
  if(!bot.registry.foodsByName[key]||bot.food>=20)return 'Cannot eat that now.'
  await bot.equip(item,'hand');if(active())await bot.consume()
  return 'Food: '+bot.food
 }
 if(!/^(crafting_table|furnace|chest|torch|cobblestone|dirt|[a-z_]+_planks)$/.test(key))return 'Unsupported block.'
 const pos=bot.entity.position.floored()
 for(const [x,z] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){
  const q=pos.offset(x,0,z),b=bot.blockAt(q.offset(0,-1,0))
  if(!b||!b.shapes.some(s=>s.join()==='0,0,0,1,1,1')||bot.blockAt(q)?.name!=='air'||!bot.canSeeBlock(b))continue
  if(Object.values(bot.entities).some(e=>e.position.xzDistanceTo(q.offset(.5,0,.5))<.85))continue
  await bot.equip(item,'hand')
  if(!active())return
  await bot.placeBlock(b,new Vec3(0,1,0))
  if(bot.blockAt(q)?.name===key)bot.awareness?.mark(q,key,true)
  return 'Placed '+key+' at '+q
 }
 return 'No clear placement spot.'
}
module.exports=action
