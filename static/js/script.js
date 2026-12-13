"use strict";
document.addEventListener("DOMContentLoaded", () => {
  const form=document.querySelector("#parameterForm");
  const spec=JSON.parse(document.querySelector("#simulatorConfig").textContent);
  const status=document.querySelector("#simulationStatus"), region=document.querySelector("#resultsRegion");
  const auto=document.querySelector("#autoUpdate"), csvButton=document.querySelector("#exportCsv"), copyButton=document.querySelector("#copySummary");
  document.querySelector('#showSliders').addEventListener('change',event=>form.classList.toggle('show-sliders',event.target.checked));
  let worker=null,timer=null,generation=0,result=null,visible={oxygen:true,co2:true},resizeTimer,localUnavailable=false;
  const fmt=(n,d=2)=>Number.isFinite(n)?n.toLocaleString(undefined,{minimumFractionDigits:d,maximumFractionDigits:d}):"—";
  const el=(tag,text,className)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;};
  const setStatus=(text)=>{status.textContent=text;};
  function invalidate(message="Inputs changed. Updating…") {
    generation++;clearTimeout(timer);if(worker && region.getAttribute("aria-busy")==="true"){worker.terminate();worker=null;}
    region.setAttribute("aria-busy","false");region.classList.add("is-stale");result=null;
    csvButton.disabled=copyButton.disabled=true;setStatus(message);
  }
  const temperatureEditor=window.createTemperatureEditor(form,queue);
  const modelUI=window.createModelUI(form,queue,temperatureEditor,()=>{spec.forEach(syncSlider);engineeringControls();queue();});
  const commodityUI=window.createCommodityUI(form,()=>{modelUI.setCommodity(commodityUI.selected().id);queue();});
  modelUI.setCommodity(commodityUI.selected().id);
  function params() {const values=Object.fromEntries(spec.map(p=>[p.name,Number(form.elements[p.name].value)]));values.Commodity=commodityUI.selected().id;Object.assign(values,modelUI.collect());const profile=temperatureEditor.values();if(profile){values.TemperatureProfile=profile;values.TemperatureInterpolation='smooth';}return values;}
  function engineeringControls(){if(!modelUI.isModel())return;const show=modelUI.collect().ScenarioMode==='exploratory';for(const name of ['Perforationdiamicron','NumberofPerfo']){const field=form.elements[name].closest('.parameter-field');field.hidden=!show;field.querySelectorAll('input,button').forEach(node=>{node.disabled=!show;});}}
  function syncSlider(field) {
    const input=form.elements[field.name],slider=form.querySelector(`[data-slider="${field.name}"]`),value=Number(input.value);
    if(input.value!=="" && Number.isFinite(value)) {
      slider.min=Math.min(field.slider_min,value);slider.max=Math.max(field.slider_max,value);slider.value=value;
    }
  }
  function queue() {
    engineeringControls();
    invalidate(auto.checked?"Inputs changed. Updating…":"Inputs changed. Select Update Plots.");
    if(auto.checked) timer=setTimeout(run,350);
  }
  function run() {
    commodityUI.reconcile();
    clearTimeout(timer);
    if(!form.checkValidity()) {setStatus("Complete the inputs within their supported ranges.");return;}
    if(commodityUI.isReference()) {
      try {result=commodityUI.calculate(params());region.classList.remove('is-stale');render();csvButton.disabled=copyButton.disabled=false;setStatus('Updated · published air-rate explorer · missing evidence stays unavailable · on your device');}
      catch(error){setStatus(error.message);}
      return;
    }
    if(!window.Worker || localUnavailable) {setStatus("Using the server fallback…");form.requestSubmit(form.querySelector('[name="update"]'));return;}
    if(worker && region.getAttribute("aria-busy")==="true"){worker.terminate();worker=null;}
    const id=++generation;
    region.setAttribute("aria-busy","true");setStatus("Calculating the one-second model on your device…");
    function unavailable() {
      worker?.terminate();worker=null;localUnavailable=true;auto.checked=false;auto.disabled=true;
      region.setAttribute("aria-busy","false");setStatus("Local calculation is unavailable. Select Update Plots for the server fallback.");
    }
    try {if(!worker)worker=new Worker(form.dataset.workerUrl);}catch{unavailable();return;}
    worker.onmessage=event=>{
      if(event.data.id!==generation||commodityUI.reconcile())return;
      region.setAttribute("aria-busy","false");
      if(event.data.error){setStatus(event.data.error);return;}
      result=event.data.result;region.classList.remove("is-stale");render();
      csvButton.disabled=copyButton.disabled=result.valid===false;
      setStatus(`${result.valid===false?'Incomplete':'Updated'} · ${fmt(result.compute_ms,0)} ms model time · ${result.kind==='rates'?'bounded rate samples':`${result.summary.steps.toLocaleString()} one-second steps`} · on your device`);
    };
    worker.onerror=()=>{if(id===generation)unavailable();};
    worker.postMessage({id,params:params(),spec});
  }
  const colours={oxygen:"#005caa",co2:"#729225",ethylene:"#b15d10"};
  function drawChart(container,keys,title) {
    container.replaceChildren();
    const active=keys.filter(k=>visible[k]!==false);
    const rows=result.rows, width=Math.max(300,container.clientWidth),height=300,left=55,right=18,top=24,bottom=46;
    const svgNS="http://www.w3.org/2000/svg";
    const svg=document.createElementNS(svgNS,"svg");svg.setAttribute("viewBox",`0 0 ${width} ${height}`);svg.setAttribute("role","img");svg.setAttribute("aria-label",title);
    const fields={oxygen:1,co2:2,ethylene:3};
    const values=active.flatMap(k=>rows.map(r=>r[fields[k]]));
    const upper=Math.max(0.01,...values)*1.08, power=10**Math.floor(Math.log10(upper));
    const maxY=Math.ceil(upper/power*2)/2*power,maxX=result.params.Test_days;
    const timeScale=maxX<1/1440?86400:maxX<1/24?1440:maxX<1?24:1;
    const timeUnit=timeScale===86400?"seconds":timeScale===1440?"minutes":timeScale===24?"hours":"days";
    const x=t=>left+Math.min(1,t/maxX)*(width-left-right), y=v=>height-bottom-v/maxY*(height-top-bottom);
    function shape(tag,attributes,text) {const node=document.createElementNS(svgNS,tag);for(const [k,v]of Object.entries(attributes))node.setAttribute(k,v);if(text!==undefined)node.textContent=text;svg.appendChild(node);return node;}
    for(let i=0;i<=4;i++) {
      const value=maxY*i/4,yy=y(value),xx=x(maxX*i/4);
      shape("line",{x1:left,x2:width-right,y1:yy,y2:yy,stroke:"#e1e8ed"});
      shape("text",{x:left-8,y:yy+4,"text-anchor":"end",fill:"#526171","font-size":11},fmt(value,value<0.1?3:2));
      shape("text",{x:xx,y:height-bottom+22,"text-anchor":"middle",fill:"#526171","font-size":11},fmt(maxX*i/4*timeScale,2));
    }
    shape("text",{x:left,y:14,fill:"#526171","font-size":11},keys[0]==="ethylene"?"Ethylene · ppm":"Concentration · %");
    shape("text",{x:(width+left-right)/2,y:height-4,"text-anchor":"middle",fill:"#526171","font-size":11},`Time · ${timeUnit}`);
    for(const key of active)shape("polyline",{points:rows.map(r=>`${x(r[0]).toFixed(2)},${y(r[fields[key]]).toFixed(2)}`).join(" "),fill:"none",stroke:colours[key],"stroke-width":2.2,"stroke-linejoin":"round"});
    container.appendChild(svg);
    const legend=el("div",undefined,"chart-legend");
    for(const key of keys) {
      const gas=result.summary.gases.find(g=>g.key===key),button=el("button",gas.label,"legend-toggle");
      button.type="button";button.setAttribute("aria-pressed",String(visible[key]!==false));button.style.setProperty("--series-colour",colours[key]);
      button.addEventListener("click",()=>{if(visible[key]!==false && active.length===1){setStatus("Keep at least one line visible in this plot.");return;}visible[key]=visible[key]===false;drawChart(container,keys,title);});legend.appendChild(button);
    }
    container.appendChild(legend);
    const tip=el("div",undefined,"chart-tooltip");tip.hidden=true;container.appendChild(tip);
    svg.addEventListener("pointermove",event=>{
      const box=svg.getBoundingClientRect(), fraction=Math.max(0,Math.min(1,((event.clientX-box.left)*width/box.width-left)/(width-left-right)));
      const t=fraction*maxX;
      let a=0,b=rows.length-1;while(a<b){const m=Math.floor((a+b)/2);if(rows[m][0]<t)a=m+1;else b=m;}
      const row=rows[a];tip.textContent=`Day ${fmt(row[0],3)} · `+active.map(k=>`${k==="co2"?"CO₂":k==="oxygen"?"O₂":"C₂H₄"}: ${fmt(row[fields[k]],3)} ${k==="ethylene"?"ppm":"%"}`).join(" · ");tip.hidden=false;
    });
    svg.addEventListener("pointerleave",()=>{tip.hidden=true;});
  }
  function render() {
    region.dataset.hasResult="true";
    commodityUI.renderEvidence(result.params);
    if(result.kind==='rates'||result.kind==='package'){modelUI.render(result);return;}
    if(result.kind==='reference'){commodityUI.render(result);return;}
    drawChart(document.querySelector("#chartOxygen"),["oxygen","co2"],"Simulated oxygen and carbon dioxide");
    drawChart(document.querySelector("#chartEthylene"),["ethylene"],"Simulated ethylene");
    const metrics=document.querySelector("#metricsRegion");metrics.replaceChildren();
    const grid=el("div",undefined,"metric-grid");
    for(const gas of result.summary.gases) {
      const card=el("article",undefined,"metric-card");
      card.append(el("h3",`${gas.label} · end of window`,"metric-label"),el("div",`${fmt(gas.end)} ${gas.unit}`,"metric-value"),el("p",gas.settled?`Equilibrium estimate: ${fmt(gas.end)} ${gas.unit} · stable tail` : "Equilibrium not established in this window","metric-note"),el("p",`Min ${fmt(gas.min)} · Max ${fmt(gas.max)} ${gas.unit}`,"metric-note"));grid.appendChild(card);
    }
    metrics.append(el("h2","Numerical results"),grid);
    const diagnostics=document.querySelector("#diagnosticsRegion");diagnostics.replaceChildren();
    diagnostics.append(el("h2","Scenario insights"));
    const list=el("dl",undefined,"diagnostic-grid"),scav=result.summary.scavenger;
    const items=[["Free headspace",`${fmt(result.summary.headspace_l)} L`],["Ethylene exposure",`${fmt(result.summary.gases[2].auc_hours)} ppm·h`],["Peak ethylene at",`Day ${fmt(result.summary.gases[2].peak_day,3)}`],["Scavenger",!scav.active?"Not included":scav.exhausted_day===null?"Capacity remains in this window":`Capacity exhausted · day ${fmt(scav.exhausted_day,3)}`],["Remaining capacity",scav.active?`${fmt(scav.remaining)} ppm equivalent`:"Not applicable"],["Stability assessment",`Final ${fmt(result.summary.tail_hours)} h; at least 1 h required`]];
    for(const [name,value]of items){const item=el("div");item.append(el("dt",name),el("dd",value));list.appendChild(item);}diagnostics.appendChild(list);
    diagnostics.append(el("p","Stable tail means the final-window range is within 1% of the end value or 0.02 percentage points for O₂/CO₂ / 0.005 ppm for ethylene, whichever is larger. This is a numerical settling indicator, not proof of thermodynamic equilibrium or food safety.","metric-note"));
    renderRates();
  }
  const rateTemperatures={respiration:5,ethylene:5};
  function renderRates() {
    const host=document.querySelector('#productionRates');host.replaceChildren();
    for(const key of ['respiration','ethylene']) {
      const card=el('article',undefined,'metric-card'),label=el('label',key==='respiration'?'CO₂ respiration rate':'Ethylene production rate');
      const select=el('select');select.id=`rate-temperature-${key}`;label.htmlFor=select.id;
      for(let t=0;t<=30;t++){const option=el('option',`${t} °C`);option.value=t;select.append(option);}select.value=rateTemperatures[key];
      const value=el('div',undefined,'metric-value');
      function calculate(){rateTemperatures[key]=Number(select.value);const T=rateTemperatures[key]+273.15;const rate=key==='respiration'?0.85*5.96e8*Math.exp(-36275/(8.314472*T))*0.209**0.75:1.19e12*Math.exp(-63836/(8.314472*T))*0.209**0.93;value.textContent=`${fmt(rate,3)} ${key==='respiration'?'mL CO₂ kg⁻¹ h⁻¹':'µL C₂H₄ kg⁻¹ h⁻¹'}`;}
      select.addEventListener('change',calculate);calculate();card.append(label,select,value,el('p','Temperature comparison at 20.9% O₂ (air reference), not the oxygen-depleted package rate. Changing this selector does not alter the scenario.','metric-note'));host.append(card);
      const end=result.summary.end_rates;
      if(end)card.append(el('p',`Actual package at end: ${fmt(key==='respiration'?end.respiration_co2_ml_kg_h:end.ethylene_production_ul_kg_h,3)} ${key==='respiration'?'mL CO₂ kg⁻¹ h⁻¹':'µL C₂H₄ kg⁻¹ h⁻¹'} at ${fmt(end.temperature_c)} °C and ${fmt(end.oxygen_fraction*100)}% O₂.`,'metric-note'));
      const citation=el('a','Source · original avocado model');citation.href='https://doi.org/10.1016/j.postharvbio.2023.112734';citation.target='_blank';citation.rel='noopener noreferrer';card.append(citation);
    }
  }
  for(const field of spec) {
    const input=form.elements[field.name],slider=form.querySelector(`[data-slider="${field.name}"]`);
    input.addEventListener("input",()=>{syncSlider(field);temperatureEditor.sync(field.name);queue();});
    slider.addEventListener("input",()=>{input.value=slider.value;temperatureEditor.sync(field.name);queue();});
  }
  form.querySelectorAll("[data-step]").forEach(button=>button.addEventListener("click",()=>{
    const field=spec.find(p=>p.name===button.dataset.step),input=form.elements[field.name];
    const value=(input.value===""?field.default:Number(input.value))+Number(button.dataset.direction)*field.step;
    input.value=Number(Math.max(field.ui_min??field.min,Math.min(field.max??Infinity,value)).toPrecision(12));syncSlider(field);temperatureEditor.sync(field.name);queue();
  }));
  form.addEventListener("submit",event=>{
    commodityUI.reconcile();
    if((!window.Worker || localUnavailable)&&!commodityUI.isReference())return;
    event.preventDefault();
    if(event.submitter?.name==="reset") {
      invalidate("Inputs cleared. Enter your package settings or load the example.");spec.forEach(p=>{form.elements[p.name].value="";});
      temperatureEditor.reset();document.querySelector('#productionRates').replaceChildren();document.querySelector('#referenceResults').replaceChildren();
      modelUI.reset();commodityUI.reset();document.querySelector('#modelResults').replaceChildren();
      for(const id of ["chartOxygen","chartEthylene","metricsRegion","diagnosticsRegion"])document.querySelector(`#${id}`).replaceChildren();
      region.classList.remove("is-stale");delete region.dataset.hasResult;return;
    }
    invalidate("Updating…");run();
  });
  auto.addEventListener("change",()=>{if(auto.checked)queue();else{clearTimeout(timer);if(worker)invalidate("Auto update paused. Select Update Plots when ready.");}});
  function example() {invalidate("Loading illustrative example…");spec.forEach(p=>{form.elements[p.name].value=p.default;syncSlider(p);});commodityUI.reset();modelUI.reset();temperatureEditor.reset();if(auto.checked)run();}
  document.querySelector("#loadExample").addEventListener("click",example);
  csvButton.addEventListener("click",()=>{
    if(commodityUI.reconcile()||!result)return;
    const temperatureCurve=result.params.TemperatureProfile?window.TemperatureInterpolation.prepare(result.params.TemperatureProfile,result.params.TemperatureInterpolation??'linear'):null;
    function temperatureAt(day){return temperatureCurve?temperatureCurve.at(day):result.params.StorageTemperature;}
    const text=result.kind==='rates'||result.kind==='package'?modelUI.csv(result):result.kind==='reference'?`# ${result.metadata.name}; reference air rates; ${result.metadata.source}\n# CO2: mL/kg/h; C2H4: uL/kg/h; blanks: unavailable; ranges are not confidence intervals\ntime_days,temperature_c,co2_low,co2_high,ethylene_low,ethylene_high\n`+result.rows.map(row=>row.map(value=>value??'').join(',')).join('\n'):"time_days,oxygen_percent,co2_percent,ethylene_ppm,temperature_c\n"+result.rows.map(row=>[...row,temperatureAt(row[0])].join(",")).join("\n");
    const url=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"}));const a=el("a");a.href=url;a.download=result.model?`${result.model.id}-${result.kind}.csv`:result.kind==='reference'?`${result.commodityId}-reference-air-rates.csv`:"ethylene-sampled-results.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    setStatus(`Downloaded ${result.rows.length} sampled rows${result.model?' · model, units, validity and source metadata included':result.kind==='reference'?' · reference ranges with source citation':', not the full one-second series'}.`);
  });
  copyButton.addEventListener("click",async()=>{if(commodityUI.reconcile()||!result)return;try{const inputs=spec.map(p=>`${p.label}: ${result.params[p.name]} ${p.unit}`);const text=result.kind==='rates'||result.kind==='package'?modelUI.copy(result):result.kind==='reference'?[`${result.metadata.name} · reference air rates, not package gases`,result.metadata.note,`Duration: ${result.params.Test_days} days`,result.metadata.source].join('\n'):["One-second published avocado simulation",...inputs,...result.summary.gases.map(g=>`${g.label}: ${fmt(g.end)} ${g.unit} (end of window; ${g.settled?"stable tail":"not settled"})`),'Source: https://doi.org/10.1016/j.postharvbio.2023.112734'].join("\n");await navigator.clipboard.writeText(text);setStatus("Summary copied to clipboard.");}catch{setStatus("Clipboard unavailable. Use Download CSV instead.");}});
  const resize=()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(result)render();},100);};
  const observer=window.ResizeObserver?new ResizeObserver(resize):null;
  if(observer)observer.observe(region);else window.addEventListener("resize",resize);
  window.addEventListener("pagehide",()=>{worker?.terminate();worker=null;clearTimeout(timer);clearTimeout(resizeTimer);observer?.disconnect();region.setAttribute("aria-busy","false");});
  // Form restoration can occur after DOMContentLoaded without a change event.
  window.addEventListener('pageshow',event=>{
    if(event.persisted)observer?.observe(region);
    requestAnimationFrame(()=>{
      if(!commodityUI.reconcile()&&event.persisted&&auto.checked&&!result)queue();
    });
  });
  window.addEventListener('focus',commodityUI.reconcile);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)commodityUI.reconcile();});
  temperatureEditor.restore();
  const serverModel=document.querySelector('#serverModelResult');
  if(serverModel){
    const restored=JSON.parse(serverModel.textContent);
    if(restored.params.Commodity===commodityUI.selected().id){
      result=restored;modelUI.restore(result.params);engineeringControls();render();
      csvButton.disabled=copyButton.disabled=!result.valid;
    }else document.querySelector('#modelResults').replaceChildren();
  }
  if(window.Worker) {
    if(spec.every(p=>form.elements[p.name].value==="")) example();else queue();
  } else {auto.checked=false;auto.disabled=true;setStatus("Local workers are unavailable. Update Plots uses the server fallback.");}
});
