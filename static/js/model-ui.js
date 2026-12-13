/* Scientific controls and immutable result presentation. No network or storage. */
"use strict";
window.createModelUI=function(form,onChange,temperatureEditor,onPresetApplied=onChange) {
  const registry=JSON.parse(document.querySelector('#modelRegistry').textContent);
  const controls=document.querySelector('#modelControls');
  const info=document.querySelector('#modelInfo'),fields=document.querySelector('#modelFields');
  const results=document.querySelector('#modelResults');
  const settings=new Map();
  let shared=false,commonFilm={};
  const filmFields={FilmArea:'Film area (m²)',ThicknessMM:'Thickness (mm)',OxygenP:'O₂ permeability',CarbonP:'CO₂ permeability',EthyleneP:'C₂H₄ permeability'};
  const customFilm=()=>shared&&['HDPE','Other'].includes(inputs.filmMaterial?.value);
  const settingsKey=()=>activeId+(shared?':shared':':study');
  let activeId='avocado',active=null,inputs={},visible={o2:true,co2:true,ethylene:true};
  const families={legacy:'Original avocado package model',range:'Bounded reference-range model',
    mmu_arrhenius:'Published Michaelis–Menten / Arrhenius kinetics',pear_static:'Published storage-stage kinetics · static approximation',reference:'Reference evidence only'};
  const create=(tag,text,className)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;};
  const format=value=>Number.isFinite(value)?(value!==0&&Math.abs(value)<0.001?value.toExponential(2):value.toLocaleString(undefined,{maximumFractionDigits:3})):'Unavailable';
  const isModel=()=>!!active&&(shared||!['legacy','reference'].includes(active.family));

  function sourceURL(model) {
    const raw=typeof model.source==='string'?model.source:model.source?.url;
    return typeof raw==='string'&&/^https:\/\//.test(raw)?raw:null;
  }
  function defaultNitrogenFilmRatio(material=inputs.filmMaterial?.value) {
    const transport=active?.package_transport_key?registry.package_transports?.[active.package_transport_key]:null;
    const ratio=transport?.nitrogen_film_permeability_ratio_of_oxygen?.[material];
    return Number.isFinite(ratio)?ratio:null;
  }
  function cite(model) {
    const url=sourceURL(model),node=create(url?'a':'span',url?'Visit original model / data source':'Source details unavailable','model-citation');
    if(url){node.href=url;node.target='_blank';node.rel='noopener noreferrer';}return node;
  }
  function numberInput(id,name,value,{min=0,max,required=true}={}) {
    const input=create('input');Object.assign(input,{id,type:'number',value,min,step:'any',required});
    input.setAttribute('inputmode','decimal');input.setAttribute('form',form.id);
    if(name)input.name=name;if(max!==undefined)input.max=max;return input;
  }
  function field(label,input,help) {
    const container=create('div',undefined,'model-control'),title=create('label',label);title.htmlFor=input.id;
    container.append(title,input);if(help){const note=create('p',help,'metric-note');note.id=`${input.id}Help`;input.setAttribute('aria-describedby',note.id);container.append(note);}return container;
  }
  function hidden(name,value) {
    const node=create('input');Object.assign(node,{type:'hidden',name,value});node.setAttribute('form',form.id);return node;
  }
  function collect() {
    if(!isModel())return {};
    const values={ScenarioMode:inputs.mode.value,OxygenFraction:inputs.oxygen.valueAsNumber/100,
      CO2Fraction:inputs.co2.valueAsNumber/100};
    if(active.family==='range'){
      values.RQ=inputs.rq.valueAsNumber;
      values.RQProvenance=inputs.rq.dataset.edited==='true'?'user-defined':'assumed';
      inputs.rqProvenance.value=values.RQProvenance;
    }
    if(active.family==='pear_static'){values.Stage=inputs.stage.value;values.Density=inputs.density.valueAsNumber;}
    if(values.ScenarioMode==='exploratory'){
      Object.assign(values,{FreeHeadspaceL:inputs.headspace.valueAsNumber,
        EngineeringAcknowledged:inputs.acknowledgement.checked,mryan:0});
      if(inputs.filmMaterial)values.FilmMaterial=inputs.filmMaterial.value;
      if(shared)values.PackageBasis='shared';
      if(customFilm())for(const key of Object.keys(filmFields))values[key]=inputs[key].valueAsNumber;
      if(inputs.headspaceMode)values.HeadspaceMode=inputs.headspaceMode.value;
      if(inputs.nitrogenFilmRatio)values.NitrogenFilmPermeabilityRatio=inputs.nitrogenFilmRatio.valueAsNumber;
    }
    return values;
  }
  function refreshFieldMode() {
    const packageMode=inputs.mode.value==='exploratory';
    inputs.packageFields.hidden=!packageMode;
    inputs.packageFields.querySelectorAll('input,select,button').forEach(input=>{input.disabled=!packageMode;});
    if(shared)for(const key of Object.keys(filmFields)){
      inputs[key].disabled=!customFilm();
      inputs[key].parentElement.hidden=!customFilm();
    }
  }
  function saveSettings() {
    if(!isModel())return;
    if(shared)commonFilm={material:inputs.filmMaterial.value,...Object.fromEntries(Object.keys(filmFields).map(key=>[key,inputs[key].value]))};
    settings.set(settingsKey(),{mode:inputs.mode.value,oxygen:inputs.oxygen.value,co2:inputs.co2.value,
      rq:inputs.rq?.value,rqEdited:inputs.rq?.dataset.edited==='true',stage:inputs.stage?.value,density:inputs.density?.value,
      headspace:inputs.headspace?.value,acknowledgement:inputs.acknowledgement?.checked,
      headspaceMode:inputs.headspaceMode?.value,
      filmMaterial:inputs.filmMaterial?.value,nitrogenFilmRatio:inputs.nitrogenFilmRatio?.value,
      nitrogenFilmRatioEdited:inputs.nitrogenFilmRatio?.dataset.edited==='true'});
  }
  function change(event) {
    if(event?.target===inputs.filmMaterial&&inputs.nitrogenFilmRatio?.dataset.edited!=='true'){
      const ratio=defaultNitrogenFilmRatio(inputs.filmMaterial.value);
      if(ratio!==null)inputs.nitrogenFilmRatio.value=String(ratio);
    }
    inputs.oxygenFraction.value=inputs.oxygen.valueAsNumber/100;
    inputs.co2Fraction.value=inputs.co2.valueAsNumber/100;
    const validSum=inputs.oxygen.valueAsNumber+inputs.co2.valueAsNumber<=100;
    inputs.co2.setCustomValidity(validSum?'':'Oxygen plus carbon dioxide cannot exceed 100%.');
    refreshFieldMode();saveSettings();onChange();
  }
  function setCommodity(id) {
    const nextShared=form.elements.PackageBasis?.value==='shared';
    if(shared===nextShared&&id===activeId&&active&&fields.childElementCount)return;
    saveSettings();shared=nextShared;activeId=id;active=registry.models[id]||null;visible={o2:true,co2:true,ethylene:true};
    if(shared)active={...active,package:'exploratory',package_transport_key:'feijoa_map_12c',package_presets:null,
      status:'Shared fixed-headspace comparison',limitations:'Measured headspace required. Study-specific package geometry and scavenging are not used.'};
    controls.hidden=!isModel();fields.replaceChildren();info.replaceChildren();inputs={};
    if(!isModel())return;
    const saved=settings.get(settingsKey())||{},temperature=active.temperature;
    info.append(create('h3',families[active.family]||'Commodity-specific model'),
      create('p',`${active.scope||id} · ${active.status||'Evidence status not specified'}`,'model-metadata'),
      create('p',`Temperature domain: ${temperature?.length===2?`${temperature[0]}–${temperature[1]} °C`:'See source restrictions'}. Existing temperature changes are never silently moved into range.`,'metric-note'),cite(active));
    if(active.max_package_hours)info.append(create('p',`Rate-only profiles are bounded to ${format(active.max_package_hours)} hours (${format(active.max_package_hours/24)} days). Package simulations use the separately documented package horizon when available.`,'metric-note'));
    if(active.limitations){
      const details=create('details');
      details.append(create('summary','Model assumptions'),create('p',Array.isArray(active.limitations)?active.limitations.join(' '):active.limitations,'metric-note'));
      info.append(details);
    }
    if(temperature?.length===2&&temperatureEditor){
      const start=active.family==='pear_static'?18:temperature[0];
      const flat=create('button',`Replace profile with flat ${start} °C`,'btn secondary small');
      flat.type='button';
      flat.addEventListener('click',()=>{
        form.elements.StorageTemperature.value=String(start);
        temperatureEditor.reset();
        onPresetApplied();
      });
      info.append(flat);
    }
    const mode=create('select');mode.id='modelScenarioMode';mode.name='ScenarioMode';mode.setAttribute('form',form.id);
    const rateOption=create('option','Gas rates over the temperature journey');rateOption.value='rates';mode.append(rateOption);
    if(active.package==='exploratory')mode.add(new Option('Exploratory package concentrations','exploratory'));
    if(shared)mode.removeChild(rateOption);
    mode.value=shared?'exploratory':saved.mode??(active.package==='exploratory'&&active.family!=='range'?'exploratory':'rates');
    inputs.mode=mode;fields.classList.add('model-input-grid');fields.append(field('Calculation',mode));
    inputs.oxygen=numberInput('modelOxygenPercent',null,saved.oxygen??20.9,{max:100});
    inputs.co2=numberInput('modelCo2Percent',null,saved.co2??0.04,{max:100});
    inputs.oxygenFraction=hidden('OxygenFraction',Number(inputs.oxygen.value)/100);
    inputs.co2Fraction=hidden('CO2Fraction',Number(inputs.co2.value)/100);
    fields.append(field('Initial / reference O₂ (%)',inputs.oxygen,'Gas-response models enforce their own supported domain.'),
      field('Initial / reference CO₂ (%)',inputs.co2,'Reference-air models do not establish modified-atmosphere behaviour.'),inputs.oxygenFraction,inputs.co2Fraction);
    if(active.family==='range') {
      inputs.rq=numberInput('modelRQ','RQ',saved.rq??1,{min:0.000001});
      inputs.rq.dataset.edited=saved.rqEdited?'true':'false';
      inputs.rqProvenance=hidden('modelRQProvenance','assumed');
      fields.append(field('Respiratory quotient (RQ)',inputs.rq,'Default 1.0 is an assumption. Editing the value marks it as user-defined, including an explicit value of 1.0. O₂ is derived from CO₂ / RQ.'));
      fields.append(inputs.rqProvenance);
    }else info.append(create('p','RQ is calculated from independent O₂ and CO₂ rates; it is unavailable at zero oxygen uptake. No assumed override is applied.','metric-note'));
    if(active.family==='pear_static') {
      inputs.stage=create('select');Object.assign(inputs.stage,{id:'modelStage',name:'Stage',required:true});inputs.stage.setAttribute('form',form.id);
      for(const[value,label]of[['','Choose a published storage stage'],['harvest','At harvest'],['DCA4M31','DCA4M31 · source storage stage'],['DCA8M','DCA8M · source storage stage'],['COBB','COBB · source storage stage']]){const option=create('option',label);option.value=value;inputs.stage.append(option);}inputs.stage.value=saved.stage??'';
      inputs.density=numberInput('modelDensity','Density',saved.density??'',{min:0.000001});
      fields.append(field('Conference pear storage stage',inputs.stage,'Stage-specific coefficients are not an ageing simulation and cannot be blended.'),
        field('Measured produce density (kg/m³)',inputs.density,'Required for tissue-volume to mass-rate conversion. No avocado density is assumed.'));
    }
    const packageFields=create('div',undefined,'model-package-fields');inputs.packageFields=packageFields;
    inputs.headspace=numberInput('modelHeadspace','FreeHeadspaceL',saved.headspace??'',{min:0.1,max:10000});
    inputs.acknowledgement=create('input');Object.assign(inputs.acknowledgement,{id:'modelEngineeringAcknowledged',type:'checkbox',name:'EngineeringAcknowledged',value:'true',required:true,checked:!!saved.acknowledgement});inputs.acknowledgement.setAttribute('form',form.id);
    const ackLabel=create('label',undefined,'model-acknowledgement');ackLabel.append(inputs.acknowledgement,document.createTextNode('I understand these engineering assumptions and the model-domain stopping rules.'));
    const transport=active.package_transport_key?registry.package_transports?.[active.package_transport_key]:null;
    if(transport?.materials){
      inputs.filmMaterial=create('select');Object.assign(inputs.filmMaterial,{id:'modelFilmMaterial',name:'FilmMaterial',required:true});inputs.filmMaterial.setAttribute('form',form.id);
      for(const material of Object.keys(transport.materials)){const option=create('option',material);option.value=material;inputs.filmMaterial.append(option);}
      if(shared)for(const name of ['HDPE','Other'])inputs.filmMaterial.add(new Option(name+' · measured',name));
      inputs.filmMaterial.value=shared?(commonFilm.material||'PP'):(transport.materials[saved.filmMaterial]?saved.filmMaterial:'PP');
    }
    if(transport?.variable_headspace){
      inputs.headspaceMode=create('select');
      Object.assign(inputs.headspaceMode,{id:'modelHeadspaceMode',name:'HeadspaceMode'});
      inputs.headspaceMode.setAttribute('form',form.id);
      inputs.headspaceMode.add(new Option('Pressure-balanced perforations','vented'));
      inputs.headspaceMode.add(new Option('Flexible bag','flexible'));
      inputs.headspaceMode.value=saved.headspaceMode==='flexible'?'flexible':'vented';
      packageFields.append(field('Headspace balance',inputs.headspaceMode,
        'Open holes can admit or vent gas to hold volume constant. Flexible bags and sealed packages track changing volume and may empty before the end.'));
      const ratioDefault=defaultNitrogenFilmRatio(inputs.filmMaterial?.value);
      const savedRatio=saved.nitrogenFilmRatioEdited===true&&Number.isFinite(Number(saved.nitrogenFilmRatio))
        ?Number(saved.nitrogenFilmRatio):ratioDefault;
      inputs.nitrogenFilmRatio=numberInput('modelNitrogenFilmRatio','NitrogenFilmPermeabilityRatio',savedRatio,{min:0,max:5});
      inputs.nitrogenFilmRatio.dataset.edited=saved.nitrogenFilmRatioEdited===true?'true':'false';
    }
    if(inputs.filmMaterial)packageFields.append(field(shared?'Shared packaging film':'Published packaging film',inputs.filmMaterial,shared?'PP and LDPE use 12 °C data. For custom films enter values at 12 °C in cm³ mm m⁻² day⁻¹ atm⁻¹.':'Study film coefficients at 12 °C.'));
    if(shared)for(const [key,label] of Object.entries(filmFields)){
      inputs[key]=numberInput('model'+key,key,commonFilm[key]??'',{min:1e-12});
      packageFields.append(field(label,inputs[key]));
    }
    if(inputs.nitrogenFilmRatio)packageFields.append(field('N₂ / O₂ film permeability ratio',inputs.nitrogenFilmRatio,transport.nitrogen_note||'Engineering input; no source coefficient is tabulated.'));
    const presets=Object.entries(active.package_presets||{});
    if(presets.length){
      const presetSelect=create('select');presetSelect.id='modelPackagePreset';
      const placeholder=create('option','Choose a published package starting case');placeholder.value='';presetSelect.append(placeholder);
      for(const[key,preset]of presets){const option=create('option',preset.label||key);option.value=key;presetSelect.append(option);}
      const applyPreset=create('button','Load package case','btn secondary small');applyPreset.type='button';
      const presetStatus=create('p','Applying a source case replaces the current temperature profile with its flat source-temperature profile. You can edit every input afterwards.','metric-note');presetStatus.setAttribute('role','status');presetStatus.setAttribute('aria-live','polite');
      packageFields.append(field('Published package starting case',presetSelect),applyPreset,presetStatus);
      applyPreset.addEventListener('click',()=>{
        const preset=active.package_presets[presetSelect.value];
        if(!preset){presetStatus.textContent='Choose a package starting case first.';return;}
        for(const name of ['Wp','StorageTemperature','Test_days','Perforationdiamicron','NumberofPerfo']){
          if(preset[name]!==undefined&&form.elements[name])form.elements[name].value=String(preset[name]);
        }
        inputs.oxygen.value=String(preset.OxygenFraction*100);
        inputs.co2.value=String(preset.CO2Fraction*100);
        inputs.headspace.value=String(preset.FreeHeadspaceL);
        if(inputs.headspaceMode)inputs.headspaceMode.value='vented';
        if(inputs.filmMaterial)inputs.filmMaterial.value=preset.FilmMaterial||'PP';
        if(inputs.nitrogenFilmRatio){
          inputs.nitrogenFilmRatio.dataset.edited='false';
          inputs.nitrogenFilmRatio.value=String(defaultNitrogenFilmRatio(inputs.filmMaterial?.value)??'');
        }
        inputs.acknowledgement.checked=false;
        temperatureEditor?.reset();
        inputs.oxygenFraction.value=inputs.oxygen.valueAsNumber/100;
        inputs.co2Fraction.value=inputs.co2.valueAsNumber/100;
        saveSettings();refreshFieldMode();
        presetStatus.textContent=`Loaded ${preset.label||presetSelect.value}. Confirm the free headspace and acknowledge the engineering assumptions before calculating.`;
        onPresetApplied();
      });
    }
    packageFields.append(field('Actual free gas headspace (L)',inputs.headspace,'Enter measured free headspace from 0.1 to 10000 L, not total package volume; fruit displacement is not inferred.'),
      create('p','Exploratory package scenario: published film coefficients are used where this model supplies them; otherwise transfer is perforation-only. These transport choices are not a new commodity package calibration. Scavenger removal is disabled, and unsupported physiological or physical conditions stop the calculation.','model-package-note'),ackLabel);fields.append(packageFields);
    packageFields.insertBefore(create('p',transport?'Film transfer assumes 0.74 atm at 12 °C.':registry.package_balance_basis?.notice||'Package gas-volume reference assumptions are unavailable.','model-package-note'),ackLabel);
    if(inputs.rq)inputs.rq.addEventListener('input',()=>{inputs.rq.dataset.edited='true';});
    if(inputs.nitrogenFilmRatio)inputs.nitrogenFilmRatio.addEventListener('input',()=>{inputs.nitrogenFilmRatio.dataset.edited='true';});
    fields.querySelectorAll('input:not([type=hidden]),select').forEach(input=>input.addEventListener(input.tagName==='SELECT'||input.type==='checkbox'?'change':'input',change));
    refreshFieldMode();
  }
  function restore(params) {
    if(!isModel()||!params||params.Commodity&&params.Commodity!==activeId)return;
    inputs.mode.value=params.ScenarioMode==='exploratory'&&active.package==='exploratory'?'exploratory':'rates';
    for(const[input,key,factor]of[[inputs.oxygen,'OxygenFraction',100],[inputs.co2,'CO2Fraction',100],
      [inputs.rq,'RQ',1],[inputs.density,'Density',1],[inputs.headspace,'FreeHeadspaceL',1]]){
      if(input&&typeof params[key]==='number'&&Number.isFinite(params[key]))input.value=params[key]*factor;
    }
    if(inputs.rq)inputs.rq.dataset.edited=(params.RQProvenance??(Object.hasOwn(params,'RQ')?'user-defined':'assumed'))==='user-defined'?'true':'false';
    if(inputs.stage)inputs.stage.value=typeof params.Stage==='string'?params.Stage:'';
    const restoredTransport=active.package_transport_key?registry.package_transports?.[active.package_transport_key]:null;
    if(inputs.filmMaterial&&typeof params.FilmMaterial==='string'&&(restoredTransport?.materials?.[params.FilmMaterial]||shared))inputs.filmMaterial.value=params.FilmMaterial;
    if(shared)for(const key of Object.keys(filmFields))inputs[key].value=params[key]??'';
    if(inputs.headspaceMode)inputs.headspaceMode.value=params.HeadspaceMode==='flexible'?'flexible':'vented';
    if(inputs.nitrogenFilmRatio&&typeof params.NitrogenFilmPermeabilityRatio==='number'&&Number.isFinite(params.NitrogenFilmPermeabilityRatio)){
      inputs.nitrogenFilmRatio.value=String(params.NitrogenFilmPermeabilityRatio);
      inputs.nitrogenFilmRatio.dataset.edited='true';
    }else if(inputs.nitrogenFilmRatio){
      inputs.nitrogenFilmRatio.value=String(defaultNitrogenFilmRatio(inputs.filmMaterial?.value)??'');
      inputs.nitrogenFilmRatio.dataset.edited='false';
    }
    inputs.acknowledgement.checked=params.EngineeringAcknowledged===true;
    inputs.oxygenFraction.value=inputs.oxygen.valueAsNumber/100;
    inputs.co2Fraction.value=inputs.co2.valueAsNumber/100;
    const validSum=inputs.oxygen.valueAsNumber+inputs.co2.valueAsNumber<=100;
    inputs.co2.setCustomValidity(validSum?'':'Oxygen plus carbon dioxide cannot exceed 100%.');
    refreshFieldMode();saveSettings();
  }
  function rateBounds(row,key) {
    const values=row?.bounds?.[key];return Array.isArray(values)&&values.length===2&&values.every(Number.isFinite)?values:null;
  }
  function makeChart(result,keys,title,units,packageMode) {
    const card=create('article',undefined,'plot-card card');card.append(create('h3',title),create('p',units,'metric-note'));
    const rows=result.rows||[],columns={o2:1,co2:2,ethylene:3};
    if(!rows.length){card.append(create('p','No supported points for this journey.','warning-panel'));return card;}
    const chart=create('div',undefined,'model-chart');card.append(chart);
    function draw() {
      chart.replaceChildren();const activeKeys=keys.filter(key=>visible[key]!==false);
      const width=Math.max(300,(results.clientWidth-48)/2),height=290,left=65,right=20,top=25,bottom=46;
      const maxX=result.params.Test_days,values=rows.flatMap(row=>activeKeys.map(key=>row[columns[key]])).filter(Number.isFinite);
      if(!values.length){chart.append(create('p','Unavailable within the supported conditions.','warning-panel'));return;}
      const upper=Math.max(...values,0.001)*1.1,x=value=>left+value/maxX*(width-left-right),y=value=>height-bottom-value/upper*(height-top-bottom);
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox',`0 0 ${width} ${height}`);svg.setAttribute('role','img');svg.setAttribute('aria-label',`${title}, full selected time window; missing values shown as gaps`);
      function shape(tag,attributes,text){const node=document.createElementNS(svg.namespaceURI,tag);for(const[k,v]of Object.entries(attributes))node.setAttribute(k,v);if(text!==undefined)node.textContent=text;svg.append(node);}
      for(let i=0;i<=4;i++){const value=upper*i/4;shape('line',{x1:left,x2:width-right,y1:y(value),y2:y(value),stroke:'#dde6ec'});shape('text',{x:left-8,y:y(value)+4,'text-anchor':'end',fill:'#526171','font-size':11},format(value));shape('text',{x:x(maxX*i/4),y:height-bottom+20,'text-anchor':'middle',fill:'#526171','font-size':11},format(maxX*i/4));}
      shape('text',{x:width/2,y:height-3,'text-anchor':'middle',fill:'#526171','font-size':12},'Elapsed time · days');
      const colours={o2:'#005caa',co2:'#729225',ethylene:'#b15d10'};
      for(const key of activeKeys){let path='',connected=false;for(const row of rows){const value=row[columns[key]];if(!Number.isFinite(value)){connected=false;continue;}path+=`${connected?'L':'M'}${x(row[0])} ${y(value)} `;connected=true;}shape('path',{d:path,fill:'none',stroke:colours[key],'stroke-width':2.2});}
      chart.append(svg);const legend=create('div',undefined,'chart-legend'),legendStatus=create('p',undefined,'metric-note');
      legendStatus.setAttribute('role','status');legendStatus.setAttribute('aria-live','polite');
      for(const key of keys){const button=create('button',key==='o2'?'O₂':key==='co2'?'CO₂':'C₂H₄','legend-toggle');button.type='button';button.setAttribute('aria-pressed',String(visible[key]!==false));button.style.setProperty('--series-colour',colours[key]);button.addEventListener('click',()=>{if(visible[key]!==false&&activeKeys.length===1){legendStatus.textContent='Keep at least one line visible in this plot.';return;}visible[key]=visible[key]===false;draw();});legend.append(button);}chart.append(legend,legendStatus);
      if(!packageMode)chart.append(create('p','Central rate curve; see numerical bounds and table. Reference ranges are not confidence intervals.','metric-note'));
    }
    draw();return card;
  }
  function render(result) {
    const model=result.model||{},rows=result.rate_rows||[],last=rows.at(-1),packageMode=result.kind==='package';
    results.replaceChildren(create('h2',packageMode?'Exploratory package scenario':'Commodity-specific gas-rate model'),
      create('p',`${model.scope||model.id||'Selected scope'} · ${families[model.family]||model.family||'Scientific model'} · ${model.status||'Evidence status not specified'}`,'model-metadata'));
    if(model.temperature)results.append(create('p',`Temperature range: ${model.temperature.join('–')} °C`,'metric-note'));
    if(packageMode&&model.engineering)results.append(create('p',model.engineering,'model-package-note'));
    if(last)results.append(create('p',`Last sampled conditions: day ${format(last.day)} · ${format(last.temperature)} °C. ${packageMode?'Rates use the simulated package conditions.':'Rates use the entered reference gas conditions.'}`,'metric-note'));
    if(model.family==='range')results.append(create('p','Central curves use the midpoint of the supported reference range as an illustrative scenario, not as measured observations or a newly fitted physiological model. Lower and upper bounds are retained below.','metric-note'));
    const warnings=Array.isArray(result.warnings)?result.warnings:[];
    for(const warning of warnings)results.append(create('p',warning,'warning-panel'));
    if(result.stopped_at!==null&&result.stopped_at!==undefined)results.append(create('p',`Stopped at day ${format(result.stopped_at)}. Later values are unavailable; the selected time window is not compressed.`,'warning-panel'));
    const grid=create('div',undefined,'model-rate-grid');
    for(const[key,title,unit]of[['o2','O₂ consumption','mL O₂ kg⁻¹ h⁻¹'],['co2','CO₂ production','mL CO₂ kg⁻¹ h⁻¹'],['ethylene','Ethylene production','µL C₂H₄ kg⁻¹ h⁻¹'],['rq','Respiratory quotient','dimensionless']]) {
      const card=create('article',undefined,'metric-card'),bounds=rateBounds(last,key);
      card.append(create('h3',`${title} · last sampled conditions`,'metric-label'),create('div',format(last?.[key]),'metric-value'),create('p',unit,'metric-note'));
      if(bounds)card.append(create('p',`Reference bounds: ${format(bounds[0])}–${format(bounds[1])}. Not a confidence interval.`,'metric-note'));
      if(key==='rq')card.append(create('p',`RQ provenance: ${last?.rq_status||'Unavailable'}.`,'metric-note'));
      card.append(cite(model));grid.append(card);
    }
    results.append(grid);
    if(packageMode&&result.rows?.length){
      const state=result.rows.at(-1),summary=create('dl',undefined,'diagnostic-grid');
      for(const[label,value]of[[`Last supported package state · day ${format(state[0])}`,'Not an equilibrium claim'],['O₂',`${format(state[1])} %`],['CO₂',`${format(state[2])} %`],['C₂H₄',`${format(state[3])} ppm`]]){const item=create('div');item.append(create('dt',label),create('dd',value));summary.append(item);}
      if(Number.isFinite(last?.headspace_l)){
        const item=create('div');
        item.append(create('dt','Last free headspace'),create('dd',format(last.headspace_l)+' L'));
        summary.append(item);
      }
      results.append(summary);
    }
    if(last?.reason)results.append(create('p',last.reason,'metric-note'));
    const plots=create('div',undefined,'plots');plots.append(makeChart(result,['o2','co2'],packageMode?'O₂ and CO₂ concentrations':'O₂ consumption and CO₂ production',packageMode?'Concentration · %':'mL gas kg⁻¹ h⁻¹',packageMode),
      makeChart(result,['ethylene'],packageMode?'Ethylene concentration':'Ethylene production',packageMode?'C₂H₄ · ppm':'µL C₂H₄ kg⁻¹ h⁻¹',packageMode));results.append(plots);
    if(last&&['assumed','user-defined'].includes(last.rq_status)&&Number.isFinite(last.co2)){
      const sensitivity=create('details');sensitivity.append(create('summary','Illustrative aerobic RQ sensitivity'));
      for(const rq of [0.8,1,1.2])sensitivity.append(create('p',`RQ ${rq}: derived O₂ ${format(last.co2/rq)} mL kg⁻¹ h⁻¹, holding CO₂ fixed.`,'metric-note'));results.append(sensitivity);
    }
    const details=create('details',undefined,'model-chart-table'),table=create('table'),thead=create('thead'),head=create('tr');
    details.append(create('summary','Accessible sampled rate values and validity'));
    for(const label of ['Day','Temperature (°C)','O₂ (mL/kg/h)','CO₂ (mL/kg/h)','C₂H₄ (µL/kg/h)','RQ','Status']){const th=create('th',label);th.scope='col';head.append(th);}thead.append(head);table.append(thead);
    const body=create('tbody'),stride=Math.max(1,Math.floor(rows.length/50));
    rows.forEach((row,index)=>{if(index%stride!==0&&index!==rows.length-1)return;const tr=create('tr');for(const value of [row.day,row.temperature,row.o2,row.co2,row.ethylene,row.rq,row.status||row.reason||'Unavailable'])tr.append(create('td',typeof value==='number'?format(value):value??'Unavailable'));body.append(tr);});table.append(body);details.append(table);results.append(details,cite(model));
  }
  function csvCell(value) {
    if(value===null||value===undefined)return '';
    if(typeof value==='number')return Number.isFinite(value)?String(value):'';
    let text=String(value);if(/^[=+\-@\t\r]/.test(text))text="'"+text;
    return /[",\r\n]/.test(text)?`"${text.replace(/"/g,'""')}"`:text;
  }
  function csv(result) {
    const model=result.model||{},source=sourceURL(model)||'',packageRows=new Map((result.rows||[]).map(row=>[row[0],row]));
    const header=['commodity','model_id','model_version','scope','stage','source','scenario','time_days','time_hours','temperature_c',
      'o2_ml_kg_h','co2_ml_kg_h','ethylene_ul_kg_h','rq','rq_provenance',
      'o2_low','o2_high','co2_low','co2_high','ethylene_low','ethylene_high',
      'package_o2_percent','package_co2_percent','package_ethylene_ppm','validity','limitations','headspace_l','film','headspace_mode','nitrogen_film_ratio','pressure_kpa','package_basis',...Object.keys(filmFields)];
    const lines=[header.join(',')];
    for(const row of result.rate_rows||[]){const values=result.kind==='package'?packageRows.get(row.day):null,oxygen=rateBounds(row,'o2'),co2=rateBounds(row,'co2'),ethylene=rateBounds(row,'ethylene');
      const disclosures=[model.limitations,model.engineering].filter(Boolean).join(' ');
      lines.push([result.params?.Commodity,model.id,model.version,model.scope,result.params?.Stage,source,result.kind,row.day,row.day*24,row.temperature,
        row.o2,row.co2,row.ethylene,row.rq,row.rq_status,...(oxygen||[null,null]),...(co2||[null,null]),...(ethylene||[null,null]),
        values?.[1],values?.[2],values?.[3],row.status,[row.reason,disclosures].filter(Boolean).join(' '),
        row.headspace_l,result.params?.FilmMaterial,result.params?.HeadspaceMode,result.params?.NitrogenFilmPermeabilityRatio,model.package_balance_basis?.pressure_kpa,result.params?.PackageBasis??'study',...Object.keys(filmFields).map(key=>result.params?.[key])].map(csvCell).join(','));
    }return lines.join('\n');
  }
  function copy(result) {
    const model=result.model||{},last=result.rate_rows?.at(-1);
    return [`${model.scope||model.id} · ${result.kind==='package'?'exploratory package scenario':'gas-rate model'}`,
      `Model: ${model.id} · version ${model.version}`,`O₂: ${format(last?.o2)} mL/kg/h`,
      `CO₂: ${format(last?.co2)} mL/kg/h`,`C₂H₄: ${format(last?.ethylene)} µL/kg/h`,
      `RQ: ${format(last?.rq)} (${last?.rq_status||'Unavailable'})`,`Source: ${sourceURL(model)||'Unavailable'}`,
      ...(result.kind==='package'&&model.engineering?[`Package basis: ${model.engineering}`]:[]),
      ...(result.warnings||[])].join('\n');
  }
  return {setCommodity,collect,isModel,restore,render,csv,copy,reset(){active=null;settings.clear();setCommodity('avocado');}};
};
