import asyncio
from playwright.async_api import async_playwright
URL='file:///home/claude/boxer/dist/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':412,'height':860}, has_touch=True, is_mobile=True)
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(300)
        await pg.evaluate("localStorage.setItem('ringkoenig_settings', JSON.stringify({roundTime:90,sound:false,diff:'leicht'}))")
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        await pg.click('[data-a=quick]'); await pg.click('[data-a=q][data-k=lvl][data-v="40"]'); await pg.click('[data-a=q-go]')
        await pg.wait_for_timeout(1500)
        await pg.keyboard.down('d'); await pg.wait_for_timeout(900)
        await pg.keyboard.press('Shift')
        for i in range(4):
            await pg.wait_for_timeout(110); await pg.screenshot(path=f'test/pp{i}.png')
        await pg.keyboard.up('d')
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main())
