// Predict a two-jump sequence with a short ground contact on the second fence.
module.exports=function chain(bot,seed,world,aim,end,support){
 const start=seed.pos,d=aim.minus(start),base=Math.atan2(-d.x,-d.z)
 let best
 for(const off of [0,.04,-.04,.075,-.075])for(let run=0;run<=5;run++)for(let delay=0;delay<=2;delay++){
  const s=Object.assign(Object.create(Object.getPrototypeOf(seed)),seed,{pos:start.clone(),vel:seed.vel.clone(),attributes:structuredClone(seed.attributes)})
  const frames=[]
  let second=-1,angle=base+off,edge=0,take,checked=false
  for(let t=0;t<48;t++){
   const jump=t===run||t===second
   if(jump){
    if(!s.onGround)break
    take=s.pos.clone()
    if(t===second){const v=end.minus(s.pos);angle=Math.atan2(-v.x,-v.z)}
   }
   s.yaw=angle
   const go=second<0||t<second+13
   s.control={jump,forward:go,sprint:go,sneak:!go,left:false,right:false,back:false}
   bot.physics.simulatePlayer(s,world)
   const p=s.pos
   if(s.isCollidedHorizontally||s.isInWater||s.isInLava||s.isInWeb||p.y<start.y-1.01)break
   frames.push({control:s.control,pos:p.clone(),angle})
   if(t<run&&!s.onGround)break
   if(t>run&&s.onGround&&second<0){
    if(p.distanceTo(aim)>.395)break
    second=t+1+delay;edge=p.distanceTo(aim)
   }else if(second>=0&&t>second&&s.onGround){
    if(Math.abs(p.y-end.y)>.01)break
    if(!checked){
      checked=true
      const near=take.plus(p.minus(take).normalize().scaled(4.29));near.y=p.y
      if(take.xzDistanceTo(p)>4.001&&!support(world.getBlock,near))break
    }
    if(t>=second+13&&Math.hypot(s.vel.x,s.vel.z)<.02&&support(world.getBlock,p)){
     const score=p.distanceTo(end)+edge
     if(!best||score<best.score)best={frames,angle:base+off,score,kind:'Fence jump chain'}
     break
    }
   }
  }
 }
 return best
}
