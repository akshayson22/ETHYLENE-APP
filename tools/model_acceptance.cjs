/* Synthetic scientific UI contracts. No research files or user data are uploaded. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');

(async()=>{
  const browser=await chromium.launch({headless:true,...(process.env.BROWSER_CHANNEL?{channel:process.env.BROWSER_CHANNEL}:{})});
  try {
    if(process.argv.includes('--fixture')) {
      const page=await browser.newPage({viewport:{width:1440,height:950}});
      const registry={package_balance_basis:{notice:'Exploratory rates are used at modeled temperature; source volume reference states are not harmonized.'},models:{avocado:{family:'legacy'},apple:{id:'apple',family:'range',temperature:[0,20],status:'Reference-range model',scope:'Synthetic apple scope',source:'https://example.org/source',package:'exploratory'},
        banana:{id:'banana',family:'mmu_arrhenius',temperature:[12,25],status:'Verified coefficients',scope:'Synthetic banana scope',source:'https://example.org/banana',package:'exploratory'},
        pear:{id:'pear',family:'pear_static',temperature:[0,18],scope:'Synthetic Conference pear',source:'https://example.org/pear',package:'none'}}};
      await page.setContent(`<form id="testForm"></form><section id="modelControls"><div id="modelInfo"></div><div id="modelFields"></div></section><div id="modelResults"></div><script type="application/json" id="modelRegistry">${JSON.stringify(registry)}</script>`);
      await page.addScriptTag({path:path.resolve(__dirname,'../static/js/model-ui.js')});
      await page.evaluate(()=>{window.__changes=0;window.__ui=window.createModelUI(document.querySelector('#testForm'),()=>window.__changes++);window.__ui.setCommodity('apple');});
      assert.equal(await page.locator('#modelRQ').inputValue(),'1');
      assert.equal((await page.evaluate(()=>window.__ui.collect())).RQProvenance,'assumed');
      assert.equal(await page.locator('[name="modelRQProvenance"]').inputValue(),'assumed');
      assert.match(await page.locator('#modelInfo').innerText(),/Bounded reference-range model/);
      await page.locator('#modelRQ').fill('0.8');
      const values=await page.evaluate(()=>window.__ui.collect());assert.equal(values.RQ,0.8);assert.equal(values.RQProvenance,'user-defined');assert.ok(Math.abs(values.OxygenFraction-.209)<1e-12);
      assert.equal(await page.locator('[name="modelRQProvenance"]').inputValue(),'user-defined');
      await page.locator('#modelRQ').fill('1');
      assert.equal((await page.evaluate(()=>window.__ui.collect())).RQProvenance,'user-defined','An explicit 1.0 remains user-defined');
      await page.locator('#modelScenarioMode').selectOption('exploratory');
      assert.match(await page.locator('#modelFields').innerText(),/volume reference states are not harmonized/i);
      assert.equal(await page.evaluate(()=>document.querySelector('#testForm').checkValidity()),false);
      await page.locator('#modelHeadspace').fill('1');await page.locator('#modelEngineeringAcknowledged').check();
      assert.equal(await page.evaluate(()=>document.querySelector('#testForm').checkValidity()),true);
      await page.locator('#modelOxygenPercent').fill('100');
      assert.equal(await page.evaluate(()=>document.querySelector('#testForm').checkValidity()),false);
      await page.locator('#modelOxygenPercent').fill('20.9');
      const beforeRestore=await page.evaluate(()=>window.__changes);
      await page.evaluate(()=>window.__ui.restore({Commodity:'apple',ScenarioMode:'exploratory',RQ:1.2,OxygenFraction:.205,CO2Fraction:.0005,FreeHeadspaceL:2,EngineeringAcknowledged:true}));
      assert.equal(await page.evaluate(()=>window.__changes),beforeRestore);
      assert.equal((await page.evaluate(()=>window.__ui.collect())).RQ,1.2);
      assert.equal((await page.evaluate(()=>window.__ui.collect())).FreeHeadspaceL,2);
      await page.evaluate(()=>window.__ui.setCommodity('banana'));assert.equal(await page.locator('#modelRQ').count(),0);
      assert.equal('RQ' in await page.evaluate(()=>window.__ui.collect()),false);
      await page.evaluate(()=>window.__ui.setCommodity('pear'));assert.equal(await page.evaluate(()=>document.querySelector('#testForm').checkValidity()),false);
      await page.locator('#modelStage').selectOption('DCA8M');await page.locator('#modelDensity').fill('970');
      assert.equal(await page.evaluate(()=>document.querySelector('#testForm').checkValidity()),true);
      assert.equal((await page.evaluate(()=>window.__ui.collect())).Density,970);
      const fixture={kind:'rates',model:{id:'immutable-apple',version:'test-v1',family:'range',scope:'=HYPERLINK("bad")',source:'https://example.org/immutable-source',status:'Synthetic mathematical fixture'},
        params:{Commodity:'immutable-apple',Test_days:5,RQ:1},rows:[[0,10,8,2],[5,null,null,null]],rate_rows:[{day:0,temperature:5,o2:10,co2:8,ethylene:2,rq:.8,rq_status:'calculated',status:'supported',bounds:{o2:[9,11],co2:[7,9],ethylene:[1,3]}},{day:5,temperature:30,o2:null,co2:null,ethylene:null,rq:null,rq_status:'unavailable',status:'unsupported',reason:'Outside source temperature'}],warnings:['Synthetic fixture only'],stopped_at:null};
      const exported=await page.evaluate(result=>{window.__ui.render(result);window.__ui.setCommodity('banana');return {csv:window.__ui.csv(result),copy:window.__ui.copy(result)};},fixture);
      assert.match(exported.csv,/immutable-apple/);assert.match(exported.csv,/immutable-source/);assert.match(exported.csv,/'=HYPERLINK/);
      assert.doesNotMatch(exported.copy,/Synthetic banana/);assert.match(exported.copy,/immutable-apple/);
      fixture.kind='package';fixture.model.engineering='Explicit unharmonized gas-volume basis notice.';
      const disclosed=await page.evaluate(result=>{window.__ui.render(result);return {text:document.querySelector('#modelResults').innerText,csv:window.__ui.csv(result),copy:window.__ui.copy(result)};},fixture);
      assert.match(disclosed.text,/Explicit unharmonized gas-volume basis notice/);
      assert.match(disclosed.csv,/Explicit unharmonized gas-volume basis notice/);
      assert.match(disclosed.copy,/Explicit unharmonized gas-volume basis notice/);
      assert.match(await page.locator('#modelResults').innerText(),/Unavailable/);
      assert.equal(await page.locator('#modelResults svg').count(),2);
      await page.locator('#modelResults .plot-card').first().getByRole('button',{name:'O₂',exact:true}).click();
      await page.locator('#modelResults .plot-card').first().getByRole('button',{name:'CO₂',exact:true}).click();
      assert.match(await page.locator('#modelResults .plot-card').first().innerText(),/Keep at least one/);
      await page.evaluate(()=>window.__ui.reset());assert.ok(!await page.locator('#modelControls').isVisible());
      await page.evaluate(()=>window.__ui.setCommodity('apple'));assert.equal(await page.locator('#modelRQ').inputValue(),'1');
      console.log('PASS model UI fixture: conditional controls, form validation, RQ provenance including explicit 1.0, pear density/stage, immutable exports, CSV injection, gaps and reset');
      return;
    }
    const url=process.argv[2]||'http://127.0.0.1:18738/';
    for(const width of [320,768,1440]) {
      const context=await browser.newContext({viewport:{width,height:950},reducedMotion:'reduce'}),page=await context.newPage();
      const errors=[];let posts=0;page.on('pageerror',error=>errors.push(error.message));page.on('request',request=>{if(request.method()==='POST')posts++;});
      await page.goto(url,{waitUntil:'networkidle'});await page.waitForFunction(()=>document.querySelector('#simulationStatus').textContent.startsWith('Updated'));
      const models=await page.locator('#modelRegistry').evaluate(node=>JSON.parse(node.textContent).models);
      await page.locator('#autoUpdate').uncheck();let enabled=0;
      for(const[id,model]of Object.entries(models)) {
        if(['legacy','reference','range'].includes(model.family))continue;
        await page.locator('#commoditySelect').selectOption(id);
        await page.locator('#modelScenarioMode').selectOption('rates');
        await page.locator('[name="Test_days"]').fill('0.01');
        const temperature=model.family==='pear_static'?18:(model.temperature[0]+model.temperature[1])/2;
        await page.locator('[name="StorageTemperature"]').fill(String(temperature));
        if(model.family==='pear_static'){await page.locator('#modelStage').selectOption('DCA8M');await page.locator('#modelDensity').fill('970');}
        await page.getByRole('button',{name:'Update Plots',exact:true}).click();
        await page.waitForFunction(()=>!document.querySelector('#exportCsv').disabled);
        assert.ok(await page.locator('#modelResults').isVisible(),`${id} model results hidden`);
        assert.equal(await page.locator('#modelResults .metric-card').count(),4);
        assert.equal(await page.locator('#modelResults svg').count(),2);
        assert.ok(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),`Overflow ${id}/${width}`);
        await page.locator('#modelScenarioMode').selectOption('exploratory');
        if(model.package_presets){
          await page.locator('#modelPackagePreset').selectOption(id+'-pp');
          await page.getByRole('button',{name:'Load package case'}).click();
          assert.equal(await page.locator('[name="Test_days"]').inputValue(),'8');
          assert.equal(await page.locator('[name="StorageTemperature"]').inputValue(),'12');
        }else{
          await page.locator('#modelHeadspace').fill('2');
        }
        await page.locator('[name="Test_days"]').fill('0.001');
        await page.locator('#modelEngineeringAcknowledged').check();
        await page.getByRole('button',{name:'Update Plots',exact:true}).click();
        await page.waitForFunction(()=>!document.querySelector('#exportCsv').disabled);
        assert.match(await page.locator('#modelResults').innerText(),/Last supported package state/);
        assert.equal(await page.locator('#modelResults svg').count(),2);
        assert.ok(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),`Package overflow ${id}/${width}`);
        const download=page.waitForEvent('download');
        await page.locator('#exportCsv').click();
        let csv='';
        for await(const chunk of await (await download).createReadStream())csv+=chunk.toString();
        const rows=csv.trim().split(/\r?\n/);
        assert.ok(rows.length>2 && rows[1].startsWith(id+','));
        const gases=rows.slice(1).map(row=>row.match(/,([\d.e+-]+),([\d.e+-]+),([\d.e+-]+),valid,/i));
        for(const gas of [1,2,3]){
          assert.ok(gases.every(point=>point&&Number.isFinite(Number(point[gas]))));
          assert.notEqual(gases[0][gas],gases.at(-1)[gas],id+' gas '+gas);
        }
        enabled++;
      }
      assert.ok(enabled>0,'No scientific rate models exercised');
      assert.equal(posts,0);assert.deepEqual(errors,[]);
      console.log(`PASS ${width}: ${enabled} rate and package scopes, responsive plots, three gas trajectories in CSV; zero POSTs`);
      await context.close();
    }
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
