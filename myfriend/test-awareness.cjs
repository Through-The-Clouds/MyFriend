const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const fs = require('node:fs')
const { Vec3 } = require('vec3')
const { awareness, enqueue } = require('./awareness.cjs')
const queue = []
enqueue(queue, { kind: 'chat' })
for (let i = 0; i < 300; i++) enqueue(queue, { kind: 'inventory', i })
enqueue(queue, { kind: 'emergency' })
assert.equal(queue.length, 200)
assert.equal(queue.at(-1).i, 299)
assert.deepEqual(queue.slice(0, 2).map(e => e.kind), ['emergency', 'chat'])
const folder = fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'senses-'))
const p = new Vec3(1, 2, 3)
const events = []
let bag = [{ name: 'stick', count: 2 }]
const bot = Object.assign(new EventEmitter(), {
  game: { dimension: 'overworld' }, entity: { position: p }, inventory: { items: () => bag },
  blockAt: () => ({ name: 'oak_log' }), setControlState: (key, held) => events.push([key, held])
})
const create = () => awareness(bot, 'owner', (...args) => events.push(args), () => events.push(['interrupt']))
try {
  let a = create()
  a.open(folder)
  a.read(true)
  bag = []
  assert.deepEqual(a.read(false), { bag: { stick: null } })
  a.mark(p, 'oak_log', true)
  a.close()
  a = create()
  a.open(folder)
  assert(a.protected(p))
  bot.game.dimension = 'the_nether'
  assert(!a.protected(p))
  bot.game.dimension = 'overworld'
  bot.emit('blockUpdate', null, { position: p, name: 'air' })
  assert(!a.protected(p))
  bot.entity.isInWater = true
  bot.oxygenLevel = 3
  a.update()
  bot.oxygenLevel = 20
  a.update()
  assert.deepEqual(events.slice(-4), [['interrupt'], ['emergency','air'], ['jump',true], ['jump',false]])
  bot.emit('soundEffectHeard', 'entity.creeper.primed', p)
  assert.equal(events.at(-1)[0], 'sound')
  console.log('Awareness tests passed')
} finally { fs.rmSync(folder, { recursive: true }) }
