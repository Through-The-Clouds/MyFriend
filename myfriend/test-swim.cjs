const {route}=require('./swim.cjs')
const {Vec3}=require('vec3')
const assert=require('node:assert/strict')
for(const dir of [1,-1])for(const rotate of [true,false])for(const vertical of [1,-1]){
 const v=(x,y,z)=>new Vec3(rotate?z:x,y,rotate?x:z).offset(13.5,-14,7.5)
 const cells=[[0,0,0],[dir,0,0],[dir,vertical,0],[dir,2*vertical,0],[dir,2*vertical,1],[dir,2*vertical,2],[2*dir,2*vertical,2],[2*dir,vertical,2],[2*dir,0,2]].map(a=>v(...a))
 const water=new Set(cells.map(c=>c.floored().toString()))
 const bot={entity:{position:cells[0]},blockAt:p=>water.has(p.floored().toString())?{name:'water',shapes:[]}:{name:'stone',shapes:[[0,0,0,1,1,1]]}}
 const end=cells.at(-1)
 const path=route(bot,end)
 assert.deepEqual(path,[0,1,3,5,6,8].map(i=>cells[i]))
 water.delete(cells[4].floored().toString())
 assert.equal(route(bot,end),undefined)
}
console.log('8 rotated or mirrored 3D paths and 8 sealed paths passed')
