import sys, asyncio, json
from playwright.async_api import async_playwright
URL='file:///home/claude/boxer/dist/index.html'
async def main(w,h,tag):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':w,'height':h}, has_touch=True, is_mobile=True, device_scale_factor=2)
        errs=[]
        pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        pg.on('console', lambda m: errs.append('console:'+m.type+': '+m.text) if m.type=='error' and 'ERR_TUNNEL' not in m.text else None)
        await pg.goto(URL); await pg.wait_for_timeout(300)
        await pg.evaluate("localStorage.setItem('ringkoenig_settings', JSON.stringify({roundTime:45,sound:false}))")
        await pg.goto(URL); await pg.wait_for_timeout(2000)
        await pg.screenshot(path=f'test/{tag}_1title.png')
        await pg.click('[data-a=quick]'); await pg.wait_for_timeout(400)
        await pg.click('[data-a=q][data-k=env][data-v=street]'); await pg.wait_for_timeout(200)
        await pg.click('[data-a=q][data-k=lvl][data-v="40"]'); await pg.wait_for_timeout(200)
        await pg.click('[data-a=q-go]'); await pg.wait_for_timeout(1800)
        await pg.keyboard.down('d'); await pg.wait_for_timeout(500); await pg.keyboard.up('d')
        for i in range(40):
            await pg.keyboard.press('jkli'[i%4]); await pg.wait_for_timeout(110)
            if i==12: await pg.screenshot(path=f'test/{tag}_2street.png')
        await pg.wait_for_timeout(500)
        await pg.screenshot(path=f'test/{tag}_3street.png')
        # tap pause via touch
        await pg.tap('[data-a=pause]'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=f'test/{tag}_4pause.png')
        await pg.tap('[data-a=quit]'); await pg.wait_for_timeout(800)
        # arena quick fight 3 rounds: wait for corner
        await pg.click('[data-a=q][data-k=env][data-v=arena]'); await pg.wait_for_timeout(200)
        await pg.click('[data-a=q-go]'); await pg.wait_for_timeout(1500)
        for i in range(60):
            await pg.keyboard.press('jjk'[i%3]); await pg.wait_for_timeout(120)
            if await pg.query_selector('.ovl.show'): break
        await pg.wait_for_timeout(46000)
        await pg.screenshot(path=f'test/{tag}_5corner.png')
        st = await pg.evaluate("document.querySelector('.ovl').innerText.slice(0,200)")
        print('OVL:', st.replace('\n',' | '))
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main(int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]))
