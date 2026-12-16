const {plan}=require('./route.cjs')
function pose(bot){
  return bot.entity.metadata?.[6]===3
}
function low(bot,p){
  return bot.blockAt(p.offset(0,1.1,0))?.shapes.some(a=>a[1]<.8)
}
function ladder(b){return b?.name==='ladder'||b?.name==='vine'}
async function localMove(bot,end,alive,crouch,legacy=false){
  const at=p=>bot.blockAt(p,false)
  if(legacy&&bot.findBlocks){const {route,swim}=require("./swim.cjs");const path=route(bot,end);if(path)await swim(bot,path,alive,end)}
  let last=bot.entity.position.clone(),stalled=0
  for(let iter=0;iter<600&&alive();iter++){
    const p=bot.entity.position.clone(),d=end.minus(p)
    const distance=Math.hypot(d.x,d.z)
    const feet=at(p.offset(0,.08,0))
    const water=bot.entity.isInWater||feet?.name==='water'
    const climb=ladder(feet)||ladder(at(p.offset(0,-.25,0)))
    const compact=pose(bot)
    const dir=distance>.01?d.offset(0,-d.y,0).normalize():d.scaled(0)
    const ahead=p.plus(dir.scaled(.65))
    if(distance<.94&&Math.abs(d.y)<.59&&(bot.entity.onGround||water))return 'Arrived!'
    if(p.distanceTo(last)<.06)stalled++;else stalled=0
    last=p
    if(stalled>14)return 'Path blocked. Stopped.'
    if(!water&&!compact&&!climb&&d.y>1.4&&bot.entity.onGround){
      const rungs=[]
      for(let x=-4;x<=4;x++)for(let z=-4;z<=4;z++){
        const b=at(p.offset(x,1.1,z))
        if(!ladder(b))continue
        const approach=b.position.offset(.5,-1,.5)
        if(Math.abs(approach.y-p.y)>.1||approach.distanceTo(end)>p.distanceTo(end)+.5)continue
        rungs.push(approach)
      }
      const q=rungs.sort((a,b)=>a.distanceTo(p)-b.distanceTo(p))[0]
      if(q){
        const delta=q.minus(p)
        if(ladder(at(p.offset(0,1.1,0)))&&q.distanceTo(p)<.35){
          const wall={north:[0,1],south:[0,-1],west:[1,0],east:[-1,0]}[at(p.offset(0,1.1,0)).getProperties().facing]
          if(wall){
            bot.clearControlStates()
            await bot.look(Math.atan2(-wall[0],-wall[1]),0,true)
            if(!alive())return
            bot.setControlState('forward',true)
            bot.setControlState('jump',true)
            await bot.waitForTicks(4)
            continue
          }
        }
        const next=p.plus(delta.normalize().scaled(.32))
        if(at(next.offset(0,-.1,0))?.shapes.length){
          bot.clearControlStates()
          await bot.look(Math.atan2(-delta.x,-delta.z),0,true)
          if(!alive())return
          bot.setControlState('forward',true)
          await bot.waitForTicks(1)
          continue
        }
      }
    }
    if(!compact&&!water&&Math.abs(d.y)<.6&&distance>1&&
       [feet,at(ahead),at(p.plus(dir.scaled(1.1)))].some(b=>b?.name.endsWith('_pressure_plate')&&at(b.position.offset(0,2,0))?.name.includes('piston'))){
      bot.clearControlStates()
      await bot.look(Math.atan2(-d.x,-d.z),0,true)
      if(!alive())return
      bot.setControlState('forward',true)
      await bot.waitForTicks(1)
      continue
    }
    if(water||compact||climb&&!bot.entity.onGround||climb&&(Math.abs(d.y)>.6||d.y>.01)||ladder(at(ahead))&&d.y>.6){
      if(water&&bot.oxygenLevel<6)return 'Low oxygen. Help me leave the water.'
      const up=d.y>.01
      const vertical=climb&&(Math.abs(d.y)>.6||d.y>.01)
      const facing=feet?.getProperties?.().facing
      const wall={north:[0,1],south:[0,-1],west:[1,0],east:[-1,0]}[facing]
      const yaw=vertical&&wall?Math.atan2(-wall[0],-wall[1]):Math.atan2(-d.x,-d.z)
      await bot.look(yaw,water?Math.atan2(d.y,Math.max(.5,distance)):0,true)
      if(!alive())return
      bot.setControlState('sneak',!water&&!vertical&&compact)
      bot.setControlState('sprint',water&&bot.food>6)
      bot.setControlState('forward',vertical?up:distance>.25)
      bot.setControlState('jump',water?(up||d.y>=0&&!low(bot,ahead)&&!compact):vertical&&up)
      await bot.waitForTicks(2)
      continue
    }
    bot.clearControlStates()
    if(!bot.entity.onGround){await bot.waitForTicks(1);continue}
    const r=plan(bot,end,{sneak:crouch()})
    if(!r.frames){
      if(at(ahead)?.name==='water'&&bot.food>6){
        await bot.look(Math.atan2(-d.x,-d.z),0,true)
        if(!alive())return
        bot.setControlState('forward',true);bot.setControlState('sprint',true)
        await bot.waitForTicks(3);continue
      }
      return low(bot,ahead)?'Crawl or swim to enter this low passage.':r.reason
    }
    console.log(r.kind,p.toString(),'=>',r.frames.at(-1).pos.toString())
    await bot.look(r.angle,0,true)
    if(bot.on){
      // Apply each input on the physics tick, even during catch-up ticks.
      const result=await new Promise(resolve=>{
        let i=0
        const timer=setTimeout(()=>finish('Movement timed out.'),8000)
        function finish(message){
          clearTimeout(timer)
          bot.removeListener('physicsTick',tick)
          if(alive())bot.clearControlStates()
          resolve(message)
        }
        function tick(){
          if(!alive())return finish()
          if(pose(bot))return finish()
          if(i&&bot.entity.position.distanceTo(r.frames[i-1].pos)>.7){
            console.log('Trajectory deviation',i,bot.entity.position,r.frames[i-1].pos)
            return finish('Stopped after deviating from the predicted trajectory.')
          }
          if(i===r.frames.length||bot.entity.isInWater||ladder(at(bot.entity.position))||pose(bot))return finish()
          const f=r.frames[i++]
          if(f.angle!==undefined)bot.look(f.angle,0,true)
          for(const [k,v] of Object.entries(require('./air.cjs').live(bot,f)))bot.setControlState(k,v)
        }
        bot.on('physicsTick',tick)
        tick()
      })
      if(result)return result
      continue
    }
    for(const f of r.frames){
      if(f.angle!==undefined&&f.angle!==bot.entity.yaw)await bot.look(f.angle,0,true)
      if(!alive())return
      for(const [k,v] of Object.entries(require('./air.cjs').live(bot,f)))bot.setControlState(k,v)
      await bot.waitForTicks(1)
      if(!alive())return
      if(bot.entity.position.distanceTo(f.pos)>.7)return 'Stopped after deviating from the predicted trajectory.'
      if(bot.entity.isInWater||ladder(at(bot.entity.position))||pose(bot))break
    }
  }
  return 'Navigation timed out.'
}
module.exports={navigate,pose}

