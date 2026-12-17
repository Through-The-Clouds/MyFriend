const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const { Vec3 } = require('vec3')
const bot = new EventEmitter()
const messages = []
const player = { position: new Vec3(3, 0, 0) }
Object.assign(bot, {
  loadPlugin () {},
  chat: message => messages.push(message),
  entity: { position: new Vec3(0, 0, 0) },
  players: { Steve: { entity: player } },
  registry: { blocksByName: new Proxy({}, { get: () => ({ id: 1 }) }) },
  clearControlStates () {},
  pathfinder: { setMovements () {}, setGoal () {} }
})
function mock (name, exports) {
  const id = require.resolve(name)
  require.cache[id] = { id, loaded: true, exports }
}
mock('mineflayer', { createBot: () => bot })
mock('mineflayer-pathfinder', {
  Movements: class { blocksToAvoid = new Set() },
  goals: { GoalFollow: class {} }
})
mock('./navigate.cjs', { navigate: async () => 'Arrived!' })
process.argv = ['node', 'join.cjs', '25565', 'Steve']
require('./join.cjs')
bot.emit('spawn')
bot.emit('chat', 'Other', 'follow')
for (const line of ['Take you time, ChatGPT!', 'give me a moment', 'go ahead', 'take care']) {
  bot.emit('chat', 'Steve', line)
}
assert.equal(messages.length, 0)
for (const cmd of ['Come', 'follow', ' stop ', 'help']) bot.emit('chat', 'Steve', cmd)
assert.match(messages[0], /Heading/)
assert.match(messages[1], /Following/)
assert.equal(messages[2], 'Stopped.')
assert.match(messages[3], /sprint-jump/)
bot.emit('end')
console.log('English chat commands and player filter passed')
