import asyncio
from playwright.async_api import async_playwright
URL='file:///home/claude/boxer/dist/index.html'
async def run(pg, start, tag):
    await pg.click('[data-a=newcareer]'); await pg.wait_for_timeout(300)
    await pg.click(f'[data-a=start][data-v={start}]'); await pg.click('[data-a=create]'); await pg.wait_for_timeout(400)
    await pg.click('[data-a=tab][data-v=fights]'); await pg.click('[data-a=accept]'); await pg.wait_for_timeout(300)
    for i in range(14):
        ev = await pg.query_selector('#modal.show [data-a=event]')
        if ev: await ev.click(); await pg.wait_for_timeout(150)
        if await pg.query_selector('[data-a=prefight]'): break
        await pg.click('[data-a=rest]'); await pg.wait_for_timeout(150)
    ev = await pg.query_selector('#modal.show [data-a=event]')
    if ev: await ev.click(); await pg.wait_for_timeout(150)
    await pg.click('[data-a=prefight]'); await pg.click('[data-a=fight-sim]'); await pg.wait_for_timeout(700)
    await pg.screenshot(path=f'test/rep_{tag}.png', full_page=True)
    await pg.click('[data-a=hub]'); await pg.wait_for_timeout(200)
    ev = await pg.query_selector('#modal.show [data-a=event]')
    if ev: await ev.click(); await pg.wait_for_timeout(150)
    await pg.click('[data-a=tab][data-v=more]'); await pg.click('[data-a=retire]'); await pg.click('[data-a=retire-yes]'); await pg.click('[data-a=title]'); await pg.wait_for_timeout(300)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':400,'height':860}, has_touch=True, is_mobile=True)
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        await run(pg,'amateur','am'); await run(pg,'pro','pro')
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main())
