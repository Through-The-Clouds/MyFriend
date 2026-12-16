const {PlayerState}=require('prismarine-physics')
const bad=new Set('fire soul_fire campfire soul_campfire magma_block cactus powder_snow sweet_berry_bush lava cobweb'.split(' '))
function support(get,p){
  for(const h of [.01,.51,1.01]){
    const b=get(p.offset(0,-h,0))
    if(!b||bad.has(b.name))return false
    const {x,y,z}=p.minus(b.position)
    if(b.shapes.some(([a,,c,d,e,f])=>x>=a&&x<=d&&z>=c&&z<=f&&Math.abs(y-e)<.002))return true
  }
  return false
}
function plan(bot,end,{align=true,sneak=false,jumpOnly=false,get=p=>bot.blockAt(p,false)}={}){
  const start=bot.entity.position
  const down=jumpOnly&&end.y<start.y-.01
  if(down&&start.y-end.y>3.001)return {reason:'Drop exceeds three blocks.'}
  const cache=new Map()
  function getBlock(p){
    const key=p.floored().toString()
    if(!cache.has(key))cache.set(key,get(p))
    return cache.get(key)
  }
  const onFence=getBlock(start.offset(0,-.51,0))?.name.endsWith('_fence')
  const world={getBlock},dir=end.minus(start)
  const base=Math.atan2(-dir.x,-dir.z)
  const seed=new PlayerState(bot,{})
  let best
  function trial(angle,run,sprint,len,aim,brake=0){
    const s=Object.assign(Object.create(PlayerState.prototype),seed,{
      pos:start.clone(),vel:seed.vel.clone(),attributes:structuredClone(seed.attributes),yaw:angle
    })
    const frames=[]
    const drop=down||onFence&&end.y<start.y||aim&&aim.y<start.y
    let air=false,highest=start.y,take=start,jumped=false,landing=false
    for(let t=0;t<80;t++){
      const control={left:false,right:false,back:false,forward:t<len,sprint:sprint&&t<len,jump:t===run,sneak:sneak||t>=len}
      // Sneaking prevents stepping off a full block. Release only above a verified lower tread.
      if(sneak&&run<0&&t<len&&s.onGround&&end.y<start.y){
        const q=s.pos.offset(-Math.sin(angle)*.15,0,-Math.cos(angle)*.15)
        if(!support(getBlock,q)&&[.5,1].some(h=>support(getBlock,q.offset(0,-h,0))))control.sneak=false
      }
      if(t===run){
        if(!s.onGround||air||s.pos.y<start.y-.01)return
        jumped=true;take=s.pos.clone()
      }
      if(brake&&!s.onGround)require('./air.cjs').steer(s,aim,control,brake)
      s.control=control
      bot.physics.simulatePlayer(s,world)
      const p=s.pos
      if(s.isInWater||s.isInLava||s.isInWeb||(jumped&&!landing?take.y:highest)-p.y>3.001)return
      if(s.isCollidedHorizontally&&run<0&&t<len-1)return
      for(const dy of [-.01,.1,1]){
        const b=getBlock(p.offset(0,dy,0))
        if(!b||bad.has(b.name))return
      }
      highest=Math.max(highest,p.y)
      if(!s.onGround)air=true
      else {
        if(air){
          if(!jumped&&take.y-p.y>3)return
          if(jumped&&!landing){
            if(p.y<take.y-(drop?3.001:.001)||drop&&Math.abs(p.y-(aim||end).y)>.01||(brake?!require("./air.cjs").withinReach(getBlock,take,p,support):p.xzDistanceTo(take)>4.001))return
            landing=true
          }
          air=false
        }
        take=p.clone();highest=p.y
      }
      frames.push({pos:p.clone(),control,steering:brake&&air?{aim,brake,angle}:null})
      if(t>=len&&s.onGround&&Math.hypot(s.vel.x,s.vel.z)<(align?.02:.003)){
        if(run>=0&&!landing||!(support(getBlock,p)||aim&&p.distanceTo(aim)<.32&&Math.abs(p.y-aim.y)<.01)||jumped&&p.y<start.y-(drop?3.001:.001)||drop&&Math.abs(p.y-(aim||end).y)>.01)return
        const gain=start.distanceTo(end)-p.distanceTo(end)
        if(gain<.16||p.xzDistanceTo(start)>start.xzDistanceTo(end)+.35)return
        if(aim&&p.distanceTo(aim)>(brake?.85:.46))return
        const score=aim?-p.distanceTo(aim):gain-.025*t-(jumped && !jumpOnly ? .85 : 0)-Math.abs(angle-base)*.65
        if(!best||score>best.score)best={frames,score,angle,dy:p.y-start.y,kind:jumped?(sprint?'sprint-jump':'jump'):sneak?'sneak':sprint?'sprint':'walk'}
        return
      }
    }
  }
  // Search for a lower landing across a gap, leaving ordinary descents alone.
  if(align&&!sneak&&!onFence&&!(bot.food<=6)&&end.y<start.y&&start.xzDistanceTo(end)>2){
    const direction=dir.offset(0,-dir.y,0).normalize()
    let gap=false
    for(let dist=.5;dist<=Math.min(7,start.xzDistanceTo(end)+.25);dist+=.25){
      const v=start.plus(direction.scaled(dist))
      let landing
      for(let h=0;h<=3;h+=.5){
        const point=v.offset(0,-h,0)
        if(support(getBlock,point)){landing=point;break}
      }
      if(!landing){gap=true;continue}
      if(!gap)continue
      if(landing.y>=start.y)break
      const goal=landing.floored().offset(.5,landing.y%1,.5)
      const delta=goal.minus(start),yaw=Math.atan2(-delta.x,-delta.z)
      for(const off of [0,.08,-.08]){
        for(let run=0;run<=12;run++)for(const brake of [2,4,6,8]){
          trial(yaw+off,run,true,run+13,goal,brake)
        }
        if(best)return best
      }
      break
    }
  }
  // Check isolated stepping stones before optimizing distance to the final player.
  if(align&&!sneak&&!jumpOnly&&!(bot.food<=6)&&start.xzDistanceTo(end)>2){
    const stones=[]
    for(let x=-5;x<=5;x++)for(let z=-5;z<=5;z++)for(const h of [0,.5,1,-.5,-1]){
      const q=start.floored().offset(x+.5,h,z+.5)
      if(q.y<start.y&&(q.xzDistanceTo(start)<2.5||end.y>=start.y||support(getBlock,start.plus(q.minus(start).scaled(.5)).offset(0,.5,0))))continue
      if(q.distanceTo(end)>start.distanceTo(end)-1||q.xzDistanceTo(start)>5.9||!support(getBlock,q))continue
      if([[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>support(getBlock,q.offset(a,0,b))))continue
      stones.push(q)
    }
    for(const q of stones.sort((a,b)=>a.distanceTo(start)-b.distanceTo(start))){
      const d=q.minus(start),yaw=Math.atan2(-d.x,-d.z)
      if(align&&!onFence&&getBlock(q.offset(0,-.51,0))?.name.endsWith('_fence')){
        const a=start.floored().offset(.5,0,.5)
        if(Math.abs(d.x)>Math.abs(d.z))a.z=q.z;else a.x=q.x
        if(a.distanceTo(start)>.36&&Math.min(Math.abs(d.x),Math.abs(d.z))>.32&&support(getBlock,a)){
          const walk=plan(bot,a,{align:false,get:getBlock,sneak:true})
          if(walk.frames&&walk.kind==='sneak')return walk
        }
      }
      if(onFence&&q.y===start.y&&end.y<start.y&&getBlock(q.offset(0,-.51,0))?.name.endsWith('_fence')){
        const chain=require('./chain.cjs')(bot,seed,world,q,end,support)
        if(chain)return chain
      }
      // On a one-block runway, make room for acceleration before a four-block gap.
      if(!onFence&&q.y===start.y&&q.xzDistanceTo(start)>=4.45){
        const rear=start.floored().offset(.5,0,.5).minus(d.normalize().scaled(.35))
        if(rear.distanceTo(start)>.20&&support(getBlock,rear)){
          const prep=plan(bot,rear,{align:false,get:getBlock,sneak:true})
          if(prep.frames&&prep.kind==='sneak')return prep
        }
      }
      for(const off of [0,.025,-.025,.06,-.06]){
        for(const run of [0,1,2,3,4,5,6,7,8,9])for(const duration of [1,2,3,4,5,6,7,8,9,10,11,12])trial(yaw+off,run,true,run+duration,q)
        if(best) return best
      }
    }
  }
  // Recenter on a narrow fence only if the simulated next jump also succeeds.
  if(onFence&&align&&!jumpOnly&&!sneak&&end.y>start.y&&end.y-start.y<=1){
    const mid=start.floored().offset(.5,.5,.5)
    if(start.distanceTo(mid)>.16){
      const prep=plan(bot,mid,{align:false,sneak:true,get:getBlock})
      if(prep.frames&&prep.kind==='sneak'){
        const pos=prep.frames.at(-1).pos
        const entity={...bot.entity,position:pos,velocity:pos.clone().set(0,-.0784,0)}
        const jump=plan({...bot,entity},end,{align:false,jumpOnly:true,get:getBlock})
        if(jump.frames&&jump.dy>0)return prep
      }
    }
  }
  const speeds=sneak||bot.food<=6?[false]:[true,false]
  for(const offset of [0,.46,-.46,.79,-.79,1.32,-1.32]){
    for(const sprint of speeds){
      if(!jumpOnly)for(const len of (!align?[18,14,12,10,9,8,7,6,5,4,3,2]:[18,10,5,2]))trial(base+offset,-1,sprint,len)
      if((onFence||down||end.y>=start.y-.1)&&(!jumpOnly||sprint)){
        for(const run of (onFence||down?[0,1,2,3,4,5,6,8,10,12,14,16]:[0,2,5,8,12]))for(const duration of (sneak?[24,18,10]:onFence?[14,12,10,8,6,4,2]:down?[10,6,3,1]:[10,5,2]))trial(base+offset,run,sprint,run+duration)
      }
    }
    if(jumpOnly||best&&best.score>.6)break
  }
  return best||{reason:down?'No landing within four blocks where I can stop at the target height.':'No safe stopping point. Move closer to the next landing.'}
}
module.exports={plan,support}
