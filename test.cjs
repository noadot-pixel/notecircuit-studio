// node test.cjs
const assert = require('node:assert/strict')
const N = require('./score.js')
const main=N.demo()
for(const individual of [true,false]){
 const parts=[...N.split(main,individual)].map(([k,v])=>[k+'.json',v])
 const bytes=N.zip(parts)
 assert.deepEqual(N.merge(N.read(bytes)),main)
 bytes[64]^=1
 assert.throws(()=>N.read(bytes))
}
const gameParts=[...N.split(main)].map(([k,s])=>({...s,title:s.title+' · '+k}))
assert.deepEqual(N.merge(gameParts),main)
const kick={...main,events:[[17,'kick',60,64]]}
const snare=s=>s.events.filter(e=>e[1]==='snare').length
assert.equal(snare(N.overlay(main,[kick],'voice')),snare(main))
assert.equal(snare(N.overlay(main,[kick],'part')),0)
assert.deepEqual(N.overlay(main,[kick],'voice').events.filter(e=>e[1]==='kick'),kick.events)
assert.equal(N.overlay(main,[kick],'layer').events.length,main.events.length+1)
assert.deepEqual(N.overlay(main,gameParts,'part'),main)
assert.equal(N.subset(main,16,32).steps,16)
assert.throws(()=>N.merge([main,{...main,bpm:85}]))
assert.throws(()=>N.check({...main,events:Array(17).fill(main.events[0])}))
assert.throws(()=>N.check({...main,events:[[main.steps,'bass',40,88]]}))
console.log('JSON / ZIP, merge, replace, range and validation checks passed')

