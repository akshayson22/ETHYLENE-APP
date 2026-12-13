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
      assert.equal(await page.locator('#commoditySelect option').count(),4);
      const models=await page.locator('#modelRegistry').evaluate(node=>JSON.parse(node.textContent).models);
      const ids=await page.locator('#commoditySelect option').evaluateAll(nodes=>nodes.map(node=>node.value));
      const methods=page.locator('#modelMethods');
      assert.equal(await page.locator('footer a[href*="112734"]').count(),0);
      assert.equal(await methods.evaluate(node=>node.open),false);
      await methods.locator('summary').click();
      const catalog=await page.locator('#commodityConfig').evaluate(node=>JSON.parse(node.textContent));
      for (const item of catalog.commodities.filter(item=>ids.includes(item.id))) {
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
      assert.deepEqual(ids.sort(),['avocado','banana','conference-pear','feijoa']);
      assert.equal(catalog.commodities.length,28);
      await page.locator('#packageBasis').selectOption('shared');
      await page.locator('[name=Test_days]').fill('0.001');
      await page.locator('[name=StorageTemperature]').fill('15');
      for(const id of ids){
        await page.locator('#commoditySelect').selectOption(id);
        if(id==='conference-pear'){
          await page.locator('#modelStage').selectOption('DCA8M');
          await page.locator('#modelDensity').fill('970');
        }
        await page.locator('#modelHeadspace').fill('1');
        await page.locator('#modelEngineeringAcknowledged').check();
        await ready();
        assert.equal(await page.locator('#exportCsv').isDisabled(),false,id);
        assert.equal(await page.locator('#modelResults svg').count(),2);
      }
      await page.locator('#modelFilmMaterial').selectOption('HDPE');
      assert.equal(await page.locator('#parameterForm').evaluate(form=>form.checkValidity()),false);
      for(const [key,value] of Object.entries({FilmArea:.08,ThicknessMM:.03,OxygenP:50,CarbonP:200,EthyleneP:80}))
        await page.locator('#model'+key).fill(String(value));
      await ready();
      assert.equal(await page.locator('#exportCsv').isDisabled(),false);
      await page.locator('#packageBasis').selectOption('study');
      await page.locator('#commoditySelect').selectOption('avocado');await ready();
      assert.ok(await page.locator('#avocadoResults').isVisible());assert.ok(!await page.locator('[name=Vl]').isDisabled());
      assert.equal(await page.locator('#metricsRegion .metric-card').count(),3);
      assert.equal(posts,0);assert.deepEqual(errors,[]);
      assert.equal(await page.locator('#commodityIcon').evaluate(node=>getComputedStyle(node).animationName),'none');
      if(width===320)await page.screenshot({path:'../outputs/ethylene-commodities-mobile.png',fullPage:true});
      console.log(`PASS ${width}: four complete scopes, shared packages, original citations, responsive and reduced motion; 0 POSTs`);
      await context.close();
    }
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
