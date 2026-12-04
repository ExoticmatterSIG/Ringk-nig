import asyncio
from playwright.async_api import async_playwright
URL='file:///home/claude/boxer/dist/index.html'
ARGS=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']
async def tap(pg, n=1, wait=150):
    for _ in range(n):
        await pg.evaluate("document.querySelector('.dlgwrap:not(.out)')?.click()"); await pg.wait_for_timeout(wait)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
        pg = await b.new_page(viewport={'width':390,'height':844}, has_touch=True, is_mobile=True, device_scale_factor=2)
        await pg.add_init_script("window.__TEST=1; localStorage.setItem('ringkoenig_settings', JSON.stringify({tourDone:true}))")
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(1000)
        await pg.click('[data-a=newcareer]'); await pg.click('[data-a=create]'); await pg.wait_for_timeout(1500)
        await pg.screenshot(path='test/pro_d0.png')
        await tap(pg,1,1200); await pg.screenshot(path='test/pro_d1.png')
        # finish intro: each line needs tap to complete + tap to advance
        for _ in range(12):
            if not await pg.query_selector('.dlgwrap:not(.out)'): break
            await tap(pg,1,120)
        await pg.wait_for_timeout(800)
        print('fight running', await pg.evaluate("__fv.hold"), await pg.evaluate("__fv.fight.state"))
        # uppercut out of range -> whiff feedback
        await pg.evaluate("const f=__fv.fight; f.a.x=-1.5; f.b.x=0.0; f.punch(f.a,'upper','head')")
        await pg.wait_for_timeout(350); await pg.screenshot(path='test/pro_whiff.png')
        print('ftxt', await pg.evaluate("[...document.querySelectorAll('.ftxt')].map(e=>e.textContent)"))
        await pg.evaluate("Object.assign(__fv.tut,{move:1,jab:1,hook:1,body:1,block:1,dodge:1})")
        await pg.wait_for_timeout(1500)
        for _ in range(4):
            if await pg.query_selector('.dlgwrap'): await tap(pg,2,150)
            await pg.wait_for_timeout(500)
        shots=[]
        for k in range(14):
            await pg.wait_for_timeout(180)
            if await pg.query_selector('.dlgwrap'):
                await pg.screenshot(path=f'test/pro_s{k}.png'); shots.append(k)
                await tap(pg,2,150)
            else:
                await pg.screenshot(path=f'test/pro_s{k}.png'); shots.append(k)
        print('shots', shots, 'pose', await pg.evaluate("__fv && __fv.pose && JSON.stringify(__fv.pose)"))
        for _ in range(30):
            if await pg.query_selector('.dlgwrap.dark'): break
            if await pg.query_selector('.dlgwrap'): await tap(pg,1,150)
            await pg.wait_for_timeout(300)
        await pg.wait_for_timeout(1500); await pg.screenshot(path='test/pro_after.png')
        print('after dark', await pg.query_selector('.dlgwrap.dark') is not None)
        for _ in range(25):
            if not await pg.query_selector('.dlgwrap:not(.out)'): break
            await tap(pg,1,120)
        await pg.wait_for_timeout(700)
        print('hub', await pg.evaluate("document.querySelector('.dlgwrap')===null"), await pg.evaluate("__C.S.story.prologue"))
        # skip path
        await pg.evaluate("localStorage.removeItem('ringkoenig_save')")
        await pg.goto(URL); await pg.wait_for_timeout(800)
        await pg.click('[data-a=newcareer]'); await pg.click('[data-a=start][data-v=pro]'); await pg.click('[data-a=create]'); await pg.wait_for_timeout(1200)
        await pg.click('.dskip'); await pg.wait_for_timeout(900)
        print('skip -> dark', await pg.query_selector('.dlgwrap.dark') is not None, await pg.evaluate("!!window.__fv && document.body.classList.contains('fighting')"))
        await pg.click('.dskip'); await pg.wait_for_timeout(700)
        print('hub2', await pg.evaluate("document.querySelector('.dlgwrap')===null"))
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main())
