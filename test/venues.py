import asyncio, sys
from playwright.async_api import async_playwright
URL='file:///home/claude/boxer/dist/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':390,'height':844}, has_touch=True, is_mobile=True, device_scale_factor=2)
        await pg.add_init_script("window.__TEST=1;window.__NOPRO=1")
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e))); pg.on('console', lambda m: m.type=='error' and errs.append('CONSOLE '+m.text))
        await pg.goto(URL); await pg.wait_for_timeout(1200)
        for env in ['gym','hall','arena','stadium']:
            await pg.click('[data-a=quick]'); await pg.wait_for_timeout(200)
            await pg.click(f'[data-a=q][data-k=env][data-v={env}]'); await pg.click('[data-a=q-go]'); await pg.wait_for_timeout(2000)
            await pg.screenshot(path=f'test/v_{env}.png')
            if env=='stadium':
                print('intro state', await pg.evaluate("__fv.fight.state"), 'skip visible', await pg.is_visible('.skipintro'))
                await pg.wait_for_timeout(4200)
                print('after intro', await pg.evaluate("__fv.fight.state"))
            # push camera to the corner so the coach is visible
            await pg.evaluate("__fv.fight.a.x=-3.6; __fv.fight.b.x=-2.4")
            await pg.wait_for_timeout(900)
            await pg.screenshot(path=f'test/v_{env}_corner.png')
            if env=='arena':
                await pg.click('[data-a=pause]'); await pg.wait_for_timeout(700)
                await pg.screenshot(path='test/v_pause.png')
                await pg.click('[data-a=help]'); await pg.wait_for_timeout(200)
                await pg.screenshot(path='test/v_pause_help.png')
                await pg.click('[data-a=resume]'); await pg.wait_for_timeout(300)
                await pg.evaluate("__fv.fight.time=0.3")
                await pg.wait_for_selector('[data-a=next]', timeout=8000); await pg.wait_for_timeout(800)
                await pg.screenshot(path='test/v_corner.png')
                await pg.click('[data-a=next]'); await pg.wait_for_timeout(900)
                print('after next', await pg.evaluate("__fv.fight.state"))
                await pg.screenshot(path='test/v_card.png')
                await pg.wait_for_timeout(1600)
                print('after card', await pg.evaluate("__fv.fight.state"), await pg.evaluate("__fv.fight.round"))
            await pg.evaluate("__fv.destroy(); __fv.onDone(null,null)"); await pg.wait_for_timeout(500)
            if await pg.is_visible('[data-a=title]'): await pg.click('[data-a=title]')
            await pg.wait_for_timeout(300)
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main())
