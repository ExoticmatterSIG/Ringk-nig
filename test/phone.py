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
        await pg.click('[data-a=newcareer]'); await pg.wait_for_timeout(200)
        # pose preview: get-up frames
        for pose in ['kneelh','kneel','rise']:
            await pg.evaluate(f"(()=>{{const b=document.createElement('button');b.dataset.a='pose';b.dataset.v='{pose}';document.querySelector('.pvbtns').appendChild(b);b.click();}})()")
            await pg.wait_for_timeout(150)
            el = await pg.query_selector('.pv'); await el.screenshot(path=f'test/pose_{pose}.png')
        await pg.click('[data-a=start][data-v=pro]'); await pg.click('[data-a=create]'); await pg.wait_for_timeout(500)
        await pg.evaluate("""(()=>{const S=__C.S; S.event=null; for(let i=0;i<30;i++){S.event=null; __C.doRest(); __C.endWeek(); S.event=null;} S.money=12000;
          const r=S.pool[8]; __C.addRival(r,'Test-Post'); const p=S.pool.find(x=>x.id===r.id);
          S.rivalCall={id:'rc1',rival:p.id,opp:{...p,look:{...p.look,bare:true,pants:'#2d3e5c'},type:'Dein Rivale'},stake:1200,risk:0.1,loc:'Parkhaus Nord',until:S.week+2};
          __C.acceptOffer(S.offers[0].id); S.offers=[]; __C.genOffers && 0; })()""")
        await pg.click('[data-a=home]') if await pg.query_selector('[data-a=home]') else None
        await pg.wait_for_timeout(300)
        if await pg.is_visible('#modal.show'): await pg.click('#modal [data-a=event], #modal [data-a=closemodal]')
        await pg.wait_for_timeout(300)
        await pg.screenshot(path='test/ph_home.png')
        for app in ['kampf','rang','boxgram','strasse','training','bank','akte','woche']:
            await pg.click(f'.phone [data-a=app][data-v={app}]'); await pg.wait_for_timeout(350)
            if await pg.is_visible('#modal.show'): await pg.click('#modal [data-a=event], #modal [data-a=closemodal]'); await pg.wait_for_timeout(200)
            await pg.screenshot(path=f'test/ph_{app}.png')
            await pg.click('[data-a=home].navback'); await pg.wait_for_timeout(250)
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main())
