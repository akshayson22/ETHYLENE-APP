/* Synthetic public-page acceptance. No source links are fetched or files uploaded. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({headless:true,...(process.env.BROWSER_CHANNEL?{channel:process.env.BROWSER_CHANNEL}:{})});
  const url=process.argv[2]||'http://127.0.0.1:18736/';
  try {
    for(const width of [320,768,1440]) {
      const context=await browser.newContext({viewport:{width,height:950},permissions:['clipboard-read','clipboard-write'],reducedMotion:'reduce'});
      const page=await context.newPage(),errors=[];let posts=0;
      page.on('pageerror',error=>errors.push(error.message));page.on('request',request=>{if(request.method()==='POST')posts++;});
      await page.goto(url,{waitUntil:'networkidle'});
      const ready=()=>page.waitForFunction(()=>/^(Updated|Incomplete)/.test(document.querySelector('#simulationStatus').textContent));
      await ready();assert.equal(await page.locator('#commoditySelect').inputValue(),'avocado');assert.equal(await page.locator('[name=StorageTemperature]').inputValue(),'5');
      assert.equal(await page.locator('#profileMode,#profileDensity').count(),0);
      assert.equal(await page.locator('#commoditySelect option').count(),28);
      const models=await page.locator('#modelRegistry').evaluate(node=>JSON.parse(node.textContent).models);
      const ids=await page.locator('#commoditySelect option').evaluateAll(nodes=>nodes.map(node=>node.value));
      const methods=page.locator('#modelMethods');
      assert.equal(await page.locator('footer a[href*="112734"]').count(),0);
      assert.equal(await methods.evaluate(node=>node.open),false);
      await methods.locator('summary').click();
      const catalog=await page.locator('#commodityConfig').evaluate(node=>JSON.parse(node.textContent));
      for (const item of catalog.commodities) {
        await page.locator('#commoditySelect').selectOption(item.id);
        const model=models[item.id];
        const sources=await page.locator('#sourceReferences a').evaluateAll(nodes=>nodes.map(node=>node.href));
        assert.ok(sources.includes(model.source?.url||model.source||item.source_url||catalog.source_base+item.source),item.id);
        assert.ok((await methods.innerText()).includes(item.name));
        assert.doesNotMatch(await methods.innerText(),/undefined|NaN|\[object Object\]/);
        assert.equal(await methods.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true,item.id);
        if(item.id!=='avocado')assert.ok(!sources.some(url=>url.includes('112734')));
        if(item.id!=='avocado')assert.equal(await page.locator('#productionRates a').count(),0);
      }
      await page.evaluate(()=>{
        const select=document.querySelector('#commoditySelect');
        select.value='avocado';
        select.dispatchEvent(new Event('input',{bubbles:true}));
      });
      assert.match(await methods.innerText(),/Sonawane/);
      await page.evaluate(()=>{
        document.querySelector('#commoditySelect').value='banana';
        window.dispatchEvent(new Event('pageshow'));
      });
      await page.waitForFunction(()=>document.querySelector('#methodTitle').textContent.includes('Banana'));
      assert.match(await methods.innerText(),/Michaelis/);
      assert.ok(await page.locator('#avocadoResults').isHidden());
      await methods.locator('summary').click();
      for(const id of ids.filter(id=>models[id].family==='reference')) {
        await page.locator('#commoditySelect').selectOption(id);await ready();
        assert.ok(await page.locator('#referenceResults').isVisible());assert.ok(!await page.locator('#avocadoResults').isVisible());
        assert.ok(await page.locator('[name=Vl]').isDisabled());
        assert.match(await page.locator('#sourceReferences a').first().getAttribute('href'),/^https:\/\//);
        assert.equal(await page.locator('#referenceResults .metric-card').count(),2);
        if(id==='guava') {
          assert.ok(await page.locator('#researchEvidenceResults').isVisible());
          assert.equal(await page.locator('#researchEvidenceResults tbody tr').count(),3);
          assert.match(await page.locator('#researchEvidenceResults').innerText(),/84 h/);
          assert.match(await page.locator('#researchEvidenceResults').innerText(),/156 h/);
        } else assert.ok(await page.locator('#researchEvidenceResults').isHidden(),`Unexpected evidence card for ${id}`);
        assert.ok(!await page.locator('#exportCsv').isDisabled());
        assert.ok(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),`Overflow ${id}/${width}`);
      }
      await page.locator('#commoditySelect').selectOption('mango');await page.getByRole('heading',{name:'Green-mature mango respiration',exact:true}).waitFor();
      assert.ok(await page.locator('#researchEvidenceResults').isVisible());
      assert.match(await page.locator('#researchEvidenceResults').innerText(),/Green-mature mango respiration/);
      assert.match(await page.locator('#researchEvidenceResults').innerText(),/14\.5/);
      assert.match(await page.locator('#researchEvidenceResults').innerText(),/16\.5/);
      assert.match(await page.locator('#researchEvidenceResults a').getAttribute('href'),/10\.1016\/j\.biosystemseng\.2007\.10\.005/);
      await page.locator('[name=StorageTemperature]').fill('30');await ready();
      assert.match(await page.locator('#researchEvidenceResults').innerText(),/59\.7/);
      assert.match(await page.locator('#researchEvidenceResults').innerText(),/55/);
      await page.locator('[name=StorageTemperature]').fill('5');await ready();
      await page.locator('#commoditySelect').selectOption('plum');await ready();
      assert.ok(await page.locator('#researchEvidenceResults').isVisible());
      assert.match(await page.locator('#researchEvidenceResults').innerText(),/log-linearly/);
      assert.match(await page.locator('#researchEvidenceResults').innerText(),/unresolved/i);
      assert.match(await page.locator('#researchEvidenceResults').innerText(),/complete three-gas model/);
      await page.locator('#commoditySelect').selectOption('cucumber');await ready();
      assert.match(await page.locator('#referenceResults').innerText(),/Not available at this temperature/);
      const downloadPromise=page.waitForEvent('download');await page.locator('#exportCsv').click();const download=await downloadPromise;
      assert.equal(download.suggestedFilename(),'cucumber-reference-air-rates.csv');
      let csv='';for await(const chunk of await download.createReadStream())csv+=chunk.toString();
      assert.match(csv,/reference air rates/);assert.match(csv,/blanks: unavailable/);assert.match(csv,/produce-facts-sheets\/cucumber/);
      const row=csv.split('\n').find(line=>line.startsWith('0,'));assert.equal(row,'0,5,,,,');
      await page.locator('#reference-temperature-respiration').selectOption('20');
      assert.match(await page.locator('#referenceResults .metric-card').first().innerText(),/7.*24/);
      await page.locator('[name=StorageTemperature]').fill('20');await ready();
      assert.ok(await page.locator('#referenceResults svg').count()===2);
      await page.locator('#commoditySelect').selectOption('carrot');await ready();
      assert.match(await page.locator('#referenceResults .metric-card').nth(1).innerText(),/Not available/);
      await page.locator('#commoditySelect').selectOption('avocado');await ready();
      assert.ok(await page.locator('#avocadoResults').isVisible());assert.ok(!await page.locator('[name=Vl]').isDisabled());
      assert.equal(await page.locator('#metricsRegion .metric-card').count(),3);
      assert.equal(posts,0);assert.deepEqual(errors,[]);
      assert.equal(await page.locator('#commodityIcon').evaluate(node=>getComputedStyle(node).animationName),'none');
      if(width===320)await page.screenshot({path:'../outputs/ethylene-commodities-mobile.png',fullPage:true});
      console.log(`PASS ${width}: 28 scopes with reference-only isolation, 5C default, gaps, original citations, safe CSV, responsive and reduced motion; 0 POSTs`);
      await context.close();
    }
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
