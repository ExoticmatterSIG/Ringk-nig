import asyncio
from playwright.async_api import async_playwright
URL='file:///home/claude/boxer/dist/index.html'
async def touch(pg, pts):
    await pg.evaluate("""(pts)=>{const el=document.querySelector('#ui'); let last=null;
      const mk=(type,[x,y])=>{const t=new Touch({identifier:1,target:el,clientX:x,clientY:y}); el.dispatchEvent(new TouchEvent(type,{touches:type==='touchend'?[]:[t],changedTouches:[t],bubbles:true,cancelable:true}));};
      mk('touchstart',pts[0]); for(const p of pts.slice(1)) mk('touchmove',p); mk('touchend',pts[pts.length-1]);}""", pts)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':390,'height':844}, has_touch=True, is_mobile=True, device_scale_factor=2)
        await pg.add_init_script("window.__TEST=1;window.__NOPRO=1; localStorage.setItem('ringkoenig_settings', JSON.stringify({tourDone:true}))")
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(800)
        await pg.click('[data-a=newcareer]'); await pg.click('[data-a=start][data-v=pro]'); await pg.click('[data-a=create]'); await pg.wait_for_timeout(500)
        await pg.evaluate("document.querySelector('#toast').classList.remove('show')")
        for app in ['bank','training','settings','kampf']:
            await pg.click(f'.phone [data-a=app][data-v={app}] >> nth=0'); await pg.wait_for_timeout(500)
            await pg.screenshot(path=f'test/ios_{app}.png')
            if app=='training':
                await pg.evaluate("document.querySelector('#ui').scrollTop=300"); await pg.wait_for_timeout(250)
                await pg.screenshot(path='test/ios_training_scrolled.png')
            # gesture: alternate back-swipe and home-swipe
            if app in ('bank','settings'):
                await touch(pg, [[10,400],[40,402],[120,405],[220,410],[260,410]])
            else:
                await touch(pg, [[195,820],[195,800],[195,700],[195,600]])
            await pg.wait_for_timeout(500)
            print(app, 'back home:', await pg.is_visible('.phone.home'))
        # mid-content swipe must NOT navigate
        await pg.click('.phone [data-a=app][data-v=bank]'); await pg.wait_for_timeout(400)
        await touch(pg, [[200,400],[260,400],[330,400]]); await pg.wait_for_timeout(400)
        print('content swipe keeps app:', await pg.is_visible('.phone.inapp'))
        await pg.click('[data-a=home].navback'); await pg.wait_for_timeout(300)
        await pg.click('.phone [data-a=app][data-v=settings]'); await pg.click('.iosw >> nth=1'); await pg.wait_for_timeout(200)
        print('music switch ->', await pg.evaluate("JSON.parse(localStorage.getItem('ringkoenig_settings')).music"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
