const port = Number(process.argv[2] || 25565)
const owner = process.argv[3] || process.env.MC_OWNER
if (!Number.isInteger(port) || port < 1 || port > 65535 || !owner || owner.toLowerCase() === 'chatgpt') {
  console.error('用法：node join.cjs <端口> <你的游戏名>，玩家名不能与 ChatGPT 相同')
  process.exit(1)
}
const {pose}=require('./navigate.cjs')
const bot = require('mineflayer').createBot({
  host:'127.0.0.1',port:port,
  version:'1.20.1', username:'ChatGPT', auth:'offline'
})

function status(){
  const pos = bot.entity.position
  const player = bot.players[owner]?.entity
  return '坐标 '+pos.floored().toString()+'，生命 '+bot.health+'，饥饿 '+bot.food+
    (player?'，距你 '+pos.distanceTo(player.position).toFixed(1)+' 格':'，暂时没看到你')
}
const {pathfinder,Movements,goals}=require('mineflayer-pathfinder')
bot.loadPlugin(pathfinder)
let mode='待命', target, deadline, ready=false
let crouch=false
function stop(){
  crouch=false
  generation++; moves && (moves.allowFreeMotion=false); if(bot.targetDigBlock)bot.stopDigging()
  mode='待命'
  target=null
  bot.pathfinder.setGoal(null)
  bot.clearControlStates()
}
function observe(){
  const p=bot.entity.position
  const ground=bot.blockAt(p.offset(0,-0.1,0))
  const sides=[[0,-1],[1,0],[0,1],[-1,0]].map(([x,z],i)=>{
    const cells=[-1,0,1].map(y=>bot.blockAt(p.offset(x,y,z)))
    return '北东南西'[i]+(cells.some(b=>!b)?'未知':cells.slice(1).some(b=>b.boundingBox==='block')?'有阻挡':cells[0].boundingBox==='block'?'有地面':'落差或液体')
  })
  const nearby=Object.values(bot.entities).filter(e=>e!==bot.entity && ['player','mob','animal','hostile','passive'].includes(e.type) && p.distanceTo(e.position)<=16 && visible(e))
    .sort((a,b)=>p.distanceTo(a.position)-p.distanceTo(b.position)).slice(0,4)
    .map(e=>(e.username||e.name)+' '+p.distanceTo(e.position).toFixed(1)+'格')
  return mode+'，脚下 '+(ground?.name||'未知')+'。'+sides.join('，')+'。16格内可见：'+(nearby.join('、')||'无玩家或生物')
}
function say(msg){console.log(msg);bot.chat(msg)}
bot.on('spawn',()=>{
  moves=new Movements(bot)
  Object.assign(moves,{canDig:false,allowParkour:false,allowSprinting:false,allow1by1towers:false,scafoldingBlocks:[],maxDropDown:1,infiniteLiquidDropdownDistance:false})
  for(const name of ['water','lava','magma_block','campfire','cactus','powder_snow','sweet_berry_bush']) moves.blocksToAvoid.add(bot.registry.blocksByName[name].id)
  bot.pathfinder.setMovements(moves)
  bot.pathfinder.thinkTimeout=1200
  ready=true
})
bot.once('health',()=>say('新版已上线，发「帮助」查看指令'))
function run(msg,reply){
  if(!ready)return
  if(skill(msg,reply))return
  if(msg==='位置')return reply(status())
  if(msg==='观察')return reply(observe())
  if(msg==='停止'){stop();return reply('已停止')}
  if(msg==='下线'){stop();return bot.quit()}
  if(!['过来','跟随'].includes(msg))return
  const keep=crouch
  stop()
  crouch=keep
  const e=bot.players[owner]?.entity
  if(!e||e.position.distanceTo(bot.entity.position)>96)return reply('看不到你的角色，请靠近到96格内')
  mode=msg
  target=e
  deadline=Date.now()+120000
  if(msg==='跟随'){
    bot.pathfinder.setGoal(new goals.GoalFollow(e,2),true)
    return reply('开始跟随，发「停止」可取消')
  }
  const id=generation
  const finish=text=>{
    if(generation!==id)return
    const held=crouch
    stop();crouch=held;reply(text)
  }
  reply('我去你现在的位置')
  require("./navigate.cjs").navigate(bot,e.position.clone(),()=>id===generation,()=>crouch)
    .then(finish).catch(err=>{console.error(err);finish('路线中断')})
}
bot.on('physicsTick',()=>{
  if(target&&(bot.players[owner]?.entity!==target||target.position.distanceTo(bot.entity.position)>96||(mode==='过来'&&Date.now()>deadline))){
    stop();say('目标丢失、太远或超时，已停止')
  }
})
bot.on('death',()=>{stop();ready=false})
bot.on('chat',(name,msg)=>{if(name===owner)run(msg.trim(),say)})
const input=require('readline').createInterface({input:process.stdin})
input.on('line',local)
bot.on('kicked',console.log)
bot.on('error',console.error)
bot.on('end',()=>input.close())
function visible(e){
  const eye=bot.entity.position.offset(0,1.62,0)
  const diff=e.position.offset(0,e.height*0.7,0).minus(eye)
  return !bot.world.raycast(eye,diff.normalize(),diff.norm())
}
function local(s){
  if(s.startsWith("测试路线 ")&&mode==="待命"){const id=generation;mode="测试";require("./navigate.cjs").navigate(bot,bot.entity.position.clone().set(...s.split(" ").slice(1).map(Number)),()=>id===generation,()=>false).then(console.log).catch(console.error).finally(()=>{if(id===generation)stop()});return}
  if(s.startsWith("预览")){const m=require("./terrain.cjs"),e=ownerEntity(),goal=s.includes(" ")?bot.entity.position.clone().set(...s.split(" ").slice(1).map(Number)):e?.position;const a=goal&&m.search(bot,goal);console.log(a?m.segments(a).map(v=>v.mode+v.cells.map(q=>q.toString())):"无路径");return}
  if(s==='水路'){
    const e=ownerEntity()
    if(e)console.log(require('./swim.cjs').route(bot,e.position)?.map(v=>v.toString()))
    return
  }
  if(s==='姿态')return console.log('sneak',bot.getControlState('sneak'))
  if(s==='路线'||s==='试跳'){
    const e=ownerEntity()
    if(e){const r=require('./route.cjs').plan(bot,e.position,{jumpOnly:s==="试跳"});console.log(bot.entity.position,e.position,r.kind,r.frames?.at(-1).pos,r.reason)}
    return
  }
  run(s.trim(),console.log)
}
let moves,generation=0
const ownerEntity=()=>bot.players[owner]?.entity
function clearLane(end){
  const p=bot.entity.position
  const n=Math.ceil(p.distanceTo(end)*4)||1
  if(Math.abs(end.y-p.y)>.01)return false
  const get=v=>bot.blockAt(v,false)
  for(let i=0;i<=n;i++){
    const q=p.plus(end.minus(p).scaled(i/n))
    for(const x of [-.29,.29])for(const z of [-.29,.29]){
      const r=q.offset(x,0,z)
      if(!require('./route.cjs').support(get,r))return false
      for(const h of [0,.9,1.79]){
        const b=get(r.offset(0,h,0))
        if(!b||moves.blocksToAvoid.has(b.type)||b.shapes.some(a=>b.position.y+a[4]>p.y+.001&&b.position.y+a[1]<p.y+1.8))return false
      }
    }
  }
  return true
}
bot.prependListener('physicsTick',()=>{
  bot.physics.playerHeight=pose(bot)?.6:crouch?1.5:1.8
  if(moves)moves.allowFreeMotion=!!(mode==='跟随'&&target&&target.position.distanceTo(bot.entity.position)<=12&&clearLane(target.position))
})
const wood=/^(oak|spruce|birch|jungle|acacia|dark_oak|cherry|mangrove)_log$/
const items=()=>bot.inventory.items()
function skill(msg,reply){
  if(['潜行','站起','取消潜行'].includes(msg)){
    if(!['待命','跟随','过来'].includes(mode)){reply('请先停止当前动作');return true}
    crouch=msg==='潜行'
    bot.setControlState('sneak',crouch)
    reply(crouch?'已潜行，可继续跟随':'已站起')
    return true
  }
  if(msg==='帮助'){reply('位置、观察、过来、跟随、停止、跳跃、跑跳（朝你）、潜行、站起、背包、采木、合成木板、给我木板、下线');return true}
  if(msg==='背包'){reply(items().map(i=>i.name+'×'+i.count).join('，').slice(0,210)||'背包空空');return true}
  if(!['跳跃','跑跳','采木','合成木板','给我木板'].includes(msg))return false
  if(mode!=='待命'){reply('正在'+mode+'，请先发「停止」');return true}
  stop()
  mode=msg
  const id=generation
  const active=()=>id===generation
  async function act(){
    const p=bot.entity.position.clone(),e=ownerEntity()
    if(msg==='跳跃'||msg==='跑跳'){
      const sprint=msg==='跑跳'
      if(!bot.entity.onGround)return '需要先落地'
      if(sprint){
        if(!e||bot.food<=6)return '需要看到你且饥饿值大于6'
        const {frames,reason,angle}=require('./route.cjs').plan(bot,e.position,{jumpOnly:true})
        if(!frames)return reason
        await bot.look(angle,0,true)
        let peak=0
        for(const f of frames){
          if(!active())return
          for(const [key,value] of Object.entries(require('./air.cjs').live(bot,f)))bot.setControlState(key,value)
          await bot.waitForTicks(1)
          peak=Math.max(peak,bot.entity.position.y-p.y)
          if(bot.entity.position.distanceTo(f.pos)>0.85)return '实际轨迹偏离预测，已松开按键'
        }
        const end=bot.entity.position
        return '跑跳水平移动 '+end.xzDistanceTo(p).toFixed(1)+' 格，高差 '+(end.y-p.y).toFixed(1)+'，最高上升 '+peak.toFixed(1)
      }
      if(!active())return
      bot.setControlState('jump',true)
      let peak=0
      for(let i=0;i<22;i++){
        await bot.waitForTicks(1)
        if(!active())return
        bot.setControlState('jump',false)
        peak=Math.max(peak,bot.entity.position.y-p.y)
        if(i>=10)bot.clearControlStates()
        if(i>1&&bot.entity.onGround)break
      }
      return '最高上升 '+peak.toFixed(1)+' 格，水平移动 '+bot.entity.position.xzDistanceTo(p).toFixed(1)+' 格'
    }
    if(msg==='采木'){
      const log=bot.findBlocks({matching:b=>wood.test(b.name),maxDistance:5,count:32}).map(v=>bot.blockAt(v))
        .find(b=>bot.canDigBlock(b)&&bot.canSeeBlock(b)&&bot.findBlock({point:b.position,maxDistance:4,matching:l=>l.name===b.name.replace('_log','_leaves')&&!l.getProperties().persistent}))
      if(!log)return '够不到带自然树叶的原木，请带我靠近树干'
      const count=()=>items().filter(i=>i.name===log.name).reduce((n,i)=>n+i.count,0)
      const before=count()
      await bot.dig(log,true,'raycast')
      await bot.waitForTicks(18)
      return count()>before?'已拾取 '+log.name:'背包未增加，请检查地面掉落物'
    }
    if(msg==='合成木板'){
      const log=items().find(i=>wood.test(i.name))
      if(!log)return '背包里没有原木'
      const name=log.name.replace('_log','_planks')
      const recipe=bot.recipesFor(bot.registry.itemsByName[name].id,null,1,null).find(r=>r.delta.some(i=>i.id===log.type&&i.count<0))
      if(!recipe)return '没有可用配方'
      await bot.craft(recipe,1)
      return '已合成 '+name+' ×4'
    }
    const stack=items().find(i=>i.name.endsWith('_planks'))
    if(!stack)return '背包里没有木板'
    if(!e||!visible(e)||e.position.distanceTo(p)>3)return '请站到我面前3格内'
    await bot.lookAt(e.position.offset(0,1,0),true)
    if(!active()||ownerEntity()!==e||e.position.distanceTo(bot.entity.position)>3)return '取消交付'
    const n=Math.min(4,stack.count)
    await bot.toss(stack.type,null,n)
    return '已向你丢出 '+n+' 块木板'
  }
  act().then(result=>{if(active()&&result)reply(result)}).catch(err=>{console.error(err);if(active())reply('操作失败：'+err.message.slice(0,100))}).finally(()=>{if(active())stop()})
  return true
}

bot.on('physicsTick',()=>{if(crouch&&mode!=='过来')bot.setControlState('sneak',true)})
