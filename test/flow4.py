import asyncio
from playwright.async_api import async_playwright
URL='file:///home/claude/boxer/dist/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':844,'height':390}, has_touch=True, is_mobile=True)
        errs=[]
        pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        await pg.click('[data-a=settings]'); await pg.wait_for_timeout(300)
        await pg.click('#modal [data-a=set][data-k=diff][data-v=schwer]'); await pg.wait_for_timeout(200)
        await pg.click('#modal [data-a=closemodal]')
        await pg.click('[data-a=tutorial]'); await pg.wait_for_timeout(1500)
        # touch joystick drag and button taps
        await pg.mouse.move(100,300); await pg.mouse.down(); await pg.mouse.move(160,300, steps=5); await pg.wait_for_timeout(600); await pg.mouse.up()
        for sel in ['.p-jab','.p-cross','.p-hook','.p-upper','.p-dodge','.p-jab','.p-hook']:
            await pg.tap(sel); await pg.wait_for_timeout(250)
        await pg.screenshot(path='test/t_tut.png')
        await pg.tap('[data-a=pause]'); await pg.wait_for_timeout(200)
        await pg.tap('[data-a=quit]'); await pg.wait_for_timeout(800)
        await pg.wait_for_timeout(300)
        await pg.screenshot(path='test/t_cont.png')
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main())
