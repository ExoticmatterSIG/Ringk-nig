import asyncio
from playwright.async_api import async_playwright
URL='file:///home/claude/boxer/dist/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        for vp,tag in [({'width':390,'height':844},'p'),({'width':844,'height':390},'l')]:
            pg = await b.new_page(viewport=vp, has_touch=True, is_mobile=True, device_scale_factor=2)
            await pg.add_init_script("window.__TEST=1;window.__NOPRO=1")
            errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
            await pg.goto(URL); await pg.wait_for_timeout(1200)
            for env in ['gym','stadium']:
                await pg.click('[data-a=quick]'); await pg.wait_for_timeout(200)
                await pg.click(f'[data-a=q][data-k=env][data-v={env}]'); await pg.click('[data-a=q-go]'); await pg.wait_for_timeout(1500)
                if env=='stadium': await pg.click('[data-a=skipintro]'); await pg.wait_for_timeout(400); print('skip ->', await pg.evaluate("__fv.fight.state"))
                await pg.screenshot(path=f'test/w_{tag}_{env}.png')
                await pg.evaluate("__fv.destroy(); __fv.onDone(null,null)"); await pg.wait_for_timeout(400)
                if await pg.is_visible('[data-a=title]'): await pg.click('[data-a=title]')
                await pg.wait_for_timeout(200)
            print(tag, errs or 'ok')
            await pg.close()
        await b.close()
asyncio.run(main())
