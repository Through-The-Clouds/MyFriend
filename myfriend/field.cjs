const {Vec3}=require('vec3')
const {hit}=require('./reach.cjs')
module.exports=async(bot,line,alive)=>{
 const [op,key,...args]=line.split(' ')
 const p=bot.entity.position
 if(op==="woods")return bot.findBlocks({matching:bot.registry.blocksArray.filter(b=>b.name.endsWith("_log")).map(b=>b.id),maxDistance:100,count:6}).map(v=>[bot.blockAt(v).name,v.toArray()])
 if(op==="spawn"&&bot.game.dimension==="overworld"){const b=bot.findBlock({matching:b=>b.name.endsWith("_bed"),maxDistance:3});if(b&&hit(bot,p,b.position)){await bot.activateBlock(b);return b.position.toString()}return "No bed"}
 if(op==="status")return [bot.game.gameMode,bot.health,bot.food,bot.entity.position.toString()]
 if(op==="animals")return Object.values(bot.entities).filter(e=>e!==bot.entity&&e.type!=="object").map(e=>[e.name,e.position.floored().toArray()]).slice(0,16)
 const items=()=>bot.inventory.items()
 const at=v=>bot.blockAt(v)
 if(op==='map'){
  const c=p.floored()
  for(let y=c.y+3;y>=c.y-3;y--){
   const rows=[]
   for(let z=-3;z<=3;z++){
    let r=''
    for(let x=-3;x<=3;x++){
     const b=at(c.offset(x,y-c.y,z))
     r+=({air:'.',grass_block:'g',grass:' ',dirt:'d',stone:'s',crafting_table:'T',furnace:'F',water:'~',oak_leaves:'L',oak_log:'O',torch:'t',cobblestone:'c'})[b.name]||'#'
    }
    rows.push(r)
   }
   console.log(y,rows.join(' '))
  }
  return c.toString()
 }
 if(op==='burn'){
  const fblock=bot.findBlock({matching:bot.registry.blocksByName.furnace.id,maxDistance:5})
  if(!fblock||!hit(bot,p,fblock.position))return 'No furnace in reach'
  const f=await bot.openFurnace(fblock)
  try{
   await bot.waitForTicks(4)
   const view=()=>[f.inputItem()?.name,f.fuelItem()?.name,f.outputItem()?.name,f.outputItem()?.count,f.fuel]
   if(key==='check')return JSON.stringify(view())
   if(key==='take'&&f.outputItem()){await f.takeOutput();return 'Taken'}
   if(f.inputItem()||f.outputItem()||!alive())return JSON.stringify(view())
   const material=items().find(i=>i.name===key),fuel=items().find(i=>i.name===args[0])
   if(!material)return 'No input'
   if(!f.fuelItem()&&!f.fuel&&fuel)await f.putFuel(fuel.type,null,1)
   if(alive()){
    const count=Number(args[1]||1)
    await f.putInput(material.type,null,count)
    bot.awareness?.schedule('Check furnace '+fblock.position,10*count+1)
   }
   return JSON.stringify(view())
  }finally{await f.close()}
 }
 const q=new Vec3(...args.map(Number))
 const b=at(q)
 if(op==="dig"&&[[0,1,0],[0,0,1],[0,0,-1],[1,0,0],[-1,0,0]].some(d=>["water","lava","gravel","sand"].includes(at(q.offset(...d))?.name)))return "unsafe"
 if(op==='dig'&&b.name===key&&['dirt','grass_block','stone','coal_ore','iron_ore','oak_log','oak_leaves'].includes(key)&&bot.canDigBlock(b)&&hit(bot,p,q)&&!(Math.abs(q.x+.5-p.x)<.7999&&Math.abs(q.z+.5-p.z)<.7999&&q.y<p.y)){
  const tool=require('./items.cjs').pick(b,items())
  if(tool===undefined)return 'Need tool'
  if(tool)await bot.equip(tool,'hand')
  if(alive())await bot.dig(b,true,hit(bot,p,q).normal)
  return at(q).name
 }
 if(op==='set'&&b.name==='air'){
  const item=items().find(i=>i.name===key)
  if(!item)return 'Missing item'
  for(const d of [[0,1,0],[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]]){
   const v=new Vec3(...d),ref=at(q.minus(v))
   if(ref.boundingBox!=='block'||!hit(bot,p,ref.position)||['crafting_table','furnace','chest'].includes(ref.name))continue
   await bot.equip(item,'hand')
   if(!alive())return 'Cancelled'
   await bot.placeBlock(ref,v)
   if(at(q)?.name===key)bot.awareness?.mark(q,key,true)
   if(key.endsWith('_log')&&at(q)?.name===key){
    bot.placedLogs??=new Set()
    bot.placedLogs.add(bot.game.dimension+q.toString())
   }
   return at(q).name
  }
 }
 return b.name
}
