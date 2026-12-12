/* Synthetic freeform gestures only; no external data, storage or service writes. */
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({headless:true,...(process.env.BROWSER_CHANNEL?{channel:process.env.BROWSER_CHANNEL}:{})});
  const url=process.argv[2]||'http://127.0.0.1:18732/';
  try {
    for(const width of [390,1440]) {
      const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();let posts=0;const errors=[];
      page.on('request',r=>{if(r.method()==='POST')posts++;});page.on('pageerror',e=>errors.push(e.message));
      const ready=()=>page.waitForFunction(()=>document.querySelector('#simulationStatus').textContent.startsWith('Updated'));
      const profile=async()=>JSON.parse(await page.locator('#temperatureProfileValue').inputValue());
      async function coordinate(day,temperature) {return page.locator('.temperature-svg').evaluate((svg,{day,temperature})=>{const p=new DOMPoint(50+day/5*(svg.viewBox.baseVal.width-70),210-temperature*6).matrixTransform(svg.getScreenCTM());return{x:p.x,y:p.y};},{day,temperature});}
      await page.goto(url,{waitUntil:'networkidle'});await ready();
      if(await page.locator('#profileMode,#profileDensity').count())throw Error('Removed profile controls returned');
      const initial=await profile();if(initial.some(p=>p.temperature!==5))throw Error('Default profile is not 5 degrees');
      if(!await page.locator('#undoTemperatureEdit').isDisabled()||!await page.locator('#redoTemperatureEdit').isDisabled())throw Error('Initial history is not empty');
      await page.locator('#addTemperatureChange').click();if((await profile()).length!==7)throw Error('Add change failed');
      await page.locator('#undoTemperatureEdit').click();if(JSON.stringify(await profile())!==JSON.stringify(initial))throw Error('Add undo did not recover exact profile');
      await page.locator('#redoTemperatureEdit').click();if((await profile()).length!==7)throw Error('Add redo failed');
      await page.locator('#temperaturePointHours').fill('24');await page.locator('#temperaturePointHours').press('Enter');
      if((await profile()).length!==7||await page.locator('#temperaturePointHours').getAttribute('aria-invalid')!=='true')throw Error('Duplicate time silently changed profile');
      await page.locator('#temperaturePointHours').fill('61.25');await page.locator('#temperaturePointHours').press('Enter');await ready();
      if(!(await profile()).some(p=>Math.abs(p.day-61.25/24)<1e-10))throw Error('Arbitrary typed time failed');
      await page.locator('#temperaturePointNumber').fill('17.55');
      if(await page.locator('#undoTemperatureEdit').isDisabled())throw Error('Pending typed edit cannot be undone');
      await page.locator('#temperaturePointNumber').blur();await ready();
      await page.locator('#undoTemperatureEdit').click();await ready();
      if((await profile()).find(p=>Math.abs(p.day-61.25/24)<1e-10).temperature!==5)throw Error('Grouped typed undo failed');
      await page.locator('#redoTemperatureEdit').click();await ready();
      if((await profile()).find(p=>Math.abs(p.day-61.25/24)<1e-10).temperature!==17.55)throw Error('Redo failed');
      await page.locator('.temperature-svg').scrollIntoViewIfNeeded();
      const start=await coordinate(1.345,22);await page.mouse.click(start.x,start.y);await ready();
      if(!(await profile()).some(p=>Math.abs(p.day-1.345)<1e-6&&Math.abs(p.temperature-22)<1e-6))throw Error('Click-anywhere insertion failed');
      const selected=await page.locator('#temperaturePoint').inputValue();await page.locator(`[data-point-index="${selected}"]`).scrollIntoViewIfNeeded();
      const a=await coordinate(1.345,22),b=await coordinate(3.456,19.8);
      await page.mouse.move(a.x,a.y);await page.mouse.down();await page.mouse.move(b.x,b.y,{steps:10});await page.mouse.up();await ready();
      if(!(await profile()).some(p=>Math.abs(p.day-3.456)<1e-6&&p.temperature===19.8))throw Error('Two-axis drag across neighbours failed: '+JSON.stringify(await profile())+' '+await page.locator('#profileEditMessage').innerText());
      await page.locator('#undoTemperatureEdit').click();await ready();
      if(!(await profile()).some(p=>Math.abs(p.day-1.345)<1e-6&&Math.abs(p.temperature-22)<1e-6))throw Error('Drag undo was not one gesture');
      await page.locator('#redoTemperatureEdit').click();await ready();
      const count=(await profile()).length;await page.locator('#deleteTemperatureChange').click();await ready();
      if((await profile()).length!==count-1)throw Error('Delete change failed');
      await page.locator('#undoTemperatureEdit').click();await ready();
      if((await profile()).length!==count)throw Error('Delete undo failed');
      await page.locator('#temperaturePoint').selectOption('0');
      if(!await page.locator('#deleteTemperatureChange').isDisabled()||!await page.locator('#temperaturePointHours').evaluate(e=>e.readOnly))throw Error('Endpoint protection failed');
      await page.locator('#temperaturePointNumber').fill('9');await page.locator('#temperaturePointNumber').blur();await ready();
      if((await profile())[0].temperature!==9)throw Error('Endpoint temperature is restricted');
      if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw Error('Responsive overflow');
      if(posts||errors.length)throw Error(`Unexpected POSTs/errors: ${posts}, ${errors}`);
      await page.locator('#loadExample').click();await ready();
      if(JSON.stringify(await profile())!==JSON.stringify(initial)||!await page.locator('#undoTemperatureEdit').isDisabled()||!await page.locator('#redoTemperatureEdit').isDisabled())throw Error('Example did not clear incompatible edit history');
      console.log(`PASS freeform ${width}: arbitrary times, click insertion, cross-neighbour XY drag, grouped undo/redo, delete recovery and endpoints; 0 POSTs`);
      await context.close();
    }
    const context=await browser.newContext({viewport:{width:390,height:900},isMobile:true,hasTouch:true}),page=await context.newPage();
    await page.goto(url,{waitUntil:'networkidle'});await page.waitForFunction(()=>document.querySelector('#simulationStatus').textContent.startsWith('Updated'));
    await page.locator('.temperature-svg').scrollIntoViewIfNeeded();
    const point=await page.locator('.temperature-svg').evaluate(svg=>{const p=new DOMPoint(50+1.35/5*(svg.viewBox.baseVal.width-70),210-18*6).matrixTransform(svg.getScreenCTM());return{x:p.x,y:p.y};});
    const before=await page.locator('#temperatureProfileValue').inputValue(),cdp=await context.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:point.x+10,y:point.y-10}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
    if(await page.locator('#temperatureProfileValue').inputValue()!==before)throw Error('Cancelled touch left a partial edit');
    console.log('PASS touch editing cancellation restores the accepted profile');await context.close();
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
