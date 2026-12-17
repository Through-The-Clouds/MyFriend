// Each vertex represents a traversable cell and a movement mode.
// The predecessor chain, not distance to the player, determines the next step.
const dirs=[[1,0],[-1,0],[0,1],[0,-1]]
const danger=/^(lava|fire|soul_fire|cactus|magma_block|powder_snow|sweet_berry_bush|campfire|soul_campfire)$/
function search(bot,end,limit=10000){
 const cache=new Map(),seen=new Set(),queue=[]
 function at(p){
  const key=p.toString()
  if(!cache.has(key))cache.set(key,bot.blockAt(p,false))
  return cache.get(key)
 }
 const rung=b=>b?.name==='ladder'||b?.name==='vine'
 const carpet=b=>b?.name?.endsWith('_carpet')&&b.shapes[0]?.[4]<=.125
 const free=b=>b&&(carpet(b)||clear(b))
 const clear=b=>b&&!danger.test(b.name)&&!b.shapes.some(([x,y,z,X,Y,Z])=>x<.8&&X>.2&&z<.8&&Z>.2&&Y>0&&y<.8)
 function cell(p,prev){
  const f=at(p),h=at(p.offset(0,1,0)),b=at(p.offset(0,-1,0))
  if(!f||!h||!b||!free(f)||b.shapes.some(s=>s[4]>1))return
  if(f.name==='water')return 'swim'
  if(rung(f)||rung(h)&&prev?.mode!=='swim')return 'ladder'
  if(rung(b)&&free(h))return 'lip'
  if(danger.test(b.name)||!b.shapes.some(s=>s[4]===1&&s[0]<=.5&&s[3]>=.5&&s[2]<=.5&&s[5]>=.5))return
  if(f.name.endsWith('pressure_plate')&&at(p.offset(0,2,0))?.name.includes('piston'))return 'plate'
  if(clear(h))return 'walk'
  if(['plate','crawl','swim'].includes(prev?.mode)||!prev&&bot.entity.metadata?.[6]===3)return 'crawl'
 }
 function add(p,prev,vertical=false){
  const key=p.toString()
  if(seen.has(key))return false
  const mode=cell(p,prev)
  if(!mode)return false
  if(vertical){
   if(prev.mode==='swim'?mode!=='swim':!['ladder','lip'].includes(mode))return false
  }else if(prev){
   const dy=p.y-prev.p.y
   if(prev.mode==='swim'&&mode==='swim'&&dy!==0)return false
   if(dy>0&&(!free(at(prev.p.offset(0,2,0)))||mode==='swim'))return false
   if(dy<0&&!free(at(p.offset(0,2,0))))return false
   if(mode==='lip'&&prev.mode!=='ladder')return false
  }
  const f=at(p)
  const rise=carpet(f)?f.shapes[0][4]:0
  seen.add(key);queue.push({p,mode,prev,rise});return true
 }
 add(bot.entity.position.floored())
 const target=typeof end==="function"?null:end.floored()
 const matches=target?n=>n.p.equals(target):end
 for(let i=0;i<queue.length&&i<limit;i++){
  const n=queue[i]
  if(matches(n)){
   const path=[]
   for(let v=n;v;v=v.prev)path.push({p:v.p.offset(.5,v.rise,.5),mode:v.mode})
   return path.reverse()
  }
  if(['ladder','lip','swim'].includes(n.mode))for(const y of [1,-1])add(n.p.offset(0,y,0),n,true)
  for(const [x,z] of dirs){
   for(const y of [0,1,-1]){
    const q=n.p.offset(x,y,z)
    if(seen.has(q.toString())||add(q,n))break
   }
  }
 }
}
function segments(path){
 const result=[]
 for(let i=0;i<path.length;i++){
  const n=path[i],last=result.at(-1)
  if(last?.mode===n.mode)last.cells.push(n.p)
  else result.push({mode:n.mode,cells:[n.p]})
 }
 for(const s of result)s.cells=s.cells.filter((v,i,a)=>!i||i===a.length-1||!v.minus(a[i-1]).equals(a[i+1].minus(v)))
 return result
}
module.exports={search,segments}
