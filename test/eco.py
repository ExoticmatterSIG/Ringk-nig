import asyncio
from playwright.async_api import async_playwright
URL='file:///home/claude/boxer/dist/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':400,'height':860}, has_touch=True, is_mobile=True)
        await pg.add_init_script("window.__TEST=1;window.__NOPRO=1")
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        await pg.click('[data-a=newcareer]'); await pg.click('[data-a=start][data-v=pro]'); await pg.click('[data-a=create]'); await pg.wait_for_timeout(300)
        await pg.evaluate("const S=__C.S; S.money=600000; S.fame=40; S.rep=80; S.rec.w=12; __C.acceptOffer(S.offers[0].id); __C.genGangOffers(); __C.invest('etf',50000); __C.buyLux('auto');")
        ev = await pg.query_selector('#modal.show [data-a=event]')
        if ev: await ev.click()
        await pg.click('[data-a=tab][data-v=biz]'); await pg.wait_for_timeout(200)
        await pg.click('[data-a=bizsub][data-v=besitz]'); await pg.wait_for_timeout(200)
        await pg.screenshot(path='test/e_besitz.png')
        await pg.click('[data-a=bizsub][data-v=anlagen]'); await pg.wait_for_timeout(200)
        await pg.click('[data-a=inv][data-k=krypto][data-v="10000"]'); await pg.wait_for_timeout(200)
        await pg.screenshot(path='test/e_anlagen.png')
        await pg.click('[data-a=tab][data-v=street]'); await pg.wait_for_timeout(200)
        secs = await pg.query_selector_all('.scroll-body section')
        await secs[-2].screenshot(path='test/e_mil1.png'); await secs[-1].screenshot(path='test/e_mil2.png')
        # accept fix if offered then go to prefight
        fixbtn = await pg.evaluate("(()=>{const o=__C.S.gangOffers.find(o=>o.type==='fix'); return o?o.id:null})()")
        print('fix offer', fixbtn)
        if fixbtn:
            await pg.click(f'[data-a=gang-yes][data-v="{fixbtn}"]'); await pg.wait_for_timeout(200)
            await pg.evaluate("__C.S.next.weeks=0")
            await pg.click('[data-a=tab][data-v=home]'); await pg.wait_for_timeout(200)
            await pg.click('[data-a=prefight]'); await pg.wait_for_timeout(300)
            el = await pg.query_selector('.card.hot'); await el.scroll_into_view_if_needed(); await el.screenshot(path='test/e_fix.png')
            await pg.click('[data-a=fix-keep]'); await pg.wait_for_timeout(500)
            print('report:', (await pg.evaluate("document.querySelector('.rep').innerText"))[:400].replace('\n',' | '))
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main())
