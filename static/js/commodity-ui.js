/* Linked evidence explorer. No remote images, requests, storage or invented kinetics. */
"use strict";
window.createCommodityUI=function(form,onChange) {
  const catalog=JSON.parse(document.querySelector('#commodityConfig').textContent);
  const registry=JSON.parse(document.querySelector('#modelRegistry').textContent);
  const select=document.querySelector('#commoditySelect'),icon=document.querySelector('#commodityIcon');
  const reference=document.querySelector('#referenceResults'),avocado=document.querySelector('#avocadoResults');
  const evidenceSection=document.querySelector('#researchEvidenceResults');
  const citations=document.querySelector('#sourceReferences'),rates=window.CommodityRates;
  const comparisonTemperatures=new Map();
  const el=(tag,text,className)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;};
  const fmt=value=>value.toLocaleString(undefined,{maximumFractionDigits:3});
  let displayedId;
  const basis=form.elements.PackageBasis;
  let displayedBasis;
  const selected=()=>catalog.commodities.find(item=>item.id===select.value);
  function link(text,url) {const node=el('a',text);node.href=url;node.target='_blank';node.rel='noopener noreferrer';return node;}
  function sourceLink(item=selected()){return link(item.source_url?'Visit original scientific source':'Visit original data · UC Davis',item.source_url||catalog.source_base+item.source);}
  function setMode() {
    const item=selected(),model=registry.models[item.id],isReference=model.family==='reference',isLegacy=model.family==='legacy'&&basis.value!=='shared';
    displayedBasis=basis.value;
    document.querySelector('#packageJump').hidden=isLegacy;
    if(displayedId!==undefined){
      for(const id of ['modelResults','referenceResults','productionRates','chartOxygen','chartEthylene','metricsRegion','diagnosticsRegion']){
        document.getElementById(id).replaceChildren();
      }
    }
    displayedId=item.id;
    icon.textContent=item.icon;icon.classList.remove('commodity-motion');void icon.offsetWidth;icon.classList.add('commodity-motion');
    document.querySelector('#commodityDescription').textContent=isReference?'Reference evidence · complete model unavailable':isLegacy?'Original avocado package model':basis.value==='shared'?`Shared film · ${model.scope}`:`${model.status} · ${model.scope}`;
    for(const name of ['Perforationdiamicron','NumberofPerfo','mryan','Vl']) {
      const field=form.elements[name].closest('.parameter-field');field.hidden=!isLegacy;
      field.querySelectorAll('input,button').forEach(node=>{node.disabled=!isLegacy;});
    }
    avocado.hidden=!isLegacy;reference.hidden=!isReference;document.querySelector('#modelResults').hidden=isLegacy||isReference;
    evidenceSection.hidden=true;evidenceSection.replaceChildren();
    document.querySelector('.research-badge').textContent=isReference?'Reference evidence':isLegacy?'Original avocado model':'Commodity-specific model';
    document.querySelector('#resultStepLabel').textContent=isReference?'Air-rate reference explorer':isLegacy?'One-second model step':'Rates / exploratory engineering';
    window.showCommodityMethods(item,model,registry);
    citations.replaceChildren(el('h3',`Sources & calculation basis · ${item.name}`));
    const primary=model.source?.url||model.source;
    const facts=item.source_url||catalog.source_base+item.source;
    if(primary)citations.append(link(isLegacy?'Original package study':`${item.name} · ${model.family==='range'?'rate data':'model study'}`,primary));
    if(isLegacy)citations.append(document.createTextNode(' · '),link('Open published article PDF',catalog.model_pdf));
    if(facts!==primary){
      citations.append(el('p',primary?'Additional reference data':'Reference data','metric-note'),sourceLink(item));
    }
    citations.append(el('p',item.note,'metric-note'));
    const film=registry.package_transports?.[model.package_transport_key];
    if(film?.nitrogen_film_reference_url){
      citations.append(el('p','Supplementary transport references','metric-note'),
        link('N₂ film ratios',film.nitrogen_film_reference_url),document.createTextNode(' · '),
        link('Perforation study',film.nitrogen_perforation_reference_url));
    }
    const study=model.research_evidence;
    if(study?.source_url && ![primary,facts].includes(study.source_url)){
      citations.append(el('p','Separate study · not used for package kinetics','metric-note'),link(study.citation,study.source_url));
    }
    if(isLegacy)citations.append(el('p','Package calculations: Sonawane et al. (2024). CO₂ production uses RQ = 0.85.'));

    citations.append(el('p',isLegacy||isReference?'Reference tables show air-rate ranges, not package concentrations. Missing rates remain unavailable; ranges are not confidence intervals. See each model’s scope before drawing conclusions.':`Selected model: ${model.scope}. ${model.limitations||'Bounded reference-range interpolation; O₂ is derived using explicit aerobic RQ. Point curves are exploratory range midpoints, not measured observations.'}`,'metric-note'));
    citations.append(el('p',`Reference review: ${catalog.reviewed_on}. Original pages contain cultivar, maturity and handling context. Publisher material remains with its authors; use original links for permitted downloads. No source photographs or PDFs are hosted here.`,'metric-note'));
    const details=el('details'),summary=el('summary','Reference temperature points & units');details.append(summary);
    for(const kind of ['respiration','ethylene'])details.append(el('p',`${kind==='respiration'?'CO₂':'C₂H₄'} (${catalog.units[kind]}): ${(item[kind]||[]).map(row=>`${row[0]} °C: ${row[1]}–${row[2]}`).join('; ')||'No finite temperature series used; see note above.'}`,'metric-note'));
    citations.append(details);
  }
  function rateCard(item,kind,initialTemperature) {
    const card=el('article',undefined,'metric-card'),label=el('label',kind==='respiration'?'CO₂ respiration · air':'Ethylene production · air');
    const picker=el('select');picker.id=`reference-temperature-${kind}`;label.htmlFor=picker.id;
    const comparisonKey=`${item.id}:${kind}`;
    initialTemperature=comparisonTemperatures.get(comparisonKey)??initialTemperature;
    const temperatures=new Set([initialTemperature,...(item[kind]||[]).map(row=>row[0])]);
    if(kind==='ethylene'&&item.ethylene_band){temperatures.add(item.ethylene_band.from);temperatures.add(item.ethylene_band.to);}
    [...temperatures].sort((a,b)=>a-b).forEach(t=>{const option=el('option',`${fmt(t)} °C`);option.value=t;picker.append(option);});picker.value=initialTemperature;
    const value=el('div',undefined,'metric-value'),method=el('p',undefined,'metric-note'),batch=el('p',undefined,'metric-note');
    function update(){comparisonTemperatures.set(comparisonKey,Number(picker.value));const result=rates.rateAt(item,kind,Number(picker.value));value.textContent=result?`${fmt(result.low)}–${fmt(result.high)} ${catalog.units[kind]}`:'Not available at this temperature';method.textContent=result?result.method:'No extrapolation or substitution for missing/censored data.';batch.textContent=result?`For ${fmt(Number(form.elements.Wp.value))} kg: ${fmt(result.low*Number(form.elements.Wp.value))}–${fmt(result.high*Number(form.elements.Wp.value))} ${kind==='respiration'?'mL CO₂/h':'µL C₂H₄/h'}`:'';}
    picker.addEventListener('change',update);update();card.append(label,picker,value,method,batch,sourceLink(item));return card;
  }
  function chart(rows,kind) {
    const card=el('article',undefined,'plot-card card'),column=kind==='respiration'?2:4;
    const heading=el('h3',`${kind==='respiration'?'CO₂ respiration':'Ethylene production'} · air-rate envelope`);
    const width=Math.max(280,reference.clientWidth/2-40),height=280,left=62,right=22,top=24,bottom=45;
    const maxX=rows.at(-1)[0],values=rows.flatMap(row=>[row[column],row[column+1]]).filter(Number.isFinite);
    card.append(heading,el('p',catalog.units[kind],'metric-note'));
    if(!values.length){card.append(el('p','No numerical rate within this temperature profile. Choose a temperature covered by the original source.','warning-panel'));return card;}
    const maxY=Math.max(...values,0.001)*1.12,x=t=>left+t/maxX*(width-left-right),y=v=>height-bottom-v/maxY*(height-top-bottom);
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox',`0 0 ${width} ${height}`);svg.setAttribute('role','img');svg.setAttribute('aria-label',`${heading.textContent}; lower and upper published ranges, missing data shown as gaps`);
    function shape(tag,attrs,text){const node=document.createElementNS(svg.namespaceURI,tag);for(const[k,v]of Object.entries(attrs))node.setAttribute(k,v);if(text!==undefined)node.textContent=text;svg.append(node);}
    for(let i=0;i<=4;i++){const value=maxY*i/4;shape('line',{x1:left,x2:width-right,y1:y(value),y2:y(value),stroke:'#dde6ec'});shape('text',{x:left-8,y:y(value)+4,'text-anchor':'end',fill:'#526171','font-size':11},fmt(value));shape('text',{x:x(maxX*i/4),y:height-bottom+20,'text-anchor':'middle',fill:'#526171','font-size':11},fmt(maxX*i/4));}
    shape('text',{x:width/2,y:height-3,'text-anchor':'middle',fill:'#526171','font-size':12},'Time · days');
    for(const offset of [0,1]){let path='',connected=false;for(const row of rows){const value=row[column+offset];if(value===null){connected=false;continue;}path+=`${connected?'L':'M'}${x(row[0])} ${y(value)} `;connected=true;}shape('path',{d:path,fill:'none',stroke:offset?'#005caa':'#729225','stroke-width':2,'stroke-dasharray':offset?'none':'5 3'});}
    card.append(svg,el('p','Green dashed: lower range · blue: upper range. Gaps mean temperature outside the evidence range.','metric-note'),sourceLink());return card;
  }
  function render(result) {
    reference.replaceChildren(el('h2',`${selected().name} · published rate explorer`),el('p','These plots follow your temperature journey in air. They are production rates, not gas concentrations in a package. Package, perforation and scavenger controls do not apply.','warning-panel'));
    const grid=el('div',undefined,'rate-grid');grid.append(rateCard(selected(),'respiration',result.params.StorageTemperature),rateCard(selected(),'ethylene',result.params.StorageTemperature));
    const plots=el('div',undefined,'plots');plots.append(chart(result.rows,'respiration'),chart(result.rows,'ethylene'));reference.append(grid,plots);
    const details=el('details',undefined,'reference-table'),summary=el('summary','Accessible profile values · displayed samples'),table=el('table');
    const head=el('tr');for(const text of ['Day','°C','CO₂ low','CO₂ high','C₂H₄ low','C₂H₄ high'])head.append(el('th',text));const thead=el('thead');thead.append(head);table.append(thead);
    const body=el('tbody');for(const row of result.rows.filter((_,i)=>i%Math.max(1,Math.floor(result.rows.length/50))===0||i===result.rows.length-1)){const tr=el('tr');row.forEach(value=>tr.append(el('td',value===null?'Unavailable':fmt(value))));body.append(tr);}table.append(body);details.append(summary,table);reference.append(details);
  }
  function renderEvidence(params) {
    evidenceSection.replaceChildren();evidenceSection.hidden=true;
    const model=registry.models[selected().id],evidence=model.research_evidence;
    if(!evidence)return;
    const calculated=window.CommodityEvidence.evaluate(model,params.StorageTemperature);
    const card=el('article',undefined,'research-evidence-card');
    card.append(el('h3',evidence.title),el('p',evidence.scope,'metric-note'),el('p','Additional research evidence; separate from the package simulation. These values are not package gas concentrations.','research-evidence-context'));
    const source=el('p',undefined,'research-evidence-source');source.append(document.createTextNode(`${evidence.citation} · `),link('Open original study',evidence.source_url));card.append(source);
    if(evidence.kind==='reported_points') {
      const wrapper=el('div',undefined,'research-evidence-table');
      const table=el('table'),caption=el('caption','Reported Paluma study summaries; no fitted temperature curve');table.append(caption);
      const head=el('tr');for(const title of ['Temperature','CO₂ · mmol kg⁻¹ h⁻¹','Ethylene · µmol kg⁻¹ h⁻¹','Reported time context'])head.append(el('th',title));
      const thead=el('thead');thead.append(head);table.append(thead);
      const body=el('tbody');for(const row of evidence.anchors){const tr=el('tr');tr.append(el('td',`${fmt(row.temperature_c)} °C`),el('td',fmt(row.co2)),el('td',fmt(row.ethylene)),el('td',row.context));body.append(tr);}table.append(body);wrapper.append(table);card.append(wrapper);
    } else {
      if(calculated.supported) {
        const values=el('div',undefined,'research-evidence-output-grid');
        for(const gas of ['o2','co2']) {
          const label=gas==='o2'?'O₂ consumption':'CO₂ production',estimate=calculated.estimates[gas];
          const value=Array.isArray(estimate)?`${fmt(estimate[0])}–${fmt(estimate[1])}`:fmt(estimate);
          const tile=el('div',undefined,'metric-card');tile.append(el('h4',label,'metric-label'),el('p',`${value} ${evidence.unit}`,'metric-value'));values.append(tile);
        }
        card.append(el('p',`At input temperature ${fmt(params.StorageTemperature)} °C.`,'metric-note'),values);
      } else {
        card.append(el('p',`No estimate at ${fmt(params.StorageTemperature)} °C; the study covers ${fmt(evidence.temperature_c[0])}–${fmt(evidence.temperature_c[1])} °C.`,'warning-panel'));
      }
      if(evidence.kind==='two_point_arrhenius') {
        const anchors=evidence.anchors.map(row=>`${fmt(row.temperature_c)} °C: O₂ ${fmt(row.o2)}, CO₂ ${fmt(row.co2)} ${evidence.unit}`).join('; ');
        card.append(el('p',`Reported source points: ${anchors}.`,'metric-note'));
      } else if(evidence.kind==='log_linear_ranges') {
        const anchors=evidence.anchors.map(row=>`${fmt(row.temperature_c)} °C: O₂ ${fmt(row.o2[0])}–${fmt(row.o2[1])}, CO₂ ${fmt(row.co2[0])}–${fmt(row.co2[1])} ${evidence.unit}`).join('; ');
        card.append(el('p',`Reported source ranges: ${anchors}.`,'metric-note'),el('p',`Ethylene: ${fmt(evidence.anchors[0].ethylene_reported[0])}–${fmt(evidence.anchors[0].ethylene_reported[1])} at ${fmt(evidence.anchors[0].temperature_c)} °C and ${fmt(evidence.anchors[1].ethylene_reported[0])}–${fmt(evidence.anchors[1].ethylene_reported[1])} at ${fmt(evidence.anchors[1].temperature_c)} °C; ${evidence.ethylene_unit}`,'metric-note'));
      }
    }
    card.append(el('p',`Method: ${evidence.method}`,'metric-note'),el('p',`For a complete model, still needed: ${evidence.missing}`,'research-evidence-missing'));
    evidenceSection.append(el('h2','Additional research evidence'),card);evidenceSection.hidden=false;
  }
  function reconcile(){
    if(!selected())select.value=displayedId||'avocado';
    if(select.value===displayedId&&displayedBasis===basis.value)return false;
    setMode();
    onChange();
    return true;
  }
  basis.addEventListener('change',reconcile);
  select.addEventListener('input',reconcile);
  select.addEventListener('change',reconcile);
  if(!selected())select.value='avocado';
  setMode();
  return {selected,reconcile,isReference:()=>registry.models[selected().id].family==='reference',render,
    renderEvidence,
    calculate(params){return {kind:'reference',commodityId:selected().id,metadata:{name:selected().name,note:selected().note,source:sourceLink().href,version:catalog.version},params:structuredClone(params),rows:rates.profile(selected(),params,window.TemperatureInterpolation)};},
    sourceLink,
    reset(){comparisonTemperatures.clear();basis.value='study';select.value='avocado';setMode();}};
};
