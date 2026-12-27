const server=require('./server.cjs')
const assert=require('node:assert/strict')
server.listen(0,'127.0.0.1',async()=>{
 let browser
 try{
 browser=await require('playwright-core').chromium.launch({channel:'msedge'})
 for(const mobile of [false,true]){
 const context=await browser.newContext({viewport:mobile?{width:375,height:667}:{width:1200,height:800},hasTouch:mobile,isMobile:mobile})
 const p=await context.newPage()
 if(mobile)await p.addInitScript(()=>{
   Object.defineProperty(navigator,'audioSession',{value:{type:'auto'}})
 })
 p.on('pageerror',console.error)
 await p.goto('http://127.0.0.1:'+server.address().port)
 await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
 assert.equal(await p.locator('#version').isVisible(),true)
 assert.ok(await p.evaluate(async()=>await caches.has('skyfall-'+document.querySelector('#version').textContent)))
 await p.screenshot({path:mobile?'phone.png':'desktop.png'})
 await p.click('#action')
 if(mobile){
   assert.equal(await p.evaluate(()=>navigator.audioSession.type),'playback')
   await p.evaluate(async()=>{
     await audio.suspend()
     Object.defineProperty(audio,'state',{configurable:true,value:'interrupted'})
   })
   await p.tap('#board')
   await p.evaluate(()=>{delete audio.state})
   await p.waitForFunction(()=>audio.state==='running',null,{timeout:3000})
   assert.equal(await p.locator('[data-key]').count(),0)
   const session=await context.newCDPSession(p)
   assert.equal(await p.evaluate(()=>document.dispatchEvent(new Event('gesturestart',{cancelable:true}))),false)
   for(const offset of [20,45,80,120]){
     await session.send('Input.dispatchTouchEvent',{
       type:offset===20?'touchStart':'touchMove',
       touchPoints:[{x:180-offset,y:80},{x:180+offset,y:80}]
     })
   }
   await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
   await p.touchscreen.tap(180,80)
   await p.touchscreen.tap(180,80)
   await p.waitForTimeout(350)
   assert.equal(await p.evaluate(()=>visualViewport.scale),1)
   const box=await p.locator('#board').boundingBox()
   const step=box.width/9
   const x=box.x+box.width/2, y=box.y+box.height/2
   async function swipe(dx,dy){
     const touch=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
     await touch('touchStart',[{x,y}])
     await touch('touchMove',[{x:x+dx*step,y:y+dy*step}])
     await touch('touchEnd',[])
   }
   await p.evaluate(()=>{piece=make(4,false);render()})
   await p.tap('#board')
   assert.deepEqual(await p.evaluate(()=>piece.cells),[[1,1],[0,0],[0,1],[0,2]])
   await swipe(-2,0)
   assert.equal(await p.evaluate(()=>piece.x),1)
   await swipe(1,0)
   assert.equal(await p.evaluate(()=>piece.x),2)
   await swipe(0,2)
   assert.equal(await p.evaluate(()=>score),2)
   await swipe(0,-3)
   assert.equal(await p.evaluate(()=>grid.flat().filter(Boolean).length),4)
 }
 else await p.keyboard.press('Space')
 assert.ok(await p.evaluate(()=>score>0))
 await p.keyboard.press('p')
 assert.equal(await p.evaluate(()=>state),'paused')
 await p.click('#action')
 await p.emulateMedia({reducedMotion:'no-preference'})
 assert.deepEqual(await p.evaluate(()=>{
 grid=Array.from({length:H},empty);grid[15].fill(1);grid[15].fill(0,2,6)
 piece=make(1,true);piece.y=15;score=0;move('Space')
 return [score,clearing.shards.length]
 }),[300,81])
 await p.waitForFunction(()=>!clearing)
 assert.deepEqual(await p.evaluate(()=>{
   grid[13][0]=5
   for(const y of [14,15])grid[y].fill(2).fill(0,3,5)
   piece=make(3,false);piece.y=14;move('Space')
   return [score,lines,clearing.shards.length]
 }),[700,3,162])
 await p.waitForFunction(()=>!clearing)
 assert.equal(await p.evaluate(()=>grid[15][0]),5)
 assert.deepEqual(await p.evaluate(()=>[...impacts.keys()].sort()),
   ['chip','clack','crack','star','tap','thud'])
 await p.click('#sound')
 assert.equal(await p.evaluate(()=>volume.gain.value),0)
 if(mobile)assert.equal(await p.evaluate(()=>navigator.audioSession.type),'auto')
 await p.click('#sound')
 assert.equal(await p.evaluate(()=>volume.gain.value),1)
 await p.emulateMedia({reducedMotion:'reduce'})
 assert.equal(await p.evaluate(()=>{
   grid[15].fill(1).fill(0,2,6)
   piece=make(1,false);piece.y=15;move('Space')
   return clearing
 }),null)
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
 assert.match(await p.locator('#version').innerText(),/^v\d+$/)
 assert.equal(await p.evaluate(()=>state),'ready')
 assert.ok(await p.evaluate(()=>best>=300))
 await context.close()
 console.log(mobile?'Phone passed':'Desktop passed')
 }
 }catch(e){console.error(e);process.exitCode=1}finally{await browser?.close();server.close()}
})
