/* Scientific whitelist. The registry is local release data, never caller expressions. */
"use strict";
(function(root) {
  const native=typeof module!=='undefined';
  const published=native?require('./published-models.js'):root.PublishedModels;
  const balance=native?require('./package-balance.js'):root.PackageBalance;
  const interpolation=native?require('./temperature-interpolation.js'):root.TemperatureInterpolation;
  const editing=native?require('./profile-editing.js'):root.ProfileEditing;
  let registry=native?require('../commodity-models.json'):null;
  let catalog=native?require('../commodities.json'):null;
  function configure(trustedRegistry,trustedCatalog){registry=trustedRegistry;catalog=trustedCatalog;}
  function modelFor(id) {
    if(typeof id!=='string'||!registry||!Object.hasOwn(registry.models,id))throw Error('Unknown commodity identifier.');
    return registry.models[id];
  }
  function finite(value,name){if(typeof value!=='number'||!Number.isFinite(value))throw Error(`${name} must be finite.`);return value;}
  function boundedRate(rows,t) {
    if(!rows?.length||t<rows[0][0]||t>rows.at(-1)[0])throw Error('Temperature is outside the finite published rate evidence.');
    const exact=rows.find(row=>Math.abs(row[0]-t)<1e-9);if(exact)return exact.slice(1);
    for(let i=1;i<rows.length;i++){const a=rows[i-1],b=rows[i];if(a[0]<t&&t<b[0]){const f=(t-a[0])/(b[0]-a[0]);return [1,2].map(j=>a[j]+f*(b[j]-a[j]));}}
    throw Error('No compatible finite rate evidence.');
  }
  function evaluateRate(id,t,context={}) {
    const model=modelFor(id),family=model.family;
    const {oxygen=.209,co2=.0004,rq:inputRQ=1,rq_provenance:inputRQProvenance,
      stage=null,density=null,elapsed_h=0,experimental=false,package_mode=false}=context;
    if(typeof experimental!=='boolean'||typeof package_mode!=='boolean')throw Error('Scenario permissions must be explicit booleans.');
    for(const[v,name]of[[t,'Temperature'],[oxygen,'Oxygen'],[co2,'CO₂'],[elapsed_h,'Elapsed hours']])finite(v,name);
    if(oxygen<0||co2<0||oxygen+co2>1||elapsed_h<0)throw Error('Gas fractions and elapsed time are invalid.');
    if(family==='legacy'&&experimental&&package_mode){
      if(t<0||t>30)throw Error('Avocado temperature must be 0–30 °C.');
      const raw=(native?require('./simulation-worker.js'):root).productionRates(t,oxygen);
      const rates={o2:raw.oxygen_consumption_ml_kg_h,co2:raw.respiration_co2_ml_kg_h,ethylene:raw.ethylene_production_ul_kg_h};
      return {...rates,rq:.85,rq_status:'published',bounds:Object.fromEntries(Object.entries(rates).map(([k,v])=>[k,[v,v]]))};
    }
    if(['reference','legacy'].includes(family))throw Error('Use the reference explorer or original avocado solver for this commodity.');
    if(t<model.temperature[0]||t>model.temperature[1])throw Error(`Supported temperature: ${model.temperature[0]}–${model.temperature[1]} °C.`);
    const inAir=oxygen>=.20&&oxygen<=.21&&co2>=0&&co2<=.001;
    let rates,bounds,rq=inputRQ,rqStatus;
    if(family==='range') {
      if(!inAir){
        const screening=package_mode?(model.package_screening||registry.package_screening_defaults?.range):null;
        const oxygenBounds=screening?.oxygen,co2Bounds=screening?.carbon_dioxide;
        if(!package_mode||!experimental||!oxygenBounds||!co2Bounds||oxygen<oxygenBounds[0]||oxygen>oxygenBounds[1]||co2<co2Bounds[0]||co2>co2Bounds[1])
          throw Error('Range-based package scenario reached its configured gas-screening boundary; air-reference rates do not supply a gas-response equation.');
      }
      if(finite(rq,'RQ')<=0)throw Error('RQ must be positive.');
      const data=catalog.commodities.find(item=>item.id===id);
      const carbon=boundedRate(data.respiration,t),ethylene=boundedRate(data.ethylene,t);
      bounds={o2:carbon.map(value=>value/rq),co2:carbon,ethylene};
      rates=Object.fromEntries(Object.entries(bounds).map(([key,values])=>[key,(values[0]+values[1])/2]));
      rqStatus=inputRQProvenance??(Object.hasOwn(context,'rq')?'user-defined':'assumed');
      if(!['assumed','user-defined'].includes(rqStatus))throw Error('Range-model RQ provenance must be assumed or user-defined.');
      if(rqStatus==='assumed'&&rq!==1)throw Error('The assumed range-model RQ is fixed at 1.0; label entered values user-defined.');
    }else {
      if(family==='pear_static') {
        if(!inAir){
          const screening=package_mode?model.package_screening:null,oxygenBounds=screening?.oxygen,co2Bounds=screening?.carbon_dioxide;
          if(!package_mode||!experimental||!oxygenBounds||!co2Bounds||oxygen<oxygenBounds[0]||oxygen>oxygenBounds[1]||co2<co2Bounds[0]||co2>co2Bounds[1])
            throw Error('Conference pear static rates are restricted to nominal air and the selected package screening limits.');
        }
        if(stage==='harvest'&&Math.abs(t-18)>1e-8)throw Error('Harvest-stage pear ethylene is supported at 18 °C in air only.');
      }else if(!inAir) {
        if(!experimental)throw Error('Alternate-gas predictions require an explicitly acknowledged exploratory scenario.');
        const screening=package_mode?model.package_screening:null;
        const oxygenBounds=screening?.oxygen??model.screening_o2,co2Bounds=screening?.carbon_dioxide??model.screening_co2;
        if(!oxygenBounds||!co2Bounds||oxygen<oxygenBounds[0]||oxygen>oxygenBounds[1]||co2<co2Bounds[0]||co2>co2Bounds[1])throw Error('Exploratory gas-screening boundary reached; these limits are not published calibration endpoints.');
      }
      if(!package_mode&&elapsed_h>(model.max_package_hours??Infinity)+1e-9)throw Error(`Elapsed time exceeds the ${model.max_package_hours}-hour rate-study window; shorten the journey. No physiological aging model is available.`);
      if(package_mode&&elapsed_h>(model.package_validation_hours??Infinity)+1e-9)throw Error(`Elapsed time exceeds the ${model.package_validation_hours}-hour published package-use window.`);
      rates=published.evaluatePublished(model,t,oxygen,co2,stage,density);
      bounds=Object.fromEntries(Object.entries(rates).map(([key,value])=>[key,[value,value]]));
      rq=rates.o2>0?rates.co2/rates.o2:null;rqStatus=rq===null?'unavailable':'calculated';
    }
    if(Object.values(rates).some(value=>!Number.isFinite(value)||value<0))throw Error('Nonphysical gas rate; no result substituted.');
    return {...rates,rq,rq_status:rqStatus,bounds};
  }
  function resolveTransport(model,params){
    const film=registry.package_transports?.[model.package_transport_key],material=params.FilmMaterial;
    if(params.PackageBasis!=='shared'||!['HDPE','Other'].includes(material))return film;
    const [area,thickness,o2,co2,ethylene]=['FilmArea','ThicknessMM','OxygenP','CarbonP','EthyleneP'].map(key=>finite(params[key],key));
    if(Math.min(area,thickness,o2,co2,ethylene)<=0)throw Error('Supply positive area, thickness and all permeabilities.');
    return {...film,effective_area_m2:area,source_table:'User film inputs; shared avocado perforation equations',
      materials:{[material]:{thickness_mm:thickness,permeability_cm3_mm_m2_day_atm:{o2,co2,ethylene}}}};
  }
  function validateCase(params) {
    if(['ModelCoefficients','Registry','Capability','package_model'].some(key=>Object.hasOwn(params,key)))throw Error('Scientific coefficients and capabilities are server-owned.');
    let model=modelFor(params.Commodity),mode=params.ScenarioMode??'rates';
    if(!['study','shared'].includes(params.PackageBasis??'study'))throw Error('Invalid packaging basis.');
    if(params.PackageBasis==='shared'){
      if(!['legacy','mmu_arrhenius','pear_static'].includes(model.family)||mode!=='exploratory'||Object.hasOwn(params,'HeadspaceMode'))
        throw Error('Shared transport requires a complete model and fixed headspace.');
      model={...model,package:'exploratory',package_transport_key:'feijoa_map_12c'};
    }
    if(Object.hasOwn(params,'HeadspaceMode')&&(params.Commodity!=='banana'||mode!=='exploratory'))throw Error('Headspace mode requires a banana package.');
    if(model.family==='reference'||(model.family==='legacy'&&params.PackageBasis!=='shared'))throw Error('This is not an enabled complete-rate model.');
    if(!['rates','exploratory'].includes(mode))throw Error('Unknown scenario mode.');
    if(!(finite(params.Wp,'Produce mass')>0&&params.Wp<=6))throw Error('Produce mass must be positive and at most 6 kg.');
    if(!(finite(params.Test_days,'Duration')>=1/86400&&params.Test_days<=15))throw Error('Duration must be between one second and 15 days.');
    if(!(finite(params.StorageTemperature,'Temperature')>=0&&params.StorageTemperature<=30))throw Error('The freeform scenario supports 0–30 °C.');
    if(params.ModelId!==undefined&&params.ModelId!==params.Commodity)throw Error('Model ID cannot override the selected commodity.');
    const o=finite(params.OxygenFraction??.209,'Oxygen'),c=finite(params.CO2Fraction??.0004,'CO₂');
    if(o<0||c<0||o+c>1)throw Error('Invalid gas fractions.');
    if(model.family==='range'){
      const rq=finite(params.RQ??1,'RQ'),provenance=params.RQProvenance??(Object.hasOwn(params,'RQ')?'user-defined':'assumed');
      if(rq<=0)throw Error('RQ must be positive.');
      if(!['assumed','user-defined'].includes(provenance))throw Error('Range-model RQ provenance must be assumed or user-defined.');
      if(provenance==='assumed'&&rq!==1)throw Error('The assumed range-model RQ is fixed at 1.0; label entered values user-defined.');
    }
    if(model.family==='pear_static'){
      if(!Object.hasOwn(model.params.stages,params.Stage??''))throw Error('Select the published pear storage stage.');
      if(finite(params.Density,'Measured tissue density')<=0)throw Error('Measured tissue density is required in kg/m³.');
    }
    if(mode==='exploratory') {
      if(model.package!=='exploratory'||params.EngineeringAcknowledged!==true)throw Error('Acknowledge the exploratory engineering assumptions before running a package scenario.');
      if(!(finite(params.FreeHeadspaceL,'Free headspace')>=.1&&params.FreeHeadspaceL<=10000))throw Error('Enter measured free headspace from 0.1 to 10000 L; no fruit density is assumed.');
      if((params.mryan??0)!==0)throw Error('Scavenger calibration is not established for new commodity scenarios.');
      const diameter=finite(params.Perforationdiamicron,'Perforation diameter'),count=finite(params.NumberofPerfo,'Perforations');
      if(diameter<0||diameter>900||count<0||count>200||!Number.isInteger(count))throw Error('Invalid perforation geometry.');
      const transportKey=model.package_transport_key;
      if(transportKey){const transport=resolveTransport(model,params),material=params.FilmMaterial??'PP';if(!transport||!Object.hasOwn(transport.materials,material))throw Error('Select PP or LDPE for this published package-transport model.');
        if(transport.variable_headspace){
          if(!Object.hasOwn(params,'HeadspaceMode'))params.HeadspaceMode='vented';
          if(!['vented','flexible'].includes(params.HeadspaceMode))throw Error('Invalid headspace mode.');
          const defaults=transport.nitrogen_film_permeability_ratio_of_oxygen||{},ratio=finite(params.NitrogenFilmPermeabilityRatio??defaults[material],'Nitrogen-to-oxygen film permeability ratio');if(ratio<0||ratio>5)throw Error('Nitrogen-to-oxygen film permeability ratio must be from 0 to 5.');params.NitrogenFilmPermeabilityRatio=ratio;if(Object.hasOwn(params,'NitrogenPermeabilityRatio'))throw Error('Reload the page: the nitrogen film control has been updated.');}
        else if(Object.hasOwn(params,'NitrogenFilmPermeabilityRatio')||Object.hasOwn(params,'NitrogenPermeabilityRatio'))throw Error('Nitrogen film permeability is used only by the variable-headspace package model.');}
      else if(Object.hasOwn(params,'FilmMaterial'))throw Error('Film material is available only for models with published film coefficients.');
      else if(Object.hasOwn(params,'NitrogenFilmPermeabilityRatio')||Object.hasOwn(params,'NitrogenPermeabilityRatio'))throw Error('Nitrogen film permeability is available only for the variable-headspace package model.');
    }
    if(!['linear','smooth'].includes(params.TemperatureInterpolation??'linear'))throw Error('Unsupported temperature interpolation.');
    if(params.TemperatureProfile!==undefined)editing.validate(params.TemperatureProfile,params.Test_days);
    return model;
  }
  function simulate(params) {
    const model=validateCase(params),isPackage=params.ScenarioMode==='exploratory';
    const profile=params.TemperatureProfile??[{day:0,temperature:params.StorageTemperature},{day:params.Test_days,temperature:params.StorageTemperature}];
    const curve=interpolation.prepare(profile,params.TemperatureInterpolation??'linear');
    const steps=Math.floor(params.Test_days*86400),sampleCount=Math.min(1000,steps+1);
    const indices=[...new Set([...Array.from({length:sampleCount},(_,i)=>Math.floor(i*steps/(sampleCount-1))),...(!isPackage?profile.map(point=>point.day*86400):[])])].sort((a,b)=>a-b);
    let state={o2:params.OxygenFraction??.209,co2:params.CO2Fraction??.0004,ethylene:0};
    const activeTransport=model.package_transport_key?resolveTransport(model,params):null;
    if(isPackage&&activeTransport?.variable_headspace)state.headspace_l=params.FreeHeadspaceL;
    let rows=[],rateRows=[],valid=true,stoppedAt=null,sample=0,lastRates=null,previous=null;
    const warnings=new Set(),minimum=[Infinity,Infinity,Infinity],maximum=[-Infinity,-Infinity,-Infinity],auc=[0,0,0],extrema=new Map();
    const rqProvenance=params.RQProvenance??(Object.hasOwn(params,'RQ')?'user-defined':'assumed');
    const context=(day)=>({oxygen:state.o2,co2:state.co2,rq:params.RQ??1,rq_provenance:rqProvenance,
      stage:params.Stage,density:params.Density,elapsed_h:day*24,experimental:isPackage,package_mode:isPackage});
    const iterations=isPackage?steps+1:indices.length;
    for(let iteration=0;iteration<iterations;iteration++) {
      const index=isPackage?iteration:indices[iteration],day=index/86400,t=curve.at(day);
      let rates=null,error=null;
      try{rates=evaluateRate(params.Commodity,t,context(day));}
      catch(exc){error=exc.message;valid=false;warnings.add(error);if(isPackage)stoppedAt=day;}
      const row=isPackage?[day,state.o2*100,state.co2*100,state.ethylene]:[day,...['o2','co2','ethylene'].map(key=>rates?.[key]??null)];
      const detail={day,temperature:t,...(rates??{o2:null,co2:null,ethylene:null,rq:null,rq_status:'unavailable',bounds:{}}),status:error?'invalid':'valid',reason:error??'',...(isPackage?{headspace_l:state.headspace_l??params.FreeHeadspaceL}:{})};
      if(!isPackage||index===indices[sample]||error){rows.push(row);rateRows.push(detail);sample=Math.min(sample+1,indices.length-1);}
      if(error&&isPackage)break;
      if(isPackage){
        const values=row.slice(1);
        values.forEach((value,j)=>{if(value<minimum[j]){minimum[j]=value;extrema.set(`${j}min`,[row,detail]);}if(value>maximum[j]){maximum[j]=value;extrema.set(`${j}max`,[row,detail]);}if(previous)auc[j]+=(previous[j]+value)/7200;});
        previous=values;lastRates=rates;
        if(index<steps){
          try{
            const transportKey=model.package_transport_key,transportData=activeTransport;
            const next=transportData?.variable_headspace
              ?balance.advanceWithVariableHeadspace(state,rates,params.Wp,state.headspace_l,t,params.Perforationdiamicron,params.NumberofPerfo,transportData,params.FilmMaterial??'PP',params.NitrogenFilmPermeabilityRatio,1,params.HeadspaceMode==='vented')
              :transportKey
                ?balance.advanceWithFilm(state,rates,params.Wp,params.FreeHeadspaceL,t,params.Perforationdiamicron,params.NumberofPerfo,transportData,params.FilmMaterial??'PP')
                :balance.advance(state,rates,params.Wp,params.FreeHeadspaceL,t,params.Perforationdiamicron,params.NumberofPerfo);
            evaluateRate(params.Commodity,t,{...context((index+1)/86400),oxygen:next.o2,co2:next.co2,experimental:true,package_mode:true});state=next;
          }
          catch(exc){valid=false;stoppedAt=(index+1)/86400;warnings.add(exc.message);if(rows.at(-1)[0]!==day){rows.push(row);rateRows.push(detail);}break;}
        }
      }
    }
    if(isPackage){
      const merged=new Map(rows.map((row,i)=>[row[0],[row,rateRows[i]]]));
      for(const [key,pair] of extrema){
        const column=Number(key[0])+1;
        if(!rows.some(row=>Math.abs(row[column]-pair[0][column])<=1e-8))merged.set(pair[0][0],pair);
      }
      const pairs=[...merged.values()].sort((a,b)=>a[0][0]-b[0][0]);
      rows=pairs.map(pair=>pair[0]);rateRows=pairs.map(pair=>pair[1]);
    }
    const metadata={...structuredClone(model),id:params.Commodity,version:registry.version,name:catalog.commodities.find(item=>item.id===params.Commodity).name};
    if(model.family==='range'){metadata.limitations='Lower/upper source ranges are not replicates or confidence intervals. Point curves are exploratory range midpoints. RQ=1 is assumed unless edited; derived O₂ is not measured. No ripening or aging kinetics; no modified-atmosphere evidence.';metadata.native_units='CO₂ mL/kg/h; ethylene µL/kg/h; O₂ derived on an equivalent gas-volume basis using explicit RQ.';}
    if(isPackage){
      metadata.package_balance_basis=structuredClone(registry.package_balance_basis);
      if(model.package_transport_key)metadata.package_transport=structuredClone(activeTransport);
      else if(model.family==='range')metadata.engineering=`${registry.package_balance_basis.notice} Package gases use bounded air-reference rate midpoints held constant with gas composition; the reference data contain no gas-response equation. The configured oxygen/carbon-dioxide screening limits stop the run; these are not calibration limits. Perforation-only transfer and fixed biology are engineering assumptions; scavenger is disabled.`;
      else if(model.family==='pear_static')metadata.engineering=`${registry.package_balance_basis.notice} Stage-specific Conference pear static rates are used in an exploratory perforation-only package balance. The run stops at the source-scoped near-air gas limits; this is not the paper's full dynamic enzyme or package-validated model. Scavenger is disabled.`;
      else metadata.engineering=`${registry.package_balance_basis.notice} Scavenger is disabled; source-package validation is not claimed.`;
      if(model.package_transport_key){
        const transport=metadata.package_transport;
        const basis=metadata.package_balance_basis;
        basis.pressure_kpa=transport.pressure_atm*101.325;
        basis.notice='Film transfer assumes 0.74 atm and 12 °C coefficients; hole exchange and biological rates follow the temperature profile.';
        if(transport.variable_headspace){
          const method=params.HeadspaceMode==='vented'&&params.NumberofPerfo&&params.Perforationdiamicron
            ?'Pressure-balanced bulk flow through open perforations.':'Flexible headspace without bulk flow.';
          metadata.engineering=[basis.notice,method,transport.nitrogen_note].join(' ');
        }
        else metadata.engineering=basis.notice+' Fixed nominal headspace; '+(params.FilmMaterial??'PP')+' film and perforation transfer.';
      }
    }
    return {kind:isPackage?'package':'rates',valid,model:metadata,params:structuredClone(params),rows,rate_rows:rateRows,warnings:[...warnings].sort(),stopped_at:stoppedAt,
      summary:{steps:!isPackage||valid?steps:Math.floor(stoppedAt*86400),end_rates:lastRates,minimum:isPackage?minimum.map(value=>Number.isFinite(value)?value:null):null,maximum:isPackage?maximum.map(value=>Number.isFinite(value)?value:null):null,auc_hours:isPackage?auc:null,end_headspace_l:isPackage?(state.headspace_l??params.FreeHeadspaceL):null}};
  }
  const api={configure,modelFor,evaluateRate,validateCase,simulate};
  if(native)module.exports=api;else root.CommodityModels=api;
})(globalThis);
