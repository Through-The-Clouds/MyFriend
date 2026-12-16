const fs=require('node:fs')
const file=require.resolve('prismarine-physics')
const src=fs.readFileSync(file,'utf8')
const old='const waterBB = getPlayerBB(pos).contract(0.001, 0.401, 0.001)'
const corrected='const waterBB = getPlayerBB(pos).contract(0.001, Math.min(0.401, physics.playerHeight * 0.25), 0.001)'
if(src.includes(old))fs.writeFileSync(file,src.replace(old,corrected))
else if(!src.includes(corrected))throw Error('Check water collision logic for this version of prismarine-physics')
