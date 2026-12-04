import asyncio
from playwright.async_api import async_playwright
URL='file:///home/claude/boxer/dist/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':412,'height':860}, has_touch=True, is_mobile=True)
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(300)
        await pg.evaluate("localStorage.setItem('ringkoenig_settings', JSON.stringify({roundTime:90,sound:false,diff:'schwer'}))")
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        await pg.click('[data-a=quick]'); await pg.click('[data-a=q][data-k=lvl][data-v="85"]'); await pg.click('[data-a=q][data-k=sb][data-v=slugger]'); await pg.click('[data-a=q-go]')
        await pg.wait_for_timeout(1600)
        await pg.keyboard.down('a'); await pg.wait_for_timeout(2200); await pg.keyboard.up('a')
        await pg.screenshot(path='test/pv1_corner.png')
        await pg.keyboard.down('d'); await pg.keyboard.press('Shift'); await pg.wait_for_timeout(220)
        await pg.screenshot(path='test/pv2_mid.png')
        await pg.wait_for_timeout(400); await pg.keyboard.up('d')
        await pg.screenshot(path='test/pv3_after.png')
        # now get knocked down and try to get up by tapping
        stood=None
        for i in range(900):
            if await pg.query_selector('.mashbtn.show'):
                await pg.screenshot(path='test/pv4_mash.png')
                for j in range(60):
                    if not await pg.query_selector('.mashbtn.show'): break
                    await pg.tap('.mashbtn'); await pg.wait_for_timeout(55)
                await pg.wait_for_timeout(300)
                await pg.screenshot(path='test/pv5_afterm.png')
                txt = await pg.evaluate("document.querySelector('.pop').innerText + ' | ' + document.querySelector('.count').innerText")
                stood=txt; break
            if await pg.query_selector('[data-a=next]'): await pg.click('[data-a=next]')
            if await pg.query_selector('[data-a=finish]'): break
            await pg.wait_for_timeout(100)
        print('after mash:', stood)
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main())
