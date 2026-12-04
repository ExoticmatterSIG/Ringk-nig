import asyncio
from playwright.async_api import async_playwright
URL='file:///home/claude/boxer/dist/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':400,'height':860}, has_touch=True, is_mobile=True)
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        await pg.click('[data-a=newcareer]'); await pg.click('[data-a=create]'); await pg.wait_for_timeout(400)
        # burn money: rest repeatedly until in minus / debt event
        for i in range(40):
            ev = await pg.query_selector('#modal.show [data-a=event]')
            if ev:
                txt = await pg.evaluate("document.querySelector('#modal').innerText")
                if 'Dispo' in txt:
                    await pg.screenshot(path='test/biz_debt.png'); print('DEBT EVENT at loop', i); break
                await ev.click(); await pg.wait_for_timeout(100)
            if await pg.query_selector('[data-a=prefight]'):
                await pg.click('[data-a=prefight]'); await pg.click('[data-a=fight-sim]'); await pg.wait_for_timeout(300); await pg.click('[data-a=hub]'); continue
            await pg.click('[data-a=tab][data-v=biz]'); await pg.click('[data-a=promo][data-v=charity]') if await pg.query_selector('[data-a=promo][data-v=charity]:not([disabled])') else None
            await pg.click('[data-a=tab][data-v=home]'); await pg.click('[data-a=rest]'); await pg.wait_for_timeout(80)
        ev = await pg.query_selector('#modal.show [data-a=event]')
        if ev: await ev.click(); await pg.wait_for_timeout(200)
        await pg.click('[data-a=tab][data-v=biz]'); await pg.wait_for_timeout(200)
        await pg.screenshot(path='test/biz_tab.png', full_page=True)
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main())
