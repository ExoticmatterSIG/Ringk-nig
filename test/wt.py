import asyncio
from playwright.async_api import async_playwright
URL='file:///home/claude/boxer/dist/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':400,'height':860}, has_touch=True, is_mobile=True)
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        await pg.click('[data-a=newcareer]'); await pg.click('[data-a=start][data-v=pro]'); await pg.click('[data-a=create]'); await pg.wait_for_timeout(400)
        el = await pg.query_selector('em.wt'); await el.scroll_into_view_if_needed(); await pg.wait_for_timeout(200)
        await (await pg.query_selector('.meters')).screenshot(path='test/wt1.png')
        await pg.click('[data-a=tab][data-v=fights]'); await pg.click('[data-a=accept]'); await pg.wait_for_timeout(200)
        for i in range(3):
            ev = await pg.query_selector('#modal.show [data-a=event]')
            if ev: await ev.click(); await pg.wait_for_timeout(150)
            await pg.click('[data-a=tab][data-v=train]')
            btn = await pg.query_selector('[data-a=train][data-v=cardio]:not([disabled])')
            if not btn: break
            await btn.click(); await pg.wait_for_timeout(150)
        ev = await pg.query_selector('#modal.show [data-a=event]')
        if ev: await ev.click()
        await pg.click('[data-a=tab][data-v=home]'); await pg.wait_for_timeout(200)
        el = await pg.query_selector('em.wt'); await el.scroll_into_view_if_needed()
        await (await pg.query_selector('.meters')).screenshot(path='test/wt2.png')
        print(await pg.evaluate("[...document.querySelectorAll('em.wt')].map(e=>e.innerText).join(' || ')"))
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main())
