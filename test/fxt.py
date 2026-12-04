import asyncio
from playwright.async_api import async_playwright
URL='file:///home/claude/boxer/dist/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':412,'height':860}, has_touch=True, is_mobile=True)
        await pg.add_init_script("window.__TEST=1;window.__NOPRO=1")
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(300)
        await pg.evaluate("localStorage.setItem('ringkoenig_settings', JSON.stringify({roundTime:90,sound:false,diff:'dummy'}))")
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        await pg.click('[data-a=quick]'); await pg.click('[data-a=q][data-k=lvl][data-v="40"]'); await pg.click('[data-a=q-go]')
        await pg.wait_for_timeout(1500)
        # place fighters close, make opponent passive
        await pg.evaluate("const F=__fv.fight; F.a.x=-0.6; F.b.x=0.5; F.ai.b.dm=0.01; F.ai.b.update=()=>{};")
        # uppercut sequence frames
        await pg.evaluate("__fv.fight.punch(__fv.fight.a,'upper','head')")
        shots=[]
        for i in range(6):
            await pg.wait_for_timeout(70); await pg.screenshot(path=f'test/up{i}.png', clip={'x':0,'y':300,'width':412,'height':330})
        # blood + swell
        await pg.evaluate("const A=__fv.fight.a; A.cuts=3.6; A.swell=4.2;")
        await pg.wait_for_timeout(500); await pg.screenshot(path='test/fx_blood.png')
        # stun
        await pg.evaluate("const A=__fv.fight.a; A.cuts=0; A.swell=0; A.stun=3; A.head=20;")
        await pg.wait_for_timeout(400); await pg.screenshot(path='test/fx_stun.png')
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main())
