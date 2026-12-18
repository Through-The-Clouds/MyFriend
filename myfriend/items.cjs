const { hit } = require('./reach.cjs')
const { search } = require('./terrain.cjs')
const { navigate } = require('./navigate.cjs')
const verbs = new Set(['plan','find','collect','craft','give','equip','store','take'])
const logs = /^(oak|spruce|birch|jungle|acacia|dark_oak|cherry|mangrove)_log$/
function parse (msg) {
  const [verb, raw, amount, extra] = msg.split(' ')
  if (!verbs.has(verb)) return
  const name = raw?.toLowerCase().replace(/^minecraft:/,'')
  const count = Number(amount ?? 1)
  if (extra || (!name && !['collect','craft','give'].includes(verb)) ||
      (amount && (['equip','find'].includes(verb) || !/^[1-9]\d?$/.test(amount) || count > 64))) {
    return { error: 'Use '+verb+' <id>'+(['equip','find'].includes(verb)?'':' [1-64]') }
  }
  return {verb,name,count}
}
function total (items,name) {
  return items.filter(i=>i.name===name).reduce((n,i)=>n+i.count,0)
}
function pick (b,items) {
  return [null,...items].filter(i=>b.canHarvest(i?.type??null))
    .sort((a,c)=>b.digTime(a?.type)-b.digTime(c?.type))[0]
}
async function execute (bot,cmd,active,player,visible,report=()=>{}) {
  const {verb,count}=cmd
  let {name}=cmd
  const items=()=>bot.inventory.items()
  const have=id=>total(items(),id)
  const pos=()=>bot.entity.position
  const check=()=>{if(!active())throw Error('Stopped.')}
  const move=async p=>{
    check()
    await navigate(bot,p,active,()=>false)
    check()
  }
  const scan=(ids,radius=20)=>bot.findBlocks({
    matching:ids.map(id=>bot.registry.blocksByName[id].id),maxDistance:radius,count:64
  }).sort((a,b)=>a.distanceTo(pos())-b.distanceTo(pos()))
  const sight=(from,p)=>hit(bot,from,p)
  // Recheck the actual stopping position and try another stance if necessary.
  async function approach (points,allowed=()=>true) {
    if(!points.length)return
    const tried=new Set()
    const select=q=>points.find(p=>q.distanceTo(p)<6&&allowed(p,q)&&sight(q,p))
    for(let attempt=0;attempt<=3;attempt++){
      check()
      const point=select(pos())
      if(point)return bot.blockAt(point)
      if(attempt===3)break
      const path=search(bot,n=>{
        if(n.mode!=='walk'||tried.has(n.p.toString()))return false
        const q=n.p.offset(.5,n.rise,.5)
        return q.distanceTo(pos())>.95&&!!select(q)
      },3500)
      if(!path)return
      const goal=path.at(-1).p
      tried.add(goal.floored().toString())
      await move(goal)
    }
  }
  if(verb==='find'||verb==='collect'){
    if(name&&!Object.hasOwn(bot.registry.blocksByName,name))return 'Unknown block: '+name
    if(['air','cave_air','void_air'].includes(name))return 'Choose a non-air block.'
    if(verb==='find'){
      const list=scan([name],32).slice(0,3)
      return list.length?name+' '+list.map(p=>p+' at '+pos().distanceTo(p).toFixed(1)+'m').join('; '):'No '+name+' detected within 32 blocks.'
    }
    if(name&&['air','cave_air','void_air','water','lava'].includes(name))return 'Not a harvestable block.'
    const ids=name?[name]:Object.keys(bot.registry.blocksByName).filter(id=>logs.test(id))
    const gains=new Map()
    let done=0,reason=''
    while(done<count){
      check()
      if(!bot.inventory.emptySlotCount()){reason='Inventory full.';break}
      const danger=['water','lava','gravel','sand','red_sand','suspicious_sand','suspicious_gravel']
      const hazard=p=>[[0,1,0],[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]].some(d=>danger.includes(bot.blockAt(p.offset(...d))?.name))
      const points=scan(ids).filter(p=>{
        if(hazard(p))return false
        if(bot.awareness?.protected(p))return false
        if(!logs.test(bot.blockAt(p).name))return true
        if(bot.placedLogs?.has(bot.game.dimension+p.toString()))return false
        const leaf=bot.blockAt(p).name.replace('_log','_leaves')
        return bot.findBlock({point:p,maxDistance:4,matching:bot.registry.blocksByName[leaf].id,useExtraInfo:b=>!b.getProperties().persistent})
      })
      const safe=(p,q)=>!(p.y<Math.floor(q.y)&&Math.abs(p.x+.5-q.x)<.8&&Math.abs(p.z+.5-q.z)<.8)
      const b=await approach(points,safe)
      check()
      if(!b||!ids.includes(b.name)){reason=points.length?'Targets detected but blocked or unsafe to reach.':'No matching blocks within 20 blocks.';break}
      const p=b.position
      if(!b.diggable||b.hardness<0||!b.shapes.length||/chest|barrel|shulker|furnace|hopper|dispenser|dropper|smoker|spawner|beehive|bee_nest/.test(b.name)||
        !safe(p,pos())||hazard(p)){
        reason='Unsafe or protected block at '+p;break
      }
      const tool=pick(b,items().filter(i=>!cmd.output||!i.enchants?.some(e=>e.name==="silk_touch")).filter(i=>i.name.endsWith('_axe')||i.name.endsWith('_pickaxe')||i.name.endsWith('_shovel')||i.name.endsWith('_hoe')||i.name==='shears'))
      if(tool===undefined){reason='Missing harvest tool for '+b.name;break}
      if(tool)await bot.equip(tool,'hand')
      else if(bot.heldItem)await bot.unequip('hand')
      check()
      if(!bot.canDigBlock(b)||!sight(pos(),p)||bot.blockAt(p)?.type!==b.type){reason='Target changed or out of reach.';break}
      const before=items().map(i=>({name:i.name,count:i.count}))
      await bot.dig(b,true,sight(pos(),p).normal)
      check()
      await bot.waitForTicks(12)
      check()
      if(bot.blockAt(p)?.type===b.type){reason='Block unchanged.';break}
      done++
      const expected=new Set([cmd.output,b.name,...(b.drops||[]).map(id=>bot.registry.items?.[id]?.name)].filter(Boolean))
      const overrides={stone:'cobblestone',iron_ore:'raw_iron',deepslate_iron_ore:'raw_iron',coal_ore:'coal',grass_block:'dirt',copper_ore:'raw_copper',diamond_ore:'diamond'}
      if(overrides[b.name])expected.add(overrides[b.name])
      const picked=()=>[...expected].some(k=>have(k)>total(before,k))
      const drop=!picked()&&bot.nearestEntity(e=>e.name==='item'&&e.position.distanceTo(p.offset(.5,.5,.5))<3&&
        (!e.getDroppedItem?.()||expected.has(e.getDroppedItem().name)))
      if(drop&&drop.position.distanceTo(pos())<7){
        const goal=drop.position.floored().offset(.5,0,.5)
        if(search(bot,goal,300))await move(goal)
      }
      await bot.waitForTicks(10)
      check()
      for(let wait=0;wait<4&&!picked();wait++){
        await bot.waitForTicks(5)
        check()
      }
      let gained=false
      for(const key of new Set(items().map(i=>i.name))){
        const delta=have(key)-total(before,key)
        if(delta>0&&expected.has(key)){gains.set(key,(gains.get(key)||0)+delta);gained=true}
      }
      if(!gained){reason='No pickup confirmed.';break}
    }
    return ('Mined '+done+'/'+count+'. '+[...gains].map(([k,n])=>k+' +'+n).join(', ')+' '+reason).trim()
  }
  if(!name&&verb==='craft')name=items().find(i=>logs.test(i.name))?.name.replace('_log','_planks')
  if(!name&&verb==='give')name=items().find(i=>i.name.endsWith('_planks'))?.name
  if(!name)return verb==='give'?'No planks in inventory.':'No logs in inventory.'
  if(!Object.hasOwn(bot.registry.itemsByName,name))return 'Unknown item: '+name
  const type=bot.registry.itemsByName[name].id
  const before=have(name)
  if(verb==='plan'||verb==='craft'&&!cmd.recipe&&cmd.name&&!bot.recipesFor(type,null,count,true).length){
    const production=require('./production.cjs')
    const steps=production.plan(bot,name,count,scan)
    const summary=steps.map(s=>s.verb+' '+s.name+' x'+s.count).join(' -> ')
    if(verb==='plan')return summary.slice(0,230)
    report(summary.slice(0,230))
    for(const step of steps){
      check()
      const output=step.output||(step.verb==='smelt'?'iron_ingot':step.name)
      const initial=have(output)
      if(step.verb==='smelt'){
        const furnace=await approach(scan(['furnace'],20))
        check()
        if(furnace?.name!=='furnace')throw Error('No accessible furnace.')
        report('Smelting '+step.count+' raw iron.')
        await production.smelt(bot,furnace,step.count,active)
      }else{
        const result=await execute(bot,step,active,player,visible)
        check()
        if(have(output)-initial<step.count)throw Error(result)
      }
      check()
      if(have(output)-initial<step.count)throw Error('Missing '+output+' after '+step.verb)
    }
    return 'Crafted '+name+' x'+(have(name)-before)
  }
  if(verb==='craft'){
    let table,recipe=cmd.recipe||bot.recipesFor(type,null,count,null)[0]
    if(!recipe||recipe.requiresTable){
      recipe=cmd.recipe||bot.recipesFor(type,null,count,true)[0]
      if(!recipe)return 'Missing ingredients or no recipe for '+name
      table=await approach(scan(['crafting_table'],20))
      if(table?.name!=='crafting_table')return 'Need a reachable crafting table within 20 blocks.'
    }
    const batches=Math.ceil(count/recipe.result.count)
    for(let n=0;n<batches;n++){
      check()
      const prior=have(name)
      await bot.craft(recipe,1,table)
      for(let i=0;i<8&&have(name)<prior+recipe.result.count;i++){
        check()
        await bot.waitForTicks(3)
      }
      if(have(name)<prior+recipe.result.count)return 'Unconfirmed inventory change: '+name+' '+(have(name)-before)
    }
    return 'Inventory change: '+name+' '+(have(name)-before)
  }
  if(verb!=='take'&&before<count)return 'Only '+before+' '+name+' available.'
  if(verb==='equip'){
    await bot.equip(items().find(i=>i.name===name),'hand')
    return 'Holding '+bot.heldItem?.name
  }
  if(verb==='give'){
    const e=player()
    if(!e)return 'Player not visible.'
    if(!visible(e)||pos().distanceTo(e.position)>3)await move(e.position.clone())
    const near=()=>player()===e&&visible(e)&&pos().distanceTo(e.position)<=3
    if(!near())return 'Cannot reach player.'
    await bot.lookAt(e.position.offset(0,1,0),true)
    check()
    if(!near())return 'Delivery cancelled.'
    const n=cmd.name?count:Math.min(4,before)
    await bot.toss(type,null,n)
    return 'Tossed '+name+' x'+n+' toward you.'
  }
  const b=await approach(scan(['chest','barrel'],12))
  check()
  if(!['chest','barrel'].includes(b?.name))return 'No accessible chest or barrel within 12 blocks.'
  const face=sight(pos(),b.position)
  if(!face)return 'Container out of sight.'
  const box=await bot.openContainer(b,face.normal,face.cursor)
  try{
    check()
    if(verb==='take'&&total(box.containerItems(),name)<count)return 'Not enough '+name+' in container.'
    await box[verb==='store'?'deposit':'withdraw'](type,null,count)
  }finally{await box.close()}
  // Mineflayer copies the container's player slots back on window close.
  for(let t=0;t<8&&have(name)===before;t++)await bot.waitForTicks(1)
  return 'Container '+b.position+' inventory change: '+name+' '+(have(name)-before)
}
module.exports={parse,execute,pick,total}
