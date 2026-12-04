import asyncio
from playwright.async_api import async_playwright
URL='file:///home/claude/boxer/dist/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width':390,'height':844}, has_touch=True, is_mobile=True, device_scale_factor=2)
        await pg.add_init_script("window.__TEST=1;window.__NOPRO=1")
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(1000)
        await pg.click('[data-a=newcareer]'); await pg.click('[data-a=start][data-v=pro]'); await pg.click('[data-a=create]'); await pg.wait_for_timeout(600)
        await pg.screenshot(path='test/tour0.png')
        for i in range(1,7):
            await pg.click('[data-a=tour-next]'); await pg.wait_for_timeout(250)
            if i in (2,6): await pg.screenshot(path=f'test/tour{i}.png')
        await pg.click('[data-a=tour-next]'); await pg.wait_for_timeout(200)
        await pg.click('[data-a=tour-end]'); await pg.wait_for_timeout(200)
        print('tour gone', await pg.query_selector('#tour') is None)
        await pg.click('.grid [data-a=app][data-v=hilfe]'); await pg.wait_for_timeout(300)
        await pg.click('details.help >> nth=4'); await pg.wait_for_timeout(200)
        await pg.screenshot(path='test/help.png')
        await pg.click('.navback'); await pg.click('.dock [data-a=app][data-v=training]'); await pg.wait_for_timeout(200)
        await pg.click('text=Was bringt welcher Wert?'); await pg.wait_for_timeout(200)
        el=await pg.query_selector('text=Was bringt welcher Wert?'); await el.scroll_into_view_if_needed()
        await pg.screenshot(path='test/statinfo.png')
        # toast swipe via synthetic touch events
        await pg.evaluate("document.querySelector('#toast').innerHTML='<p>Test</p>'; document.querySelector('#toast').classList.add('show')")
        await pg.evaluate("""(()=>{const el=document.querySelector('#toast'); const mk=(type,x,y)=>{const t=new Touch({identifier:1,target:el,clientX:x,clientY:y}); el.dispatchEvent(new TouchEvent(type,{touches:type==='touchend'?[]:[t],changedTouches:[t],bubbles:true}));}; mk('touchstart',200,40); mk('touchmove',200,10); mk('touchmove',200,-20); mk('touchend',200,-20);})()""")
        await pg.wait_for_timeout(400)
        print('toast hidden after swipe', not await pg.evaluate("document.querySelector('#toast').classList.contains('show')"))
        # fight with forced fracture + stun tinnitus
        await pg.click('.navback'); await pg.click('[data-a=app][data-v=hilfe]'); await pg.click('[data-a=tutorial]'); await pg.wait_for_timeout(2500)
        await pg.evaluate("const f=__fv.fight; f.fracture(f.a,'rib'); f.fracture(f.a,'nose'); f.a.stun=1.2; f.emit('stun',{f:f.a}); f.fracture(f.b,'jaw');")
        await pg.wait_for_timeout(700)
        await pg.screenshot(path='test/fx_fight.png')
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main())
