const assert = require('assert/strict');
const { startTestServer, launchBrowser } = require('./test-server.cjs');
const aac = !!process.env.AAC_FIXTURE;
(async()=>{
 const server = await startTestServer();
 const base = server.base;
 let browser;
 try {
  browser = await launchBrowser();
  for(const direct of ((process.env.BROWSER === 'webkit') ? [true] : [true,false])) {
   const context=await browser.newContext(direct?{userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'}:{});
   const page=await context.newPage();
   const errors=[];page.on('pageerror',e=>{
    // WebKit additionally reports this deliberate network denial as pageerror.
    if(!/localhost:\d+\/stream\.no-cors due to access control checks/.test(e.message)) errors.push(e.message);
   });
   page.on('console',m=>{if(m.type()==='error') console.log('console',m.text());});
   await page.addInitScript(()=>{
    const nativePlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      window.__lastPlayedMedia = this;
      return nativePlay.apply(this, arguments);
    };
    const Native=window.AudioContext; window.__contexts=[];window.__streams=[];
    window.AudioContext=class extends Native {constructor(...a){super(...a);this.fakeSuspended=true;this.resumeCalls=0;window.__contexts.push(this);} get state(){return this.fakeSuspended?'suspended':super.state;} resume(){this.resumeCalls++;if(this.resumeCalls===1)return new Promise(()=>{});this.fakeSuspended=false;return super.resume();}};
    let Stream;
    Object.defineProperty(window,'RadioPCMStream',{configurable:true,get(){return Stream;},set(C){
      Stream=class extends C {constructor(...a){super(...a);window.__streams.push(this);}};
    }});
   });
   await page.goto(base);
   await page.waitForFunction(() => document.documentElement.dataset.stationsReady === "true");
   await page.evaluate(base=>{
    window.STATIONS_GROUPS.klassik.forEach(s=>s.url=base+'/stream.'+s.type);
   },base);
   const cards=page.locator('#panel-klassik [data-grid] .card');
   const count=await cards.count();
   console.log({direct,cards:count});
   assert(count>2);
   await cards.nth(1).locator('.btn-play').click();
   await page.waitForFunction(()=>Array.from(document.querySelectorAll('.rta__fill')).some(x=>parseFloat(x.style.getPropertyValue('--level'))>0.1),{},{timeout:10000});
   const measured=await page.evaluate(()=>({levels:Array.from(document.querySelectorAll('.rta__fill')).map(x=>x.style.getPropertyValue('--level')),streams:window.__streams.length,contexts:window.__contexts.length}));
   assert.equal(measured.streams,direct?1:0); assert(await page.evaluate(()=>__contexts[0].resumeCalls>=2),'gesture must retry pending resume');
   console.log('MP3 signal',measured);
   assert(await cards.nth(1).locator('.icon-stop').isVisible());
   assert(await cards.nth(1).locator('.icon-play').isHidden());
   await page.locator('#pause').click();
   await page.waitForFunction(()=>Array.from(document.querySelectorAll('.rta__fill')).every(x=>parseFloat(x.style.getPropertyValue('--level'))===0));
   if(direct) assert(await page.evaluate(()=>__streams[0].session===null));
   await page.locator('#pause').click();
   await page.waitForFunction(()=>Array.from(document.querySelectorAll('.rta__fill')).some(x=>parseFloat(x.style.getPropertyValue('--level'))>0.1));
   await page.locator('#volume').fill('0.2');
   if(direct) assert.equal(await page.evaluate(()=>__streams[0].session.gain.gain.value),Math.fround(0.2));
   // AAC, rapid station switches, and stop.
   const supportsAAC=await page.evaluate(()=>!!window.AudioDecoder); console.log({supportsAAC}); const aacIndex=await page.evaluate(()=>window.STATIONS_GROUPS.klassik.filter(s=>s.strict).findIndex(s=>s.type==='aac'));
   if(aac && aacIndex>=0 && (!direct || supportsAAC)) {
    await cards.nth(aacIndex).locator('.btn-play').click();
    await page.waitForFunction(()=>Array.from(document.querySelectorAll('.rta__fill')).some(x=>parseFloat(x.style.getPropertyValue('--level'))>0.01),{},{timeout:10000});
    console.log('AAC signal',await page.evaluate(()=>({streams:__streams.length,levels:Array.from(document.querySelectorAll('.rta__fill')).map(x=>x.style.getPropertyValue('--level'))})));
   }
   await cards.nth(2).locator('.btn-play').click();
   await cards.nth(3).locator('.btn-play').click();
   await page.locator('#stop').click();
   assert(await page.locator('#player').isHidden());
   if(direct) assert(await page.evaluate(()=>__streams.every(s=>s.session===null)));
   // Cancellation before the first network chunk must not trigger fallback.
   await cards.nth(4).locator('.btn-play').click();
   await page.locator('#pause').click();
   await page.waitForTimeout(300);
   assert(await page.locator('#player').evaluate(el=>el.classList.contains('is-paused')));
   if(direct) assert(await page.evaluate(()=>__streams.every(s=>s.session===null)));
   await page.locator('#stop').click();
   // Tabwechsel per Klick, Tastatur und Hash lässt denselben Stream laufen.
   await cards.nth(3).locator('.btn-play').click();
   await page.waitForFunction(()=>Array.from(document.querySelectorAll('.rta__fill')).some(x=>parseFloat(x.style.getPropertyValue('--level'))>0.01));
   const stationName = await page.locator('#player-name').textContent();
   await page.evaluate(direct=>{
    window.__tabAudio = direct ? __streams[__streams.length - 1] : __lastPlayedMedia;
    window.__tabTime = __tabAudio.currentTime;
    window.__tabSession = direct ? __tabAudio.session : null;
   },direct);
   await page.locator('#category-select').selectOption('house');
   assert(await page.locator('#player').isVisible());
   assert.equal(await page.locator('#player-name').textContent(),stationName);
   await page.locator('#category-select').selectOption('salsa');
   await page.evaluate(()=>{location.hash='jazz';});
   await page.waitForFunction(()=>document.documentElement.dataset.group==='jazz');
   await page.waitForFunction(()=>__tabAudio.currentTime>__tabTime+0.15);
   if(direct) assert(await page.evaluate(()=>__tabAudio.session===__tabSession));
   await page.locator('#pause').click();
   await page.locator('#category-select').selectOption('klassik');
   assert(await page.locator('#player').evaluate(el=>el.classList.contains('is-paused')));
   assert.equal(await cards.nth(3).locator('.btn-play').getAttribute('aria-pressed'),'true');
   await page.locator('#pause').click();
   await page.waitForFunction(()=>Array.from(document.querySelectorAll('.rta__fill')).some(x=>parseFloat(x.style.getPropertyValue('--level'))>0.01));
   // Die Auswahl eines anderen Senders beendet weiterhin den bisherigen.
   await cards.nth(2).locator('.btn-play').click();
   assert.equal(await cards.nth(3).locator('.btn-play').getAttribute('aria-pressed'),'false');
   if(direct) assert(await page.evaluate(()=>__tabAudio.session===null));
   await page.locator('#stop').click();
   assert(await page.locator('#player').isHidden());
   // Unknown CORS failure: the unlocked native element must still play.
   if(direct) {
    await page.evaluate(base=>{window.STATIONS_GROUPS.klassik[5].url=base.replace('127.0.0.1','localhost')+'/stream.no-cors';},base);
    await cards.nth(5).locator('.btn-play').click();
    await page.waitForFunction(()=>document.querySelectorAll('#panel-klassik [data-grid] .card .status-text')[5].textContent==='läuft',{},{timeout:10000});
    assert(await page.locator('#player').isVisible());
    assert(await page.evaluate(()=>__streams.every(s=>s.session===null)));
    await page.locator('#stop').click();
   }
   assert.deepEqual(errors,[]);
   await context.close();
  }
 } finally {if (browser) await browser.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