async function navigate(bot,end,alive,crouch){
 const {search,segments}=require('./terrain.cjs')
 const {swim}=require('./swim.cjs')
 const path=bot.findBlocks&&search(bot,end)
 if(!path)return localMove(bot,end,alive,crouch,true)
 const legs=segments(path)
 console.log('BFS',legs.map(s=>s.mode+' '+s.cells.at(-1).toString()))
 const waypoints=[]
 for(let i=0;i<legs.length;i++){
   const {mode,cells}=legs[i],next=legs[i+1]
   if(mode==='swim'){waypoints.push({water:cells});continue}
   if(mode==='ladder'){
     const exit=next?.cells[0]||cells.at(-1)
     if(bot.entity.position.xzDistanceTo(cells[0])>2)waypoints.push({p:cells[0]})
     waypoints.push({p:exit});continue
   }
   if(mode==='plate'||mode==='lip')continue
   if(mode==='crawl'){
     for(const p of cells.slice(1,-1))waypoints.push({p})
     waypoints.push({p:next?.mode==='walk'?next.cells[0]:cells.at(-1)})
     continue
   }
   for(const p of cells.slice(1))waypoints.push({p})
 }
 if(!waypoints.length||waypoints.at(-1).p?.distanceTo(end)>.94)waypoints.push({p:end})
 for(const w of waypoints){
   if(!alive())return
   if(w.water){await swim(bot,w.water,alive,end);continue}
   if(bot.entity.position.distanceTo(w.p)<.8)continue
   const status=await localMove(bot,w.p,alive,crouch)
   if(status!=='Arrived!')return status
 }
 return bot.entity.position.distanceTo(end)<1.45?'Arrived!':localMove(bot,end,alive,crouch)
}
