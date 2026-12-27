const server=require('./server.cjs')
const assert=require('node:assert/strict')
server.listen(0,'127.0.0.1',async()=>{
 let browser
 try{
 browser=await require('playwright-core').chromium.launch({channel:'msedge'})
 for(const mobile of [false,true]){
 const context=await browser.newContext({viewport:mobile?{width:375,height:667}:{width:1200,height:800},hasTouch:mobile,isMobile:mobile})
 const p=await context.newPage()
 p.on('pageerror',console.error)
 await p.goto('http://127.0.0.1:'+server.address().port)
 await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
 await p.screenshot({path:mobile?'phone.png':'desktop.png'})
 await p.click('#action')
 if(mobile)await p.tap('[data-key=Space]')
 else await p.keyboard.press('Space')
 assert.ok(await p.evaluate(()=>score>0))
 await p.keyboard.press('p')
 assert.equal(await p.evaluate(()=>state),'paused')
 await p.click('#action')
 assert.equal(await p.evaluate(()=>{
 grid=Array.from({length:H},empty);grid[15].fill(1);grid[15].fill(0,2,6)
 piece=make(1,true);piece.y=15;score=0;lock();return score
 }),300)
 assert.deepEqual(await p.evaluate(()=>shapes.map((_,i)=>{
   grid=Array.from({length:H},empty)
   piece=make(i+1,false)
   const rotations=new Set()
   for(let r=0;r<4;r++){
     move('ArrowUp')
     rotations.add(piece.cells.map(c=>c.join(',')).sort().join('/'))
   }
   move('Space')
   return [rotations.size,grid.flat().filter(Boolean).length]
 })),[[2,4],[2,4],[1,4],[4,4],[2,4],[4,4],[4,4]])
 await p.evaluate(()=>{for(let i=0;i<50&&state==='playing';i++)move('Space')})
 assert.equal(await p.evaluate(()=>state),'over')
 await p.click('#action')
 assert.equal(await p.evaluate(()=>score),0)
 await context.setOffline(true);await p.reload()
 assert.equal(await p.evaluate(()=>state),'ready')
 assert.ok(await p.evaluate(()=>best>=300))
 await context.close()
 console.log(mobile?'Phone passed':'Desktop passed')
 }
 }catch(e){console.error(e);process.exitCode=1}finally{await browser?.close();server.close()}
})
