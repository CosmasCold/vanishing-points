import { ChromeMcpClient } from './chrome-mcp.mjs';
async function main(){
  const client = new ChromeMcpClient(["--isolated","--headless","--viewport=1280x800","--no-usage-statistics","--no-performance-crux"]);
  await client.init();
  const pages = await client.newPage("http://localhost:3000/");
  const pageId = 2;
  for (let i=0;i<40;i++){
    await client.evaluateScript(`
      (function(){
        const b=document.querySelector('button');
        if(b&&(b.innerText||'').trim().toUpperCase()==='ENTER'){ try{ const ev=new MouseEvent('click',{bubbles:true,clientX:1,clientY:1}); b.dispatchEvent(ev);}catch(e){} }
        if(document.body&&document.body.innerText&&(document.body.innerText.includes('WASD')||document.body.innerText.includes('FPS'))) throw new Error('READY');
      })()
    `, pageId).catch(()=>{});
    await new Promise(r=>setTimeout(r,1500));
  }
  await new Promise(r=>setTimeout(r,2500));

  // Navigate: find case-14 / Voron trigger and click it.
  await client.evaluateScript(`
    (async function(){
      const wait=ms=>new Promise(r=>setTimeout(r,ms));
      // wait for case gallery / selector
      for (let i=0;i<40;i++){
        const t=document.body?document.body.innerText:"";
        if(t.includes('Voron')||t.includes('case-14')||t.includes('Case')||document.querySelector('a[href*="case-14"i]')) break;
        await wait(1200);
      }
      // click the Voron / case-14 trigger
      const target = document.querySelector('a[href*="case-14"i]') || document.querySelector('button') || document.querySelector('[class*="case"] a, [class*="cases"] a') || document.querySelectorAll('a, button').namedItem?.(function(x){return (x.textContent||"").includes('Voron')}()) || document.querySelector('a');
      if(target){
        try{ const ev=new MouseEvent('click',{bubbles:true,clientX:1,clientY:1}); target.dispatchEvent(ev);}catch(e){}
      }
      await wait(6000);
      return {
        pathname: location.pathname,
        body: document.body?document.body.innerText.slice(0,120):"",
        title: document.title,
      };
    })()
  `, pageId);
  const nav = await client.evaluateScript(`
    (async function(){
      await new Promise(r=>setTimeout(r,2500));
      return {
        pathname: location.pathname,
        body: document.body?document.body.innerText.slice(0,200):"",
        title: document.title,
      };
    })()
  `, pageId);
  console.log("NAV", JSON.stringify(nav.content.find(c=>c.type==="text").text).slice(0,800));
  await client.close();
  process.exit(0);
}
main().catch(e=>{ console.error("FATAL", e); process.exit(1); });
