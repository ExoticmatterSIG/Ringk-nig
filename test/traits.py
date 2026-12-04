import asyncio
from playwright.async_api import async_playwright
URL='file:///home/claude/boxer/dist/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width':390,'height':844}, has_touch=True, is_mobile=True, device_scale_factor=2)
        await pg.add_init_script("window.__TEST=1;window.__NOPRO=1; if(!localStorage.getItem('ringkoenig_settings')) localStorage.setItem('ringkoenig_settings', JSON.stringify({tourDone:true}))")
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(1200)
        await pg.click('[data-a=newcareer]'); await pg.wait_for_timeout(300)
        await pg.click('[data-a=stance][data-v=south]'); await pg.wait_for_timeout(100)
        el = await pg.query_selector('text=Spezialschlag'); await el.scroll_into_view_if_needed()
        await pg.screenshot(path='test/t_create.png')
        await pg.click('[data-a=start][data-v=pro]'); await pg.click('[data-a=create]'); await pg.wait_for_timeout(300)
        print('boxer', await pg.evaluate("JSON.stringify([__C.S.boxer.stance, __C.S.boxer.sig])"))
        await pg.evaluate("const S=__C.S; S.event=null; __C.acceptOffer(S.offers[0].id); S.next.weeks=0;")
        await pg.click('.dock [data-a=app][data-v=kampf]'); await pg.click('.navback'); await pg.click('[data-a=prefight]'); await pg.wait_for_timeout(300)
        el = await pg.query_selector('text=Gefährlich'); await el.scroll_into_view_if_needed()
        await pg.screenshot(path='test/t_prefight.png')
        await pg.click('[data-a=fight-play]'); await pg.wait_for_timeout(2500)
        await pg.screenshot(path='test/t_fight.png')
        await pg.click('[data-a=pause]'); await pg.wait_for_timeout(700)
        await pg.click('[data-a=snd][data-v=music]'); await pg.wait_for_timeout(200)
        await pg.screenshot(path='test/t_pause.png')
        print('music setting', await pg.evaluate("JSON.parse(localStorage.getItem('ringkoenig_settings')).music"))
        await pg.click('[data-a=snd][data-v=music]'); await pg.click('[data-a=resume]'); await pg.wait_for_timeout(4000)
        print('stance a/b', await pg.evaluate("[__fv.fight.a.stance, __fv.fight.b.stance, JSON.stringify(__fv.fight.b.sig), __fv.sa.swap, __fv.sb.swap]"))
        # sanity: audio context state
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main())
