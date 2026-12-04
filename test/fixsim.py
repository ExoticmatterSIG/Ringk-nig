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
        ok=0
        for trial in range(5):
            await pg.evaluate("""(()=>{const S=__C.S; S.event=null; if(!S.next) __C.acceptOffer(S.offers[0].id); S.next.weeks=0; S.boxer.susp=0;
              S.fix={gang:'hafen',round:3,pay:10000,title:false,opp:S.next.opp.id}; S.boxer.stats={pow:99,spd:99,sta:99,chin:99,def:99,ref:99,iq:99,heart:99};})()""")
            await pg.click('[data-a=tab][data-v=home]'); await pg.wait_for_timeout(150)
            await pg.click('[data-a=prefight]'); await pg.wait_for_timeout(200)
            lbl = await pg.evaluate("document.querySelector('[data-a=fight-sim]').innerText")
            await pg.click('[data-a=fight-sim]'); await pg.wait_for_timeout(300)
            t = await pg.evaluate("document.querySelector('.rep').innerText")
            res = t.split('\n')[0]; method = [l for l in t.split('\n') if 'Runde' in l][:1]
            paid = 'Sporttasche' in t or 'Kommission' in t
            print(trial, lbl, '|', res, method, 'syndicate settled:', paid, 'fix left:', await pg.evaluate("!!__C.S.fix"))
            ok += (res=='NIEDERLAGE' and paid)
            await pg.click('[data-a=hub]'); await pg.wait_for_timeout(150)
            ev = await pg.query_selector('#modal.show [data-a=event]')
            if ev: await ev.click()
            await pg.evaluate("__C.S.boxer.susp=0; __C.S.boxer.injuries=[]; __C.genOffers();")
        print('kept as agreed:', ok, '/ 5')
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main())
