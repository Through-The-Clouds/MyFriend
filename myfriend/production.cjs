// Build a bill of materials against a virtual inventory before changing the world.
function plan (bot, name, amount, scan) {
  const stock = new Map()
  const add = (key,n) => stock.set(key,(stock.get(key)||0)+n)
  for(const i of bot.inventory.items())add(i.name,i.count)
  const steps=[]
  const cache=new Map()
  function nearby(id){
    if(!cache.has(id))cache.set(id,scan([id],20))
    return cache.get(id)
  }
  const id=k=>bot.registry.itemsByName[k].id
  const key=i=>bot.registry.items[i.id].name
  function source(k){
    if(k==='raw_iron')return ['iron_ore','deepslate_iron_ore']
    if(k==='cobblestone')return ['stone']
    if(k.endsWith('_log'))return [k]
  }
  function make(k,n,depth){
    if(depth>6)throw Error('Recipe chain too deep.')
    if(k==='iron_ingot'){
      const input='raw_iron'
      need(input,n,depth+1)
      steps.push({verb:'smelt',name:input,count:n})
      add(k,n);return
    }
    const sources=source(k)
    if(sources){
      let left=n
      for(const block of sources){
        const count=Math.min(left,nearby(block).length)
        if(!count)continue
        const tools=bot.registry.blocksByName[block].harvestTools
        if(tools&&!bot.inventory.items().some(i=>tools[i.type]&&!i.enchants?.some(e=>e.name==='silk_touch')))
          throw Error('Need a suitable non-Silk Touch pickaxe for '+block)
        steps.push({verb:'collect',name:block,count,output:k})
        add(k,count);left-=count
        if(!left)return
      }
      throw Error('Need '+left+' more '+k+' within 20 blocks.')
    }
    const recipes=bot.recipesAll(id(k),null,true)
    const options=recipes.map(recipe=>{
      const batches=Math.ceil(n/recipe.result.count)
      const parts=recipe.delta.filter(i=>i.count<0).map(i=>[key(i),-i.count*batches])
      return {recipe,batches,parts,cost:parts.reduce((sum,[m,c])=>sum+Math.max(0,c-(stock.get(m)||0)),0)}
    }).sort((a,b)=>a.cost-b.cost)
    let problem
    for(const opt of options){
      const saved=new Map(stock),index=steps.length
      try{
        for(const [m,c] of opt.parts.sort(([a],[b])=>Number(a==="iron_ingot")-Number(b==="iron_ingot")))need(m,c,depth+1)
        steps.push({verb:'craft',name:k,count:opt.batches*opt.recipe.result.count,recipe:opt.recipe})
        add(k,opt.batches*opt.recipe.result.count)
        return
      }catch(err){
        problem??=err
        stock.clear();saved.forEach((v,m)=>stock.set(m,v));steps.length=index
      }
    }
    throw problem||Error('Missing '+k)
  }
  function need(k,n,depth){
    const missing=n-(stock.get(k)||0)
    if(missing>0){
      if(!source(k)&&!['stick','iron_ingot'].includes(k)&&!k.endsWith('_planks'))throw Error('Missing '+k)
      make(k,missing,depth)
    }
    add(k,-n)
  }
  make(name,amount,0)
  if(steps.some(s=>s.recipe?.requiresTable)&&!nearby('crafting_table').length)throw Error('No crafting table within 20 blocks.')
  if(steps.some(s=>s.verb==='smelt')&&!nearby('furnace').length)throw Error('No furnace within 20 blocks.')
  return steps
}
async function smelt(bot,block,count,active){
  const f=await bot.openFurnace(block)
  function check(){if(!active())throw Error('Stopped.')}
  try{
    await bot.waitForTicks(4);check()
    if(f.inputItem()||f.outputItem())throw Error('Furnace occupied. Clear input and output first.')
    if(!f.fuelItem()&&!f.fuel&&!block.getProperties().lit)throw Error('Furnace needs fuel.')
    await f.putInput(bot.registry.itemsByName.raw_iron.id,null,count)
    let last=0,waiting=0
    while(true){
      check()
      const out=f.outputItem()
      if(out&&out.name!=='iron_ingot')throw Error('Furnace output changed.')
      if(out?.count>=count){await f.takeOutput();break}
      if((out?.count||0)>last){last=out.count;waiting=0}
      if(++waiting>90)throw Error('Smelting stalled. Check fuel and furnace contents.')
      await bot.waitForTicks(5)
    }
  }finally{await f.close()}
}
module.exports={plan,smelt}
