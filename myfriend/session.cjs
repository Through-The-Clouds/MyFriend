const fs=require('node:fs')
const path=require('node:path')

function session(bot,owner,mode,stop,run,say,visible){
 let start=0,until=0,file,timer,current,paused,serial=0,health
 const {profile,scheduler}=require('./cognition/planner.cjs')
 const play=process.env.MYFRIEND_MODE||'autonomous'
 if(!['command','autonomous','persona'].includes(play))throw Error('Invalid MYFRIEND_MODE')
 const persona=profile(play==='persona' ? process.env.MYFRIEND_PERSONA||'default' : 'default',play==='persona'?process.env.MYFRIEND_PERSONA_FILE:null)
 let brain,held=false,fighting=false,dead=false,recover=false,quietUntil=0
 const defense=require('./combat.cjs').combat(bot,visible,event,interrupt)
 const world=process.env.MYFRIEND_WORLD||'new'
 const worldKey=world==='new'?'fresh-'+require('node:crypto').randomUUID():world
 function freeze(){
  held=true;recover=false;fighting=false;defense.reset()
 }
 const queue=[]
 const {awareness,enqueue}=require('./awareness.cjs')
 const senses=bot.awareness=awareness(bot,owner,event,interrupt)
 function interrupt(){
  if(current&&!current.auto&&mode()!=='idle'){
   paused=current
   recover=/^(come|follow|collect [a-z0-9_]+( \d+)?)$/.test(current.s)
  }
  stop();current=null
 }
 const blocked=()=>Boolean(start&&bot.game.gameMode!=='survival')
 bot.on('game',()=>{
  if(blocked()){defense.reset();fighting=false;stop();current=null;event('mode',bot.game.gameMode)}
 })
 function event(kind,value){
  if(!start)return
  if(kind==='sound'&&/creeper[._]primed/.test(value[0]))defense.fuse(value[1])
  const data={sec:Math.floor((Date.now()-start)/1000),kind,value}
  enqueue(queue,data)
  if(kind!=='chat')fs.appendFileSync(file,JSON.stringify(data)+'\n')
  fs.writeFileSync(file+'.signal',String(Date.now()))
 }
 function end(reason){
  if(!start)return
  clearInterval(timer);freeze();senses.close();stop()
  event('end',{reason,health:bot.health,food:bot.food,pos:bot.entity.position.toArray()})
  start=0
  if(reason==='time')say("Time's up! Thanks for playing. I'll log off now.")
  if(reason==='time'||reason==='finish')setTimeout(()=>bot.quit(),500)
 }
 function begin(seconds,previous=0){
  if(start||!bot.entity||!(seconds>0&&seconds<=86400))return
  if(bot.game.gameMode!=='survival')return say('Please switch me to Survival and restart the timer.')
  const folder=path.join(__dirname,'data',encodeURIComponent(worldKey).replaceAll('.','_'))
  fs.mkdirSync(folder,{recursive:true})
  senses.open(folder)
  held=false
  brain=scheduler(bot,owner,event,dispatch,play,persona)
  start=previous||Date.now();until=start+seconds*1000;file=path.join(folder,start+'.jsonl')
  event(previous?'resume':'start',{seconds,pos:bot.entity.position.toArray()})
  console.log('SESSION',file,until)
  if(!previous)say("Let's start! "+seconds/60+" minutes on the clock. Talk to me in English!")
  timer=setInterval(()=>{
   if(Date.now()>=until)return end('time')
   if(current&&mode()==='idle'){event('idle',current.id);current=null}
   if(current?.auto&&Date.now()-current.since>45000){
    event('decision_needed',{reason:'timeout',command:current.s})
    stop();current=null;quietUntil=Date.now()+2000
   }
   if(!dead&&!blocked()&&!held&&!fighting&&bot.entity&&bot.health>0&&Date.now()>=quietUntil){
    const emergency=bot.entity.isInLava||(bot.entity.isInWater&&bot.oxygenLevel<=4)
    if(!emergency&&recover&&mode()==='idle'&&!bot.currentWindow){
     recover=false
     dispatch('resume',text=>event('recovery',text))
     return
    }
    if(!emergency){
     try {brain.tick(Date.now(),mode()==='idle'&&!bot.currentWindow&&bot.entity.onGround)}
     catch(e){event('decision_needed',{error:e.message});quietUntil=Date.now()+10000}
    }
   }
  },200)
 }
 function dispatch(s,reply,auto=false){
  if(!start)return run(s,reply)
  if(s==='finish')return end('finish')
  if(s==='brain')return reply([play,brain.status().state.mood,held?'paused':mode()].join(' / '))
  if(s==='pause'){
   freeze()
   if(current&&mode()!=='idle')paused=current
   stop();current=null;event('pause',paused?.id);return reply('Paused.')
  }
  if(s==='resume'){
   held=false
   if(!paused)return reply('Resumed.')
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
  if(s==='stop'){event('stop',current?.id);freeze();paused=null;current=null}
  const task=/^(collect|craft|give|equip|take|store|come|follow|jump|sprint-jump|go|adapt|shelter|guard|place|eat|sleep)( |$)/.test(s)
  if(task&&blocked())return reply('Waiting for Survival mode.')
  if(!task)return run(s,reply)
  if(fighting)return reply('Defending. Try again after danger passes.')
  if(!auto){recover=false;paused=null}
  if(!auto&&current?.auto&&mode()!=='idle'){
   event('preempt',current.id)
   stop();current=null
  }
  if(mode()!=='idle')return reply('Busy: '+mode()+'. Type pause or stop first.')
  const id=++serial,key=s.split(' ')[1]
  current={id,s,auto,since:Date.now(),before:bot.inventory.items().filter(i=>i.name===key).reduce((a,i)=>a+i.count,0)}
  event('task',{id,s,auto})
  const response=text=>{event('result',{id,text});reply(text)}
  run(s,response)
 }
 bot.on('health',()=>{
  if(health>bot.health)event('hurt',bot.health)
  health=bot.health
 })
 bot.on('death',()=>{dead=true;defense.reset();fighting=false;current=null;event('death',true)})
 bot.on('spawn',()=>{dead=false})
 bot.on('end',()=>end('disconnect'))
 bot.on('physicsTick',()=>{
  if(!start||!bot.entity||blocked())return
  senses.update()
  if(!held&&!dead){
   const was=fighting
   fighting=defense.tick(Date.now())
   if(was&&!fighting)quietUntil=Date.now()+1000
  }
 })
 return {blocked,dispatch,chat:text=>{event('chat',text);brain?.chat()},local(s){
  if(s==='brain'){console.log(JSON.stringify({held,fighting,current,...brain?.status()}));return true}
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
