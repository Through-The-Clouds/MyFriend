const normalize = require('./commands.cjs')
const port = Number(process.argv[2] || 25565)
const owner = process.argv[3] || process.env.MC_OWNER
if (!Number.isInteger(port) || port < 1 || port > 65535 || !owner || owner.toLowerCase() === 'chatgpt') {
  console.error('Usage: node join.cjs <port> <player>. Your name must differ from ChatGPT')
  process.exit(1)
}
const {footing,pace}=require('./mobility.cjs')
const {pose}=require('./navigate.cjs')
const bot = require('mineflayer').createBot({
  host:'127.0.0.1',port:port,
  version:'1.20.1', username:'ChatGPT', auth:'offline'
})

function status(){
  const pos = bot.entity.position
  const player = bot.players[owner]?.entity
  return 'Position '+pos.floored().toString()+', health '+bot.health+', food '+bot.food+
    (player?', distance '+pos.distanceTo(player.position).toFixed(1)+' blocks':', player out of view')
}
const {pathfinder,Movements,goals}=require('mineflayer-pathfinder')
bot.loadPlugin(pathfinder)
const control=bot.setControlState?.bind(bot)
if(control)bot.setControlState=(key,on)=>control(key,key==='sneak'&&on&&!footing(bot)?false:on)
let mode='idle', target, deadline, ready=false
let crouch=false
function stop(){
  bot.resetAdaptive?.()
  crouch=false
  generation++; moves && (moves.allowFreeMotion=false); if(bot.targetDigBlock)bot.stopDigging()
  mode='idle'
  target=null
  bot.pathfinder.setGoal(null)
  bot.clearControlStates()
}
function observe(){
  const p=bot.entity.position
  const ground=bot.blockAt(p.offset(0,-0.1,0))
  const sides=[[0,-1],[1,0],[0,1],[-1,0]].map(([x,z],i)=>{
    const cells=[-1,0,1].map(y=>bot.blockAt(p.offset(x,y,z)))
    return 'NESW'[i]+': '+(cells.some(b=>!b)?'unknown':cells.slice(1).some(b=>b.boundingBox==='block')?'blocked':cells[0].boundingBox==='block'?'ground':'drop or liquid')
  })
  const nearby=Object.values(bot.entities).filter(e=>e!==bot.entity && ['player','mob','animal','hostile','passive'].includes(e.type) && p.distanceTo(e.position)<=16 && visible(e))
    .sort((a,b)=>p.distanceTo(a.position)-p.distanceTo(b.position)).slice(0,4)
    .map(e=>(e.username||e.name)+' '+p.distanceTo(e.position).toFixed(1)+' blocks')
  return mode+', standing on '+(ground?.name||'unknown')+'. '+sides.join(', ')+'. Visible within 16 blocks: '+(nearby.join(', ')||'no players or mobs')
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
bot.once('health',()=>say('Online! Type help for commands.'))
function run(msg,reply){
  if(!ready)return
  if(skill(msg,reply))return
  if(msg==='position')return reply(status())
  if(msg==='observe')return reply(observe())
  if(msg==='stop'){stop();return reply('Stopped.')}
  if(msg==='quit'){stop();return bot.quit()}
  if(!['come','follow'].includes(msg))return
  const keep=crouch
  stop()
  crouch=keep
  const e=bot.players[owner]?.entity
  if(!e||e.position.distanceTo(bot.entity.position)>96)return reply('Player not visible. Move within 96 blocks.')
  mode=msg
  target=e
  deadline=Date.now()+120000
  if(msg==='follow'){
    bot.pathfinder.setGoal(new goals.GoalFollow(e,2),true)
    return reply('Following you. Type stop to cancel.')
  }
  const id=generation
  const finish=text=>{
    if(generation!==id)return
    const held=crouch
    stop();crouch=held;reply(text)
  }
  reply('Heading to your current position.')
  require("./adaptive.cjs").travel(bot,e.position.clone(),()=>id===generation,()=>crouch)
    .then(finish).catch(err=>{console.error(err);finish('Navigation interrupted.')})
}
bot.on('physicsTick',()=>{
  if(target&&(bot.players[owner]?.entity!==target||target.position.distanceTo(bot.entity.position)>96||(mode==='come'&&Date.now()>deadline))){
    stop();say('Stopped. Target lost, out of range or timed out.')
  }
})
bot.on('death',()=>{stop();ready=false})
const session=require('./session.cjs')(bot,owner,()=>mode,stop,run,say,visible)
if(process.env.MYFRIEND_SECONDS){
  const seconds=Number(process.env.MYFRIEND_SECONDS)
  if(!Number.isInteger(seconds)||seconds<1||seconds>86400)throw Error('Invalid session duration')
  bot.once('spawn',()=>session.local('begin '+seconds))
}
bot.on('chat',(name,msg)=>{if(name===owner){console.log(JSON.stringify({event:"owner_chat",time:Date.now(),text:msg}));session.chat(msg)
  const command=normalize(msg)
  const [verb,arg]=command.split(' ')
  // Keep ordinary sentences such as "Take your time" in the conversation.
  if(tasks.parse(command)?.error)return
  if(['take','store','give','craft','equip','eat','place','plan'].includes(verb)&&arg&&
     !Object.hasOwn(bot.registry.itemsByName||{},arg.toLowerCase().replace(/^minecraft:/,'')))return
  if(['go','adapt','eat','place'].includes(verb)&&! /^((?:go|adapt) (-?\d+(?:\.\d+)? ){2}-?\d+(?:\.\d+)?|(eat|place) [a-z0-9_]+)$/.test(command))return
  session.dispatch(command,say)}})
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
  if(session.local(s))return
  if(s.startsWith('field ')&&mode==='idle'){
    if(session.blocked())return console.log('Waiting for Survival mode.')
    const id=generation;mode='field'
    require('./field.cjs')(bot,s.slice(6),()=>generation===id).then(r=>{console.log(r);session.local('note '+s+' '+r)}).catch(console.error).finally(()=>{if(id===generation)stop()})
    return
  }
  if(s==='snapshot'){console.log(JSON.stringify(require('./sense.cjs')(bot,owner,visible)));return}
  if(s.startsWith('say ')&&s.slice(4).trim()&&!s.slice(4).trim().startsWith('/'))return say(s.slice(4).trim().slice(0,200))
  if(s.startsWith("reach ")){const id=bot.registry.blocksByName[s.split(" ")[1]]?.id;if(id)console.log(bot.findBlocks({matching:id,count:12,maxDistance:32}).map(p=>[p.toString(),!!require("./reach.cjs").hit(bot,bot.entity.position,p)]));return}
  s=normalize(s)
  if(s.startsWith("test-route ")&&mode==="idle"){const id=generation;mode="testing";require("./navigate.cjs").navigate(bot,bot.entity.position.clone().set(...s.split(" ").slice(1).map(Number)),()=>id===generation,()=>false).then(console.log).catch(console.error).finally(()=>{if(id===generation)stop()});return}
  if(s.startsWith("preview")){const m=require("./terrain.cjs"),e=ownerEntity(),goal=s.includes(" ")?bot.entity.position.clone().set(...s.split(" ").slice(1).map(Number)):e?.position;const a=goal&&m.search(bot,goal);console.log(a?m.segments(a).map(v=>v.mode+v.cells.map(q=>q.toString())):"No path found.");return}
  if(s==='water-route'){
    const e=ownerEntity()
    if(e)console.log(require('./swim.cjs').route(bot,e.position)?.map(v=>v.toString()))
    return
  }
  if(s==='pose')return console.log('sneak',bot.getControlState('sneak'))
  if(s==='route'||s==='test-jump'){
    const e=ownerEntity()
    if(e){const r=require('./route.cjs').plan(bot,e.position,{jumpOnly:s==="test-jump"});console.log(bot.entity.position,e.position,r.kind,r.frames?.at(-1).pos,r.reason)}
    return
  }
  session.dispatch(s.trim(),console.log)
}
let moves,generation=0
const ownerEntity=()=>bot.players[owner]?.entity
function clearLane(end,high=false){
  const p=bot.entity.position
  const n=Math.ceil(p.distanceTo(end)*4)||1
  if(Math.abs(end.y-p.y)>.01)return false
  const get=v=>bot.blockAt(v,false)
  for(let i=0;i<=n;i++){
    const q=p.plus(end.minus(p).scaled(i/n))
    for(const x of [-.29,.29])for(const z of [-.29,.29]){
      const r=q.offset(x,0,z)
      if(!require('./route.cjs').support(get,r))return false
      for(const h of (high?[0,.9,1.79,2.6,3.05]:[0,.9,1.79])){
        const b=get(r.offset(0,h,0))
        if(!b||moves.blocksToAvoid.has(b.type)||b.shapes.some(a=>b.position.y+a[4]>p.y+.001&&b.position.y+a[1]<p.y+(high?3.06:1.8)))return false
      }
    }
  }
  return true
}
let speed
bot.prependListener('physicsTick',()=>{
  if(crouch&&!footing(bot)){crouch=false;bot.setControlState('sneak',false)}
  bot.physics.playerHeight=pose(bot)?.6:crouch?1.5:1.8
  speed=mode==='follow'&&target?pace(bot,target,crouch,clearLane):null
  if(moves){
    moves.allowFreeMotion=!!speed?.straight
    moves.allowSprinting=!!speed?.sprint
  }
})
const tasks=require('./items.cjs')
const items=()=>bot.inventory.items()
function skill(msg,reply){
  if(['sneak','stand','unsneak'].includes(msg)){
    if(!['idle','follow','come'].includes(mode)){reply('Stop the current action first.');return true}
    if(msg==='sneak'&&!footing(bot)){reply('No safe footing in the 5x5x5 area.');return true}
    crouch=msg==='sneak'
    bot.setControlState('sneak',crouch)
    reply(crouch?'Sneaking. I can still follow you.':'Standing.')
    return true
  }
  if(msg==='help'){reply('position, observe, come, follow, stop, jump, sprint-jump, sneak, stand, unsneak, inventory, plan <item>, find <block>, collect/craft/give/equip/store/take <id> [count], go, adapt, guard, shelter, eat, sleep, place, pause, resume, finish, quit');return true}
  if(msg==='inventory'){reply(items().map(i=>i.name+' x'+i.count).join(', ').slice(0,210)||'Inventory is empty.');return true}
  const task=tasks.parse(msg)
  if(task?.error){reply(task.error);return true}
  const extra=/^(go |adapt |shelter |guard$|place |eat |sleep$)/.test(msg)
  if(!extra&&!task&&!['jump','sprint-jump'].includes(msg))return false
  if(mode!=='idle'){reply('Busy: '+mode+'. Type stop first.');return true}
  stop()
  mode=msg
  const id=generation
  const active=()=>id===generation
  async function act(){
    if(extra)return require("./survival.cjs")(bot,msg,active)
    const p=bot.entity.position.clone(),e=ownerEntity()
    if(msg==='jump'||msg==='sprint-jump'){
      const sprint=msg==='sprint-jump'
      if(!bot.entity.onGround)return 'Land first.'
      if(sprint){
        if(!e||bot.food<=6)return 'I need to see you and have a food level above 6'
        const {frames,reason,angle}=require('./route.cjs').plan(bot,e.position,{jumpOnly:true})
        if(!frames)return reason
        await bot.look(angle,0,true)
        let peak=0
        for(const f of frames){
          if(!active())return
          for(const [key,value] of Object.entries(require('./air.cjs').live(bot,f)))bot.setControlState(key,value)
          await bot.waitForTicks(1)
          peak=Math.max(peak,bot.entity.position.y-p.y)
          if(bot.entity.position.distanceTo(f.pos)>0.85)return 'Released controls after deviating from the predicted trajectory.'
        }
        const end=bot.entity.position
        return 'Sprint jump distance '+end.xzDistanceTo(p).toFixed(1)+' blocks, height change '+(end.y-p.y).toFixed(1)+', peak rise '+peak.toFixed(1)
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
      return 'Peak rise '+peak.toFixed(1)+' blocks, horizontal distance '+bot.entity.position.xzDistanceTo(p).toFixed(1)+' blocks'
    }
    return tasks.execute(bot,task,active,ownerEntity,visible,reply)
  }
  act().then(result=>{if(active()&&result)reply(result)}).catch(err=>{console.error(err);if(active())reply('Action failed: '+err.message.slice(0,100))}).finally(()=>{if(active())stop()})
  return true
}

bot.on('physicsTick',()=>{if(crouch&&mode!=='come')bot.setControlState('sneak',true)})

bot.on('physicsTick',()=>{
  if(mode!=='follow'||!speed)return
  if(!speed.sprint||speed.straight)bot.setControlState('sprint',speed.sprint&&bot.getControlState('forward'))
  if(speed.straight)bot.setControlState('jump',speed.jump&&clearLane(target.position,true)&&bot.getControlState('forward'))
})
