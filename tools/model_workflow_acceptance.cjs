/* Focused scientific workflows; only the explicit server-fallback check POSTs. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');

(async()=>{
  const browser=await chromium.launch({headless:true,...(process.env.BROWSER_CHANNEL?{channel:process.env.BROWSER_CHANNEL}:{})});
  const url=process.argv[2]||'http://127.0.0.1:18738/';
  try {
    const context=await browser.newContext({viewport:{width:1440,height:950}});
    await context.addInitScript(()=>{
      const Original=window.Worker;
      window.Worker=class extends Original {
        constructor(...args){super(...args);this.addEventListener('message',event=>{window.__latestModelResult=event.data.result;});}
      };
    });
    const page=await context.newPage(),errors=[];let posts=0;
    page.on('pageerror',error=>errors.push(error.message));page.on('request',request=>{if(request.method()==='POST')posts++;});
    await page.goto(url,{waitUntil:'networkidle'});
    const complete=prefix=>page.waitForFunction(value=>document.querySelector('#simulationStatus').textContent.startsWith(value),prefix);
    const submit=async prefix=>{await page.getByRole('button',{name:'Update Plots',exact:true}).click();await complete(prefix);};
    await complete('Updated');await page.locator('#autoUpdate').uncheck();
    await page.locator('#commoditySelect').selectOption('feijoa');
    await page.locator('[name=StorageTemperature]').fill('12');
    await page.locator('[name="Test_days"]').fill('0.001');
    await page.locator('#modelScenarioMode').selectOption('exploratory');
    assert.ok(await page.locator('[name="Perforationdiamicron"]').isVisible());
    assert.ok(await page.locator('[name="NumberofPerfo"]').isVisible());
    assert.ok(!await page.locator('[name="mryan"]').isVisible());
    assert.ok(!await page.locator('[name="Vl"]').isVisible());
    assert.equal(await page.locator('#modelDensity').count(),0,'No avocado density is silently added');
    await page.locator('#modelHeadspace').fill('1');await page.locator('#modelEngineeringAcknowledged').check();
    await page.locator('[name="NumberofPerfo"]').fill('20');
    await submit('Updated');
    const packageResult=await page.evaluate(()=>window.__latestModelResult);
    assert.equal(packageResult.kind,'package');assert.equal(packageResult.model.id,'feijoa');
    assert.equal(await page.locator('#modelResults .metric-card').count(),4);
    assert.match(await page.locator('#modelResults').innerText(),/Last supported package state/);
    assert.ok(packageResult.rows[0][1]>0&&packageResult.rows[0][2]>0);
    const downloadPromise=page.waitForEvent('download');await page.locator('#exportCsv').click();
    const download=await downloadPromise;assert.equal(download.suggestedFilename(),'feijoa-package.csv');
    let csv='';for await(const chunk of await download.createReadStream())csv+=chunk.toString();
    assert.match(csv,/o2_ml_kg_h,co2_ml_kg_h,ethylene_ul_kg_h,rq,rq_provenance/);
    assert.match(csv,/package_o2_percent,package_co2_percent,package_ethylene_ppm/);
    assert.match(csv,/\nfeijoa,feijoa,/);assert.match(csv,/1160921/);
    await page.locator('#modelEngineeringAcknowledged').uncheck();
    assert.equal(await page.locator('#parameterForm').evaluate(form=>form.checkValidity()),false);
    assert.ok(await page.locator('#exportCsv').isDisabled());
    await page.locator('#modelScenarioMode').selectOption('rates');
    await page.locator('#modelOxygenPercent').fill('0.1');
    assert.ok(await page.locator('#exportCsv').isDisabled());
    assert.match(await page.locator('#resultsRegion').getAttribute('class'),/is-stale/);
    await submit('Incomplete');
    const badAir=await page.evaluate(()=>window.__latestModelResult);
    assert.equal(badAir.valid,false);
    assert.ok(badAir.rate_rows.every(row=>row.o2===null&&row.co2===null&&row.ethylene===null),'Unsupported rates remain null, not zero');
    assert.ok(await page.locator('#exportCsv').isDisabled());
    assert.match(await page.locator('#modelResults').innerText(),/[Aa]ir-reference|Alternate-gas|modified-atmosphere/);
    console.log('PASS exploratory feijoa: measured headspace, explicit acknowledgement, controls, package CSV, stale guards and unsupported-air gaps; no automatic density');

    await page.locator('#commoditySelect').selectOption('banana');
    await page.locator('#modelScenarioMode').selectOption('rates');
    await page.locator('[name=StorageTemperature]').fill('5');
    await page.locator('[name="Test_days"]').fill('0.01');
    assert.equal(await page.locator('[name="StorageTemperature"]').inputValue(),'5');
    await submit('Incomplete');
    assert.match(await page.locator('#modelResults').innerText(),/12.*25/);
    assert.ok(await page.locator('#exportCsv').isDisabled());
    await page.locator('[name="StorageTemperature"]').fill('15');await submit('Updated');
    assert.equal((await page.evaluate(()=>window.__latestModelResult)).model.family,'mmu_arrhenius');
    assert.equal(await page.locator('#modelRQ').count(),0);
    await page.locator('[name="Test_days"]').fill('5');await submit('Incomplete');
    const longBanana=await page.evaluate(()=>window.__latestModelResult);
    assert.equal(longBanana.valid,false);assert.ok(longBanana.warnings.some(warning=>/observation window|Elapsed time/.test(warning)));
    assert.ok(await page.locator('#exportCsv').isDisabled());
    assert.equal(posts,0);assert.deepEqual(errors,[]);
    console.log('PASS banana: unchanged 5C profile rejected, supported 15C rate model, study-window rejection; zero POSTs');
    await context.close();

    const fallback=await browser.newContext({viewport:{width:768,height:950}});
    await fallback.addInitScript(()=>{window.Worker=undefined;});
    const fallbackPage=await fallback.newPage(),fallbackErrors=[];let fallbackPosts=0;
    fallbackPage.on('pageerror',error=>fallbackErrors.push(error.message));fallbackPage.on('request',request=>{if(request.method()==='POST')fallbackPosts++;});
    await fallbackPage.goto(url,{waitUntil:'networkidle'});
    await fallbackPage.locator('#commoditySelect').selectOption('conference-pear');
    await fallbackPage.locator('#modelScenarioMode').selectOption('rates');
    for(const[name,value]of Object.entries({Wp:'0.5',StorageTemperature:'18',Test_days:'0.001'}))await fallbackPage.locator(`[name="${name}"]`).fill(value);
    await fallbackPage.locator('#modelStage').selectOption('DCA8M');await fallbackPage.locator('#modelDensity').fill('970');
    assert.equal(await fallbackPage.locator('#parameterForm').evaluate(form=>form.checkValidity()),true);
    await Promise.all([fallbackPage.waitForNavigation({waitUntil:'networkidle'}),fallbackPage.getByRole('button',{name:'Update Plots',exact:true}).click()]);
    assert.equal(await fallbackPage.locator('#commoditySelect').inputValue(),'conference-pear');
    assert.equal(await fallbackPage.locator('#modelStage').inputValue(),'DCA8M');
    assert.equal(await fallbackPage.locator('#modelDensity').inputValue(),'970');
    assert.equal(await fallbackPage.locator('#modelResults .metric-card').count(),4);
    assert.equal(await fallbackPage.locator('#modelResults svg').count(),2);
    assert.ok(!await fallbackPage.locator('#exportCsv').isDisabled());
    assert.equal(fallbackPosts,1);assert.deepEqual(fallbackErrors,[]);
    console.log('PASS Conference pear server fallback: selected stage/density restored, four rate/RQ cards, plots and export; exactly one explicit POST');
    await fallback.close();
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
