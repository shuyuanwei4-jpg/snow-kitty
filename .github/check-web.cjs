const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const root='http://127.0.0.1:8080/snow-kitty/'
const run=async()=>{
 fs.mkdirSync('screens',{recursive:true})
 const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']})
 try{
  for(const [lang,width,height] of [['en',390,844],['zh',360,720]]){
   const c=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:'reduce'})
   const p=await c.newPage(),errors=[]
   p.setDefaultTimeout(10000)
   p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
   await p.addInitScript(()=>{
    const start=AudioBufferSourceNode.prototype.start,decode=AudioContext.prototype.decodeAudioData
    window.starts=[];window.decoded=0
    AudioBufferSourceNode.prototype.start=function(...args){
     window.starts.push({duration:this.buffer?.duration,loop:this.loop})
     return start.apply(this,args)
    }
    AudioContext.prototype.decodeAudioData=async function(...args){
     const result=await decode.apply(this,args);window.decoded++;return result
    }
   })
   try{
    if(lang==='zh'){
     // Start the previous public build on the same origin and carry its save forward.
     await p.goto(new URL('../prior/?lang=zh',root).href)
     await p.locator('.tile[data-i="0"]').tap()
     await p.locator('.tile[data-i="0"].marked').waitFor()
     await p.screenshot({path:'screens/zh-prior-board.png'})
     await p.locator('#home').tap()
     await p.locator('#wordmark img').evaluate(i=>i.decode())
     await p.waitForTimeout(400)
     await p.screenshot({path:'screens/zh-prior-menu.png'})
    }
    await p.goto(root+'?lang='+lang)
    assert((await p.title()).includes('Mewmino'))
    assert.equal(await p.locator('.tile').count(),25)
    if(lang==='zh'){
     await p.locator('.tile[data-i="0"].marked').waitFor()
     await p.locator('.tile[data-i="0"]').tap()
     await p.locator('.tile[data-i="0"].open').waitFor()
     console.log('PASS previous web release to current save')
    }
    await p.evaluate(async()=>{
     const manifest=await (await fetch(document.querySelector('[rel="manifest"]').href)).json()
     if(manifest.name!=='Mewmino')throw Error('App title')
     for(const el of document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]')){
      const icon=new Image();icon.src=el.href;await icon.decode()
      if(icon.width!==512||icon.height!==512||icon.src!==new URL(manifest.icons[0].src,location.href).href)throw Error('App artwork')
     }
     await navigator.serviceWorker.ready
    })
    const tap=sel=>p.locator(sel).first().tap()
    const shots=async name=>{await p.waitForTimeout(400);await p.screenshot({path:'screens/'+lang+'-'+name+'.png'})}
    const count=()=>p.evaluate(()=>starts.filter(s=>!s.loop).length)
    await shots('board')
    await tap('#home')
    await p.locator('#wordmark img').evaluate(i=>i.decode())
    await shots('menu')
    await p.waitForFunction(()=>window.decoded>=19&&starts.some(s=>s.loop),null,{timeout:25000})
    let before=await count()
    await tap('#settings')
    assert.equal(await count(),before+1,'Open feedback')
    await tap('#sound')
    assert.equal(await p.locator('#sound').getAttribute('aria-checked'),'false')
    before=await count()
    await tap('#auto');await tap('#auto')
    assert.equal(await count(),before,'Muted controls')
    await tap('#sound')
    assert.equal(await count(),before+1,'Single cat response after unmute')
    await tap('#keep')
    if(await p.locator('#resume').isVisible())await tap('#resume')
    const coinCount=async()=>Number((await p.locator('#coins').textContent()).replace(/[^0-9]/g,''))
    const original=await coinCount()
    const cues=()=>p.evaluate(()=>starts.filter(s=>!s.loop).map(s=>Math.round(s.duration*1000)))
    await tap('#purse')
    await tap('#money')
    await p.locator('#ad:not([hidden])').waitFor()
    if(lang==='zh')await p.emulateMedia({reducedMotion:'no-preference'})
    const adStart=(await cues()).length
    const take=p.locator('#takeGift:enabled')
    await take.waitFor({timeout:22000})
    await p.waitForTimeout(500)
    assert.equal(await coinCount(),original)
    assert.deepEqual((await cues()).slice(adStart),[618])
    assert.equal(await take.textContent(),lang==='en'?'Collect':'收入囊中')
    await p.locator('#delivery img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())))
    await p.locator('#delivery .parcel span img[src$="prize_coin.png"]').waitFor()
    await shots('award')
    await p.keyboard.press('Escape')
    assert(await take.isVisible())
    const b=await take.boundingBox()
    assert(b.y>0&&b.y+b.height<height)
    await take.tap()
    await p.evaluate(()=>document.getElementById('takeGift')?.click())
    await p.locator('#delivery').waitFor({state:'hidden'})
    assert.equal(await coinCount(),original+30)
    assert.deepEqual((await cues()).slice(adStart),[618,965])
    await p.emulateMedia({reducedMotion:'reduce'})
    await p.waitForTimeout(450)
    await tap('#purse');await tap('#money')
    await tap('#skip:enabled')
    await p.waitForTimeout(450)
    assert.equal(await coinCount(),original+30)
    assert.equal(await p.locator('#takeGift').count(),0)
    await tap('#close')
    console.log('PASS',lang,'03 -> 01, no reward on skip, one +30 payout on double input')
    const tile=p.locator('.tile.open').first()
    const id=await tile.getAttribute('data-i')
    const match='.tile[data-i="'+id+'"]'
    await tap(match)
    await p.locator(match+'.marked').waitFor()
    await p.waitForTimeout(480)
    await tap(match)
    await p.locator(match+'.open').waitFor()
    const pt=async i=>{let b=await p.locator('.tile[data-i="'+i+'"]').boundingBox();return [b.x+b.width/2,b.y+b.height/2]}
    await p.mouse.move(...await pt(2))
    await p.mouse.down()
    await p.mouse.move(...await pt(4),{steps:4})
    await p.mouse.up()
    assert.equal(await p.locator('.tile.marked').count(),3,'Swipe marks every tile')
    await tap('#undo')
    assert.equal(await p.locator('.tile.marked').count(),0)
    await tap('.tile.found')
    await tap('.tile.found')
    assert(await p.evaluate(()=>starts.some(s=>!s.loop&&s.duration>.45)))
    await tap(match)
    await p.locator(match+'.marked').waitFor()
    await p.reload()
    await p.locator(match+'.marked').waitFor()
    await p.waitForFunction(()=>navigator.serviceWorker.controller!==null)
    await c.setOffline(true)
    await p.goto(root+'?v=24&lang='+lang)
    await p.locator(match+'.marked').waitFor()
    await tap('#home')
    await p.locator('#wordmark img').evaluate(i=>i.decode())
    assert.deepEqual(errors,[])
    console.log('PASS',lang,width,height,'branding, 19 decoded effects, music, mute, one-shot feedback, mark, swipe, undo, pet, reload, offline shell')
   }catch(err){
    await p.screenshot({path:'screens/'+lang+'-error.png'})
    console.log(await p.evaluate(()=>[window.decoded,window.starts.slice(-5),document.querySelector('#panelTitle')?.textContent]))
    throw err
   }finally{await c.close()}
  }
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
