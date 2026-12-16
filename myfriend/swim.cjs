const dirs=[[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,-1,0],[0,1,0]]
function route(bot,end,{surface=false}={}){
 const p=bot.entity.position, cache=new Map()
 function at(v){
  const k=v.floored().toString()
  if(!cache.has(k))cache.set(k,bot.blockAt(v,false))
  return cache.get(k)
 }
 const wet=v=>at(v)?.name==='water'
 const open=v=>at(v)?.shapes.length===0&&!['lava','fire','powder_snow'].includes(at(v)?.name)
 const queue=[],seen=new Set()
 function push(q,parent){
  const k=q.toString()
  if(seen.has(k)||!wet(q))return
  seen.add(k);queue.push({q,parent})
 }
 const here=p.floored().offset(.5,0,.5)
 if(wet(here))push(here)
 else for(let x=-2;x<=2;x++)for(let z=-2;z<=2;z++){
  const q=here.offset(x,0,z)
  if(q.distanceTo(p)>2.25)continue
  for(const v of [q,q.offset(0,-1,0)]){
   if(!wet(v))continue
   const delta=q.minus(p)
   if([.25,.5,.75,1].every(t=>[.1,1.1].every(h=>open(p.plus(delta.scaled(t)).offset(0,h,0)))))push(v)
  }
 }
 let best,score=Infinity
 for(let i=0;i<queue.length&&i<8192;i++){
  const node=queue[i],q=node.q
  const above=q.offset(0,1,0)
  if(surface){
   if(at(above)?.name==='air'&&open(above.offset(0,1,0))){best=node;break}
  }else{
   const dist=q.distanceTo(end)
   if(dist<.95){best=node;break}
   if(dist<score&&dist<p.distanceTo(end)-1){
    const exit=dirs.slice(0,4).some(dir=>{
     const v=q.offset(...dir)
     return [0,1].some(y=>{
      const foot=v.offset(0,y,0)
      return foot.distanceTo(end)<dist&&!wet(foot)&&open(foot)&&open(foot.offset(0,1,0))&&at(foot.offset(0,-1,0))?.shapes.some(s=>s[4]===1)
     })
    })
    if(exit){best=node;score=dist}
   }
  }
  for(const dir of dirs)push(q.offset(...dir),node)
 }
 if(!best)return
 const path=[]
 for(let node=best;node;node=node.parent)path.unshift(node.q)
 if(!surface&&path.length<2&&!wet(here))return
 return path.filter((v,i)=>!i||i===path.length-1||!v.minus(path[i-1]).equals(path[i+1].minus(v)))
}
async function swim(bot,path,alive,end){
 bot.clearControlStates()
 let i=0,stuck=0,closest=Infinity,tries=0,escape=false
 const tick=()=>bot.waitForTicks(1)
 console.log('Water route',path.map(v=>v.toString()))
 for(let t=0;t<900&&alive();t++){
  const e=bot.entity,p=e.position,v=e.velocity,wet=e.isInWater
  if(t%40===0)console.log(p.toString(),wet,i,e.metadata[6]);if(!escape&&wet&&bot.oxygenLevel<=7){
   const air=route(bot,end,{surface:true})
   if(air){path=air;i=0;escape=true;closest=Infinity;stuck=0}
  }
  const q=path[i],d=q.minus(p),dy=d.y+.18
  const dist=Math.hypot(d.x,d.z)
  if(dist<.21&&Math.abs(dy)<.18){
   console.log('Waypoint reached',p.toString(),bot.oxygenLevel)
   closest=Infinity;stuck=0
   if(++i===path.length){
    bot.clearControlStates()
    if(escape){
     bot.setControlState('jump',true)
     for(let j=0;j<60&&alive()&&bot.oxygenLevel<17;j++)await tick()
     bot.clearControlStates()
     throw Error('Returned to the surface for air.')
    }
    return
   }
   continue
  }
  const remaining=Math.hypot(dist,dy)
  if(remaining<closest-.035){closest=remaining;stuck=0}else stuck++
  if(stuck>38){
   const next=tries++<2&&route(bot,end,{surface:escape})
   if(!next)throw Error('Water route blocked.')
   path=next;i=0;closest=Infinity;stuck=0;continue
  }
  const dx=d.x-v.x*(wet?3:1),dz=d.z-v.z*(wet?3:1)
  await bot.look(Math.atan2(-dx,-dz),Math.atan2(dy,Math.max(.15,dist)),true)
  if(!alive())return
  bot.setControlState('forward',Math.hypot(dx,dz)>.04)
  bot.setControlState('sprint',wet)
  bot.setControlState('jump',wet&&dy>v.y*4+.025)
  await tick()
 }
 throw Error('Swimming timed out.')
}
module.exports={route,swim}
