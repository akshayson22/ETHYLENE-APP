/* Synthetic acceptance only. Automatic updates must never POST a simulation. */
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({headless:true,...(process.env.BROWSER_CHANNEL?{channel:process.env.BROWSER_CHANNEL}:{})});
  const url=process.argv[2]||'http://127.0.0.1:18732/';
  const errors=[];
  try {
    for(const width of [320,390,768,1440]) {
      const context=await browser.newContext({viewport:{width,height:900},permissions:['clipboard-read','clipboard-write']});
      const page=await context.newPage();let posts=0;
      page.on('pageerror',error=>errors.push(error.message));
      page.on('request',request=>{if(request.method()==='POST')posts++;});
      await page.goto(url,{waitUntil:'networkidle'});
      await page.waitForFunction(()=>document.querySelector('#simulationStatus').textContent.startsWith('Updated'));
      if(await page.locator('#metricsRegion .metric-card').count()!==3)throw Error('Missing numerical cards');
      if(await page.locator('[type="email"], [data-email-modal]').count())throw Error('Email gate returned');
      if((await page.locator('body').innerText()).includes('ATB'))throw Error('Institutional name visible');
      if(await page.locator('[name="StorageTemperature"]').inputValue()!=='8' || await page.locator('[name="Vl"]').inputValue()!=='1' || await page.locator('[name="NumberofPerfo"]').inputValue()!=='20')throw Error('New defaults missing');
      await page.locator('#profileMode').selectOption('supply');
      await page.waitForFunction(()=>document.querySelector('#simulationStatus').textContent.startsWith('Updated'));
      if(await page.locator('#temperatureChart [role="slider"]').count()!==6)throw Error('Daily profile points missing');
      await page.locator('#temperatureChart [role="slider"]').nth(2).focus();await page.keyboard.press('ArrowUp');
      await page.waitForFunction(()=>document.querySelector('#simulationStatus').textContent.startsWith('Updated'));
      if(JSON.parse(await page.locator('#temperatureProfileValue').inputValue())[2].temperature!==8.5)throw Error('Keyboard temperature edit failed');
      const handle=page.locator('#temperatureChart [role="slider"]').nth(2);await handle.scrollIntoViewIfNeeded();const box=await handle.boundingBox();
      await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.mouse.move(box.x+box.width/2,box.y-12,{steps:5});await page.mouse.up();
      await page.waitForFunction(()=>document.querySelector('#simulationStatus').textContent.startsWith('Updated'));
      if(JSON.parse(await page.locator('#temperatureProfileValue').inputValue())[2].temperature<=8.5)throw Error('Pointer drag temperature edit failed');
      await page.locator('#profileDensity').selectOption('10');
      await page.waitForFunction(()=>document.querySelector('#simulationStatus').textContent.startsWith('Updated'));
      if(await page.locator('#temperatureChart [role="slider"]').count()!==51)throw Error('Dense profile failed');
      await page.locator('#rate-temperature-respiration').selectOption('20');
      if(!await page.locator('#productionRates').innerText())throw Error('Rate comparisons missing');
      await page.locator('#profileMode').selectOption('constant');
      await page.waitForFunction(()=>document.querySelector('#simulationStatus').textContent.startsWith('Updated'));
      await page.locator('[data-step="Wp"][data-direction="1"]').click();
      await page.waitForFunction(()=>document.querySelector('#simulationStatus').textContent.startsWith('Updated'));
      if(await page.locator('[name="Wp"]').inputValue()!=='0.55')throw Error('Stepper failed');
      await page.locator('[name="StorageTemperature"]').fill('11');
      await page.locator('[name="StorageTemperature"]').fill('12');
      await page.waitForFunction(()=>document.querySelector('#simulationStatus').textContent.startsWith('Updated'));
      await page.locator('#autoUpdate').uncheck();
      await page.locator('[name="StorageTemperature"]').fill('15');
      if(!await page.locator('#exportCsv').isDisabled())throw Error('Stale export enabled');
      await page.getByRole('button',{name:'Update Plots',exact:true}).click();
      await page.waitForFunction(()=>document.querySelector('#simulationStatus').textContent.startsWith('Updated'));
      await page.getByRole('button',{name:'Oxygen',exact:true}).click();
      if(await page.getByRole('button',{name:'Oxygen',exact:true}).getAttribute('aria-pressed')!=='false')throw Error('Line toggle failed');
      await page.getByRole('button',{name:'Carbon dioxide',exact:true}).click();
      if(!(await page.locator('#simulationStatus').innerText()).includes('Keep at least one'))throw Error('Last-line guard failed');
      const download=page.waitForEvent('download');await page.locator('#exportCsv').click();
      const stream=await (await download).createReadStream();let csv='';for await(const chunk of stream)csv+=chunk;
      if(!csv.startsWith('time_days,oxygen_percent,co2_percent,ethylene_ppm') || csv.trim().split('\n').length>1201)throw Error('CSV budget/headers failed');
      await page.locator('#copySummary').click();
      if(!(await page.evaluate(()=>navigator.clipboard.readText())).includes('end of window'))throw Error('Copy summary failed');
      if(width===1440) {
        await page.locator('#autoUpdate').check();
        await page.locator('[name="Test_days"]').fill('15');
        await page.waitForFunction(()=>document.querySelector('#simulationStatus').textContent.startsWith('Calculating'));
        await page.locator('[name="StorageTemperature"]').fill('18');
        await page.waitForFunction(()=>document.querySelector('#simulationStatus').textContent.startsWith('Updated'));
        await page.locator('#copySummary').click();
        if(!(await page.evaluate(()=>navigator.clipboard.readText())).includes('Temperature: 18 °C'))throw Error('Superseded in-flight calculation replaced latest inputs');
      }
      if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw Error(`Overflow at ${width}`);
      if(posts!==0)throw Error('Local calculation POSTed to the server');
      await page.getByRole('button',{name:'Reset',exact:true}).click();
      if(await page.locator('#chartOxygen svg').count() || !await page.locator('#exportCsv').isDisabled())throw Error('Reset failed');
      await page.locator('#autoUpdate').check();await page.locator('#loadExample').click();
      await page.waitForFunction(()=>document.querySelector('#simulationStatus').textContent.startsWith('Updated'));
      console.log(`PASS ${width}: automatic updates, steppers, last-input result, stale guard, line toggles, CSV, clipboard, reset; ${posts} server POSTs`);
      await context.close();
    }
    const context=await browser.newContext();
    await context.addInitScript(()=>{window.Worker=undefined;});
    const page=await context.newPage();await page.goto(url);
    for(const [name,value]of Object.entries({Wp:'1',StorageTemperature:'5',Perforationdiamicron:'100',NumberofPerfo:'2',mryan:'1',Vl:'2',Test_days:'0.001'}))await page.locator(`[name="${name}"]`).fill(value);
    await Promise.all([page.waitForNavigation({waitUntil:'networkidle'}),page.getByRole('button',{name:'Update Plots',exact:true}).click()]);
    if(await page.getByAltText('Ethylene plot',{exact:true}).count()!==1)throw Error('Server fallback failed');
    console.log('PASS worker-unavailable server fallback');await context.close();
    if(errors.length)throw Error(errors.join('\n'));
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
