import asyncio
from playwright.async_api import async_playwright
URL='file:///home/claude/boxer/dist/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':400,'height':860}, has_touch=True, is_mobile=True)
        await pg.add_init_script("window.__TEST=1;window.__NOPRO=1; if(!localStorage.getItem('ringkoenig_settings')) localStorage.setItem('ringkoenig_settings', JSON.stringify({tourDone:true}))")
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        await pg.click('[data-a=newcareer]'); await pg.click('[data-a=start][data-v=pro]'); await pg.click('[data-a=create]'); await pg.wait_for_timeout(300)
        await pg.evaluate("const S=__C.S; S.event=null; __C.acceptOffer(S.offers[0].id); S.next.weeks=0;")
        await pg.click('.dock [data-a=app][data-v=kampf]'); await pg.click('.navback'); await pg.click('[data-a=prefight]'); await pg.click('[data-a=fight-play]'); await pg.wait_for_timeout(1500)
        await pg.evaluate("__fv.fight.time=0.5")
        await pg.wait_for_selector('[data-a=towel]', timeout=8000)
        # immediate tap (grace period) must be ignored
        await pg.evaluate("document.querySelector('[data-a=towel]').click()")
        print('confirm after instant tap:', await pg.query_selector('.confirm') is not None)
        await pg.wait_for_timeout(800)
        await pg.click('[data-a=towel]'); await pg.wait_for_timeout(200)
        print('confirm shown:', await pg.query_selector('.confirm') is not None)
        await pg.screenshot(path='test/towel.png')
        await pg.click('[data-a=towel-no]'); await pg.wait_for_timeout(200)
        print('after "Weiterkämpfen": corner still open:', await pg.query_selector('[data-a=next]') is not None, 'state', await pg.evaluate("__fv.fight.state"))
        await pg.click('[data-a=towel]'); await pg.wait_for_timeout(500); await pg.click('[data-a=towel-yes]'); await pg.wait_for_timeout(300)
        print('after "Ja": state', await pg.evaluate("__fv.fight.state"))
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main())
