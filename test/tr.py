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
        await pg.click('[data-a=tab][data-v=fights]'); await pg.click('[data-a=accept]'); await pg.wait_for_timeout(200)
        ev = await pg.query_selector('#modal.show [data-a=event]')
        if ev: await ev.click()
        await pg.click('[data-a=tab][data-v=train]'); await pg.wait_for_timeout(200)
        secs = await pg.query_selector_all('.scroll-body section')
        for k in range(1,4): await secs[k].screenshot(path=f'test/tr{k}.png')
        await pg.click('[data-a=tab][data-v=team]'); await pg.wait_for_timeout(200)
        secs = await pg.query_selector_all('.scroll-body section'); await secs[0].screenshot(path='test/tr4.png')
        await pg.click('[data-a=tab][data-v=home]'); await pg.wait_for_timeout(200)
        secs = await pg.query_selector_all('.scroll-body section'); await secs[1].screenshot(path='test/tr5.png'); await secs[2].screenshot(path='test/tr6.png')
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main())
