const hazardous=/^(lava|fire|soul_fire|cactus|powder_snow|magma_block|campfire|soul_campfire|sweet_berry_bush)$/
function footing(bot){
  const top=bot.entity.position.offset(0,-.001,0).floored()
  for(let y=0;y<5;y++)for(let x=-2;x<=2;x++)for(let z=-2;z<=2;z++){
    const p=top.offset(x,-y,z),b=bot.blockAt(p,false)
    if(!b?.shapes.length||hazardous.test(b.name))continue
    const h=Math.max(...b.shapes.map(s=>s[4]))
    if([1,2].every(i=>{
      const a=bot.blockAt(p.offset(0,i,0),false)
      return a&&!hazardous.test(a.name)&&!a.shapes.some(s=>i+s[1]<h+1.5)
    }))return true
  }
  return false
}
function pace(bot,target,crouch,lane){
  const distance=target.position.distanceTo(bot.entity.position)
  const sprint=!crouch&&bot.food>6&&distance>4&&!bot.entity.isInWater
  const straight=distance<=12&&lane(target.position)
  const jump=sprint&&distance>=8&&straight&&bot.entity.onGround&&bot.food>10&&bot.entity.velocity.xzDistanceTo(bot.entity.velocity.scaled(0))>.15
  return {sprint,straight,jump}
}
module.exports={footing,pace}
