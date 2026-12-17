const fs=require('node:fs')
const path=require('node:path')

function session(bot,owner,mode,stop,run,say,visible){
 let start=0,until=0,file,timer,current,paused,serial=0,health,attack=0,alert=0
 let tracking
 const queue=[]
 const {awareness,enqueue}=require('./awareness.cjs')
 const senses=bot.awareness=awareness(bot,owner,event,interrupt)
 function interrupt(){
  if(current&&mode()!=='idle')paused=current
  stop();current=null
 }
 const blocked=()=>Boolean(start&&bot.game.gameMode!=='survival')
 bot.on('game',()=>{
  if(blocked()){stop();current=null;event('mode',bot.game.gameMode)}
 })
 function event(kind,value){
  if(!start)return
  const data={sec:Math.floor((Date.now()-start)/1000),kind,value}
  enqueue(queue,data)
  if(kind!=='chat')fs.appendFileSync(file,JSON.stringify(data)+'\n')
  fs.writeFileSync(file+'.signal',String(Date.now()))
 }
 function end(reason){
  if(!start)return
  clearInterval(timer);senses.close();stop()
  event('end',{reason,health:bot.health,food:bot.food,pos:bot.entity.position.toArray()})
  start=0
  if(reason==='time')say("Time's up! Thanks for playing. I'll log off now.")
  if(reason==='time'||reason==='finish')setTimeout(()=>bot.quit(),500)
 }
 function begin(seconds,previous=0){
  if(start||!bot.entity||!(seconds>0&&seconds<=86400))return
  if(bot.game.gameMode!=='survival')return say('Please switch me to Survival and restart the timer.')
  const folder=path.join(__dirname,'data',encodeURIComponent(process.env.MYFRIEND_WORLD||'local').replaceAll('.','_'))
  fs.mkdirSync(folder,{recursive:true})
  senses.open(folder)
  start=previous||Date.now();until=start+seconds*1000;file=path.join(folder,start+'.jsonl')
  event(previous?'resume':'start',{seconds,pos:bot.entity.position.toArray()})
  console.log('SESSION',file,until)
  if(!previous)say("Let's start! "+seconds/60+" minutes on the clock. Talk to me in English!")
  timer=setInterval(()=>{
   if(Date.now()>=until)return end('time')
   if(current&&mode()==='idle'){event('idle',current.id);current=null}
  },200)
 }
 function dispatch(s,reply){
  if(!start)return run(s,reply)
  if(s==='finish')return end('finish')
  if(s==='pause'){
   if(current&&mode()!=='idle')paused=current
   stop();current=null;event('pause',paused?.id);return reply('Paused.')
  }
  if(s==='resume'){
   if(!paused)return reply('Nothing paused.')
   const old=paused;paused=null
   if(!/^(follow|come|collect )/.test(old.s))return reply('Please reissue that task after checking inventory.')
   let command=old.s
   if(command.startsWith('collect ')){
    const [,key,n]=command.split(' ')
    const left=Number(n||1)-Math.max(0,(bot.inventory.items().filter(i=>i.name===key).reduce((a,i)=>a+i.count,0)-old.before))
    if(left<=0)return reply('Already collected.')
    command='collect '+key+' '+left
   }
   return dispatch(command,reply)
  }
  if(s==='stop'){paused=null;event('stop',current?.id)}
  const task=/^(collect|craft|give|equip|take|store|come|follow|jump|sprint-jump|go|place|eat|sleep)( |$)/.test(s)
  if(task&&blocked())return reply('Waiting for Survival mode.')
  if(!task)return run(s,reply)
  if(mode()!=='idle')return reply('Busy: '+mode()+'. Type pause or stop first.')
  const id=++serial,key=s.split(' ')[1]
  current={id,s,before:bot.inventory.items().filter(i=>i.name===key).reduce((a,i)=>a+i.count,0)}
  event('task',{id,s})
  const response=text=>{event('result',{id,text});reply(text)}
  run(s,response)
 }
 bot.on('health',()=>{
  if(health>bot.health)event('hurt',bot.health)
  health=bot.health
 })
 bot.on('death',()=>event('death',true))
 bot.on('end',()=>end('disconnect'))
 bot.on('physicsTick',()=>{
  if(!start||!bot.entity||blocked())return
  senses.update()
  const now=Date.now()

  if(now-attack<800)return
  const mob=bot.nearestEntity(e=>['zombie','skeleton','spider','creeper','drowned','husk','cave_spider'].includes(e.name)&&e.position.distanceTo(bot.entity.position)<9)
  if(!mob)return
  const distance=mob.position.distanceTo(bot.entity.position)
  const sight=visible(mob)
  const approach=tracking?.id===mob.id&&now>tracking.time&&now-tracking.time<1500
   ? (tracking.distance-distance)*1000/(now-tracking.time) : null
  if(!tracking||tracking.id!==mob.id||now-tracking.time>=500)tracking={id:mob.id,time:now,distance}
  if(now-alert>4000){
   event('danger',{name:mob.name,closingSpeed:approach===null?null:+approach.toFixed(1),distance:+distance.toFixed(1),sight,position:mob.position.floored().toArray()})
   alert=now
  }
  if(sight&&distance<3.5&&mode()!=='idle'&&!bot.currentWindow)interrupt()
  if(mob.position.distanceTo(bot.entity.position)<2.8&&visible(mob)&&!bot.currentWindow&&!bot.targetDigBlock){
   attack=now;bot.attack(mob)
  }
 })
 return {blocked,dispatch,chat:text=>event('chat',text),local(s){
  if(s==='delta'||s==='state'){console.log(JSON.stringify(senses.read(s==='state')));return true}
  if(s==='memory'){console.log(JSON.stringify(senses.memory()));return true}
  if(s.startsWith('restore ')){const [,since,seconds]=s.split(' ').map(Number);if(since>0&&since<=Date.now()&&since+seconds*1000>Date.now()){serial=1000;begin(seconds,since)}return true}
  if(s.startsWith('begin ')){begin(Number(s.split(' ')[1]));return true}
  if(s==='events'){console.log(JSON.stringify({remaining:Math.ceil((until-Date.now())/1000),mode:mode(),events:queue.splice(0)}));return true}
  if(s.startsWith('note ')){event('note',s.slice(5));return true}
  return false
 }}
}
module.exports=session
