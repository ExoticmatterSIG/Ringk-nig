import asyncio
from playwright.async_api import async_playwright
URL='file:///home/claude/boxer/dist/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':400,'height':860}, has_touch=True, is_mobile=True)
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        await pg.click('[data-a=newcareer]'); await pg.click('[data-a=create]'); await pg.wait_for_timeout(400)
        for i in range(12):
            ev = await pg.query_selector('#modal.show [data-a=event]')
            if ev: await ev.click(); await pg.wait_for_timeout(100)
            if await pg.query_selector('[data-a=prefight]'): break
            await pg.click('[data-a=rest]'); await pg.wait_for_timeout(60)
        ev = await pg.query_selector('#modal.show [data-a=event]')
        if ev: await ev.click()
        await pg.click('[data-a=tab][data-v=biz]'); await pg.wait_for_timeout(200)
        secs = await pg.query_selector_all('.scroll-body section')
        for k in (1,2,3):
            await secs[k].screenshot(path=f'test/bz{k}.png')
        await b.close()
asyncio.run(main())
