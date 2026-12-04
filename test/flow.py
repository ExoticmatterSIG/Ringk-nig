import sys, asyncio
from playwright.async_api import async_playwright
URL='file:///home/claude/boxer/dist/index.html'
async def main(w,h,tag):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':w,'height':h}, has_touch=True, is_mobile=True, device_scale_factor=2)
        errs=[]
        pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        pg.on('console', lambda m: errs.append('console:'+m.type+': '+m.text) if m.type in ('error',) else None)
        await pg.goto(URL); await pg.wait_for_timeout(2500)
        await pg.screenshot(path=f'test/{tag}_1title.png')
        await pg.click('[data-a=newcareer]'); await pg.wait_for_timeout(500)
        await pg.screenshot(path=f'test/{tag}_2create.png')
        await pg.click('[data-a=create]'); await pg.wait_for_timeout(800)
        await pg.screenshot(path=f'test/{tag}_3hub.png')
        await pg.click('[data-a=tab][data-v=fights]'); await pg.wait_for_timeout(400)
        await pg.screenshot(path=f'test/{tag}_4fights.png')
        await pg.click('[data-a=accept]'); await pg.wait_for_timeout(400)
        for i in range(6):
            ev = await pg.query_selector('#modal.show [data-a=event]')
            if ev: await ev.click(); await pg.wait_for_timeout(200)
            btn = await pg.query_selector('[data-a=prefight]')
            if btn: break
            await pg.click('[data-a=rest]'); await pg.wait_for_timeout(300)
        ev = await pg.query_selector('#modal.show [data-a=event]')
        if ev: await ev.click(); await pg.wait_for_timeout(200)
        await pg.click('[data-a=prefight]'); await pg.wait_for_timeout(500)
        await pg.screenshot(path=f'test/{tag}_5pre.png', full_page=False)
        await pg.click('[data-a=fight-play]'); await pg.wait_for_timeout(2500)
        # walk forward and punch via keyboard
        await pg.keyboard.down('d'); await pg.wait_for_timeout(600); await pg.keyboard.up('d')
        for k in 'jjkljkil':
            await pg.keyboard.press(k); await pg.wait_for_timeout(180)
        await pg.screenshot(path=f'test/{tag}_6fight.png')
        await pg.wait_for_timeout(3000)
        await pg.screenshot(path=f'test/{tag}_7fight.png')
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main(int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]))
