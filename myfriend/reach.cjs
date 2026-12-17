const {Vec3}=require('vec3')
const normals=[[0,-1,0],[0,1,0],[0,0,-1],[0,0,1],[-1,0,0],[1,0,0]].map(a=>new Vec3(...a))
const samples=[[.5,.5],[.12,.12],[.88,.12],[.12,.88],[.88,.88],[.5,.12],[.5,.88],[.12,.5],[.88,.5]]
// Cast just inside each exposed face. The first collision must be the target.
function hit(bot,from,p){
  const eye=from.offset(0,bot.entity.eyeHeight||1.62,0)
  if(eye.distanceTo(p.offset(.5,.5,.5))>5.4)return
  const block=bot.blockAt(p,false)
  if(!block)return
  const origin=eye.minus(p).toArray()
  for(const shape of block.shapes){
    for(let axis=0;axis<3;axis++){
      const high=origin[axis]>=shape[axis+3]
      if(!high&&origin[axis]>shape[axis])continue
      const a=(axis+1)%3,b=(axis+2)%3
      for(const [u,v] of samples){
        const c=[]
        c[axis]=high?shape[axis+3]-.001:shape[axis]+.001
        c[a]=shape[a]+u*(shape[a+3]-shape[a])
        c[b]=shape[b]+v*(shape[b+3]-shape[b])
        const d=p.offset(...c).minus(eye)
        if(d.norm()>4.502)continue
        const r=bot.world.raycast(eye,d.normalize(),4.5)
        if(!r?.position.equals(p))continue
        const cursor=r.intersect?.minus(p)||new Vec3(...c)
        const normal=normals[r.face]||normals[[4,0,2][axis]+Number(high)]
        return {normal,cursor}
      }
    }
  }
}
module.exports={hit}
