const {search}=require('./terrain.cjs')
const {Vec3}=require('vec3')
const assert=require('node:assert/strict')
for(const sign of [-1,1]){
 const start=new Vec3(.5,5,.5),end=start.offset(sign*4,0,0)
 const bot={entity:{position:start},blockAt(p){
   const x=p.x*sign,z=p.z
   const floor=z===0&&(x===-2||x===4)||z===2&&x>=-2&&x<=4||z===0&&x>=-2&&x<=0||z===1&&(x===-2||x===4)
   return floor&&p.y===4?{name:'stone',shapes:[[0,0,0,1,1,1]]}:{name:'air',shapes:[]}
 }}
 const path=search(bot,end)
 assert(path[1].p.distanceTo(end)>start.distanceTo(end))
 assert(path.at(-1).p.equals(end))
 const work=search(bot,n=>n.mode==='walk'&&n.p.offset(.5,0,.5).distanceTo(end)<=1)
 assert(work[1].p.distanceTo(end)>start.distanceTo(end))
 assert(work.at(-1).p.distanceTo(end)===1)
 assert(!search(bot,end,2))
}
console.log('Mirrored detours and node budget passed')
