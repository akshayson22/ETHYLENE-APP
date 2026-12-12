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
      const ready=()=>page.waitForFunction(()=>document.querySelector('#simulationStatus').textContent.startsWith('Updated'));
      await ready();assert.equal(await page.locator('#commoditySelect').inputValue(),'avocado');assert.equal(await page.locator('[name=StorageTemperature]').inputValue(),'5');
      assert.equal(await page.locator('#profileMode,#profileDensity').count(),0);
      assert.equal(await page.locator('#commoditySelect option').count(),20);
      const ids=await page.locator('#commoditySelect option').evaluateAll(nodes=>nodes.map(node=>node.value));
      for(const id of ids.filter(id=>id!=='avocado')) {
        await page.locator('#commoditySelect').selectOption(id);await ready();
        assert.ok(await page.locator('#referenceResults').isVisible());assert.ok(!await page.locator('#avocadoResults').isVisible());
        assert.ok(await page.locator('[name=Vl]').isDisabled());
        assert.match(await page.locator('#sourceReferences a').first().getAttribute('href'),/^https:\/\/postharvest\.ucdavis\.edu\/produce-facts-sheets\//);
        assert.equal(await page.locator('#referenceResults .metric-card').count(),2);
        assert.ok(!await page.locator('#exportCsv').isDisabled());
        assert.ok(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),`Overflow ${id}/${width}`);
      }
      await page.locator('#commoditySelect').selectOption('banana');await ready();
      assert.match(await page.locator('#referenceResults').innerText(),/Not available at this temperature/);
      const downloadPromise=page.waitForEvent('download');await page.locator('#exportCsv').click();const download=await downloadPromise;
      assert.equal(download.suggestedFilename(),'banana-reference-air-rates.csv');
      let csv='';for await(const chunk of await download.createReadStream())csv+=chunk.toString();
      assert.match(csv,/reference air rates/);assert.match(csv,/blanks: unavailable/);assert.match(csv,/produce-facts-sheets\/banana/);
      const row=csv.split('\n').find(line=>line.startsWith('0,'));assert.equal(row,'0,5,,,,');
      await page.locator('#reference-temperature-respiration').selectOption('13');
      assert.match(await page.locator('#referenceResults .metric-card').first().innerText(),/10.*30/);
      await page.locator('[name=StorageTemperature]').fill('15');await ready();
      assert.ok(await page.locator('#referenceResults svg').count()===2);
      await page.locator('#commoditySelect').selectOption('carrot');await ready();
      assert.match(await page.locator('#referenceResults .metric-card').nth(1).innerText(),/Not available/);
      await page.locator('#commoditySelect').selectOption('avocado');await ready();
      assert.ok(await page.locator('#avocadoResults').isVisible());assert.ok(!await page.locator('[name=Vl]').isDisabled());
      assert.equal(await page.locator('#metricsRegion .metric-card').count(),3);
      assert.equal(posts,0);assert.deepEqual(errors,[]);
      assert.equal(await page.locator('#commodityIcon').evaluate(node=>getComputedStyle(node).animationName),'none');
      if(width===320)await page.screenshot({path:'../outputs/ethylene-commodities-mobile.png',fullPage:true});
      console.log(`PASS ${width}: 20 commodities, 5C default, missing-data gaps, original citations, safe CSV, mode isolation, responsive and reduced motion; 0 POSTs`);
      await context.close();
    }
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
