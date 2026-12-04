import asyncio
from playwright.async_api import async_playwright
URL='file:///home/claude/boxer/dist/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':400,'height':860}, has_touch=True, is_mobile=True)
        await pg.add_init_script("window.__TEST=1;window.__NOPRO=1")
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        await pg.click('[data-a=newcareer]'); await pg.click('[data-a=start][data-v=pro]'); await pg.click('[data-a=create]'); await pg.wait_for_timeout(300)
        await pg.evaluate("const S=__C.S; S.event=null; S.rec.w=2; S.boxer.energy=15; S.nextShow=S.week; S.offers=[]; __C.genOffers();")
        await pg.click('[data-a=tab][data-v=fights]'); await pg.wait_for_timeout(200)
        el = await pg.query_selector('.offer'); await el.screenshot(path='test/show_offer.png')
        await pg.click('[data-a=tab][data-v=train]'); await pg.wait_for_timeout(200)
        secs = await pg.query_selector_all('.scroll-body section'); await secs[1].screenshot(path='test/show_train.png')
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main())
