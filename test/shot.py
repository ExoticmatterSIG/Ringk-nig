import sys, asyncio
from playwright.async_api import async_playwright
async def main(url, out, w, h, wait=500, mobile=False):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':w,'height':h}, has_touch=mobile, is_mobile=mobile, device_scale_factor=1)
        errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append('console:'+m.type+': '+m.text) if m.type in ('error','warning') else None)
        await pg.goto(url)
        await pg.wait_for_timeout(wait)
        await pg.screenshot(path=out)
        print('\n'.join(errs) or 'no errors')
        await b.close()
a=sys.argv
asyncio.run(main(a[1],a[2],int(a[3]),int(a[4]),int(a[5]) if len(a)>5 else 500))
