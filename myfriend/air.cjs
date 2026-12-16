// Find the support under the player's 0.6-wide footprint, not the center of the body.
function withinReach(get,from,to,support){
  for(const x of [-.299,0,.299])for(const z of [-.299,0,.299]){
    const q=to.offset(x,0,z)
    if(!support(get,q))continue
    const dx=Math.max(0,Math.abs(q.x-from.x)-.3)
    const dz=Math.max(0,Math.abs(q.z-from.z)-.3)
    if(Math.hypot(dx,dz)<=4.001)return true
  }
  return false
}
// Adjust forward and lateral input in the local frame of the takeoff heading.
function steer(s,goal,keys,brake){
  const a=s.yaw,fx=-Math.sin(a),fz=-Math.cos(a)
  const d=goal.minus(s.pos)
  const along=d.x*fx+d.z*fz
  const speed=s.vel.x*fx+s.vel.z*fz
  const cross=(d.x-5*s.vel.x)*fz-(d.z-5*s.vel.z)*fx
  keys.left=cross<-.07
  keys.right=cross>.07
  keys.forward=along>speed*brake+.04
  keys.back=along<speed*(brake-1)-.06
  keys.sprint=keys.forward
  keys.sneak=false
}
module.exports={withinReach,steer}
module.exports.live=function(bot,f){
 const e=bot.entity
 if(!f.steering||e.onGround||f.control.jump)return f.control
 const keys={...f.control}
 steer({pos:e.position,vel:e.velocity,yaw:e.yaw},f.steering.aim,keys,f.steering.brake)
 return keys
}
