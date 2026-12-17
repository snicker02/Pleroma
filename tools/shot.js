const {chromium}=require('playwright');
const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css'};
const srv=http.createServer((rq,rs)=>{
  let f=path.join(ROOT,rq.url==='/'?'/index.html':rq.url.split('?')[0]);
  if(!fs.existsSync(f)){rs.writeHead(404);return rs.end('nope');}
  rs.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});
  rs.end(fs.readFileSync(f));
});
(async()=>{
  await new Promise(r=>srv.listen(0, r));
  const PORT = srv.address().port;
  const out=process.argv[2]||'shot.png';
  const tweaks=process.argv[3]?JSON.parse(process.argv[3]):{};
  const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const p=await b.newPage({viewport:{width:520,height:924}});
  /* Block every off-site request. The page pulls snicker-kit, the shared
     bridge and analytics from the live site; a test that depends on those
     fails whenever the network does and is not testing this repo. */
  await p.route('**/*', r => {
    const u = r.request().url();
    r[/^(https?:\/\/(localhost|127\.0\.0\.1)|data:|blob:)/.test(u) ? 'continue' : 'abort']();
  });
  const errs=[];
  p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,400));});
  p.on('pageerror',e=>errs.push('PAGEERROR: '+e.message));
    await p.addInitScript(() => {
    /* Structure changes wait for APPLY by default, so a harness that only
       sets sliders would silently measure the DEFAULTS — a run with bands
       and discs on reported the baseline 17 draws until this was added. */
    try { localStorage.setItem('pleroma.confirm', '0'); } catch (_) {}
  });
await p.goto('http://localhost:'+PORT+'/index.html');
  await p.waitForTimeout(3000);
  if(Object.keys(tweaks).length){
    const missing = await p.evaluate(t=>{
      const miss=[];
      /* "_preset": "<NAME>" must be selected FIRST. applySettings() resets to
         DEFAULTS before it writes a preset, so selecting a preset after the
         sliders wipes every explicit tweak in the same object — three renders
         with different tweaks came back byte-identical before this was moved. */
      if(t._preset){ const sel=document.getElementById('preset');
        sel.value=t._preset; sel.dispatchEvent(new Event('change')); }
      for(const[k,v]of Object.entries(t)){
      if(k.startsWith('_')) continue;          /* directives, not controls */
      const el=document.getElementById(k); if(!el){miss.push(k);continue;}
      el.value=v;
      /* A <select> given a value no <option> carries silently keeps its old
         value (or goes blank): res="0.35" is not an option, and it sized the
         canvas NaN x NaN and rendered black rather than failing. */
      if(el.tagName==='SELECT' && el.value!==String(v)) miss.push(k+'="'+v+'" (no such option)');
      el.dispatchEvent(new Event('input')); el.dispatchEvent(new Event('change'));}
      /* "_click": "<buttonId>" fires a panel button after the sliders settle */
      if(t._click){const b=document.getElementById(t._click); if(b)b.click(); else console.error('no btn '+t._click);}
      /* "_dbg": "<n>" selects a diagnostic channel (10 = the AO buffer) */
      if(t._dbg !== undefined){ window.__dbgMode = parseInt(t._dbg,10)||0; }
      return miss;
    },tweaks);
    /* Loud, and at the top level. A tweak naming a control that does not
       exist used to log quietly into the page console, where it was easy to
       filter out: a whole density finding was drawn from a run whose
       "ornScale" (the real id is S0) had been silently dropped. */
    if(missing.length){
      console.log('*** NO SUCH CONTROL: '+missing.join(', ')+' — IGNORED ***');
    }
    await p.waitForTimeout(2000);
  }
  const err=await p.evaluate(()=>{const e=document.getElementById('err');return e.style.display==='block'?e.textContent.slice(0,900):null;});
  const stat=await p.evaluate(()=>document.getElementById('stat').textContent);
  const cps=await p.evaluate(()=>JSON.stringify(window.__pleroma.copyState()));
  console.log('COPIES:',cps);
  await p.evaluate(()=>document.getElementById('panel').classList.add('hidden'));
  await p.waitForTimeout(700);
  await p.screenshot({path:out,timeout:120000});
  console.log(out,'|',stat);
  if(err)console.log('FATAL PANEL:\n'+err);
  if(errs.length)console.log('CONSOLE:\n'+errs.slice(0,5).join('\n'));
  await b.close(); srv.close();
})();
