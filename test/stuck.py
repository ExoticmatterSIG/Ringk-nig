import asyncio
from playwright.async_api import async_playwright
URL='file:///home/claude/boxer/dist/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':412,'height':900}, has_touch=True, is_mobile=True)
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(300)
        await pg.evaluate("localStorage.setItem('ringkoenig_settings', JSON.stringify({roundTime:45,sound:false,diff:'leicht'}))")
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        await pg.click('[data-a=quick]'); await pg.click('[data-a=q][data-k=lvl][data-v="40"]'); await pg.click('[data-a=q-go]')
        await pg.wait_for_selector('[data-a=next]', timeout=80000)
        print('corner open')
        # 1) pause pressed during corner -> must be ignored
        await pg.evaluate("document.querySelector('[data-a=pause]').click()")
        await pg.wait_for_timeout(300)
        print('after pause click, corner still there:', await pg.query_selector('[data-a=next]') is not None)
        # 2) overlay vanishes somehow -> watchdog must bring it back
        await pg.evaluate("const o=document.querySelector('.ovl'); o.classList.remove('show'); o.innerHTML=''")
        await pg.wait_for_timeout(300)
        print('watchdog restored corner:', await pg.query_selector('[data-a=next]') is not None)
        await pg.click('[data-a=next]'); await pg.wait_for_timeout(2500)
        rnd = await pg.evaluate("document.querySelector('.rnd').textContent"); t1 = await pg.evaluate("document.querySelector('.tm').textContent")
        await pg.wait_for_timeout(2000); t2 = await pg.evaluate("document.querySelector('.tm').textContent")
        print('round', rnd, 'clock', t1, '->', t2)
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main())
