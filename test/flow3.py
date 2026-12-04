import sys, asyncio
from playwright.async_api import async_playwright
URL='file:///home/claude/boxer/dist/index.html'
async def main(w,h,tag):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':w,'height':h}, has_touch=True, is_mobile=True, device_scale_factor=1)
        errs=[]
        pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        pg.on('console', lambda m: errs.append('console:'+m.type+': '+m.text) if m.type=='error' and 'ERR_TUNNEL' not in m.text else None)
        await pg.goto(URL); await pg.wait_for_timeout(300)
        await pg.evaluate("localStorage.setItem('ringkoenig_settings', JSON.stringify({roundTime:45,sound:false}))")
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        await pg.click('[data-a=newcareer]'); await pg.wait_for_timeout(300)
        await pg.click('[data-a=start][data-v=pro]'); await pg.wait_for_timeout(200)
        await pg.click('[data-a=style][data-v=slugger]'); await pg.wait_for_timeout(200)
        for i in range(8): await pg.click('[data-a=pt][data-k=pow][data-v="1"]')
        for i in range(6): await pg.click('[data-a=pt][data-k=chin][data-v="1"]')
        await pg.screenshot(path=f'test/{tag}_c1.png', full_page=True)
        await pg.click('[data-a=create]'); await pg.wait_for_timeout(500)
        for t in ['fights','train','team','biz','street','more']:
            await pg.click(f'[data-a=tab][data-v={t}]'); await pg.wait_for_timeout(250)
            await pg.screenshot(path=f'test/{tag}_t_{t}.png')
        await pg.click('[data-a=tab][data-v=train]'); await pg.wait_for_timeout(200)
        await pg.click('[data-a=train][data-v=kraft]'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=f'test/{tag}_t_train2.png')
        await pg.click('[data-a=tab][data-v=fights]'); await pg.wait_for_timeout(200)
        await pg.click('[data-a=accept]'); await pg.wait_for_timeout(300)
        for i in range(14):
            ev = await pg.query_selector('#modal.show [data-a=event]')
            if ev: await ev.click(); await pg.wait_for_timeout(150)
            if await pg.query_selector('[data-a=prefight]'): break
            await pg.click('[data-a=rest]'); await pg.wait_for_timeout(200)
        ev = await pg.query_selector('#modal.show [data-a=event]')
        if ev: await ev.click(); await pg.wait_for_timeout(150)
        await pg.click('[data-a=prefight]'); await pg.wait_for_timeout(300)
        await pg.click('[data-a=fight-play]'); await pg.wait_for_timeout(1500)
        shots=0
        for i in range(2500):
            if await pg.query_selector('[data-a=finish]'): break
            if await pg.query_selector('[data-a=next]'):
                await pg.click('[data-a=instr][data-v=pressure]'); await pg.click('[data-a=next]'); await pg.wait_for_timeout(300); continue
            mash = await pg.query_selector('.mashbtn.show')
            if mash:
                if shots<1: await pg.screenshot(path=f'test/{tag}_down.png'); shots+=1
                for j in range(12): await pg.keyboard.press('j'); await pg.wait_for_timeout(40)
                continue
            await pg.keyboard.down('d'); await pg.wait_for_timeout(60); await pg.keyboard.up('d')
            await pg.keyboard.press('jkljkiljh'[i%9]); await pg.wait_for_timeout(90)
        await pg.screenshot(path=f'test/{tag}_end.png')
        await pg.click('[data-a=finish]'); await pg.wait_for_timeout(600)
        await pg.screenshot(path=f'test/{tag}_report.png', full_page=True)
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main(int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]))
