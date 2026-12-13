/* New-commodity engineering step only. No biological/scavenger assumptions. */
"use strict";
(function(root) {
  const OUTSIDE=Object.freeze({o2:0.209,co2:0.0004,ethylene:0});

  function number(value,label,maximum=Infinity,positive=false) {
    if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>maximum||(positive&&value<=0))throw new RangeError(`Invalid ${label}.`);
    return value;
  }
  function gasValues(values,label,fractions=false) {
    if(!values||typeof values!=='object'||!Object.keys(OUTSIDE).every(key=>key in values))throw new RangeError(`Invalid ${label}: require o2, co2 and ethylene.`);
    const result={};
    for(const key of Object.keys(OUTSIDE))result[key]=number(values[key],`${label} ${key}`,fractions&&key!=='ethylene'?1:Infinity);
    if(fractions&&result.o2+result.co2>1)throw new RangeError('Oxygen and carbon dioxide fractions exceed one.');
    return result;
  }
  function transport(temperature,diameterUm,perforations) {
    if(diameterUm===0||perforations===0)return {o2:0,co2:0,ethylene:0};
    const kelvin=temperature+273.15,diameter=diameterUm/10000,area=0.78539816339*diameter**2;
    const oxygen=perforations*(kelvin**1.724*1.00909e-5/diameter)*area*3600;
    const ethylene=perforations*(0.04*7.2+2.4382e-6*kelvin**1.81/(7.2**0.05*0.003**0.25*diameter**0.8))*area*3600;
    return {o2:oxygen,co2:3*oxygen,ethylene};
  }
  function advanceWithConductance(state,rates,massKg,headspaceL,temperatureC,conductance,seconds=1) {
    const current=gasValues(state,'state',true),biological=gasValues(rates,'rates');
    const mass=number(massKg,'produce mass',Infinity,true),volume=number(headspaceL,'free headspace',Infinity,true);
    number(temperatureC,'temperature',30);
    if(!conductance||typeof conductance!=='object'||!Object.keys(OUTSIDE).every(key=>key in conductance))throw new RangeError('Invalid transport conductance.');
    const t=Object.fromEntries(Object.keys(OUTSIDE).map(key=>[key,number(conductance[key],`${key} conductance`)]));
    const dt=number(seconds,'step seconds',1,true)/3600;
    return gasValues({
      o2:current.o2+(-mass*biological.o2+t.o2*(OUTSIDE.o2-current.o2))*dt/(1000*volume),
      co2:current.co2+(mass*biological.co2+t.co2*(OUTSIDE.co2-current.co2))*dt/(1000*volume),
      ethylene:current.ethylene+(mass*biological.ethylene/volume+t.ethylene*(OUTSIDE.ethylene-current.ethylene)/(1000*volume))*dt
    },'result',true);
  }
  function advance(state,rates,massKg,headspaceL,temperatureC,diameterUm,perforations,seconds=1) {
    const temperature=number(temperatureC,'temperature',30),diameter=number(diameterUm,'perforation diameter',900),count=number(perforations,'perforation count',200);
    if(!Number.isInteger(count))throw new RangeError('Perforation count must be an integer.');
    return advanceWithConductance(state,rates,massKg,headspaceL,temperature,transport(temperature,diameter,count),seconds);
  }
  function filmConductance(transportData,material) {
    if(!transportData||typeof transportData!=='object'||typeof material!=='string')throw new RangeError('Invalid published film transport selection.');
    const config=transportData.materials?.[material];if(!config)throw new RangeError('Select a supported published film material.');
    const area=number(transportData.effective_area_m2,'effective film area',Infinity,true);
    const thickness=number(config.thickness_mm,'film thickness',Infinity,true);
    if(!config.permeability_cm3_mm_m2_day_atm||typeof config.permeability_cm3_mm_m2_day_atm!=='object')throw new RangeError('Published film coefficients are incomplete.');
    return Object.fromEntries(Object.keys(OUTSIDE).map(key=>{
      // Permit zero to model an impermeable film or isolate hole transport;
      // negative and non-finite coefficients are still rejected.
      const q=number(config.permeability_cm3_mm_m2_day_atm[key],`${material} ${key} permeability`);
      return [key,q*area/thickness/24*number(transportData.pressure_atm??1,"film pressure",Infinity,true)];
    }));
  }
  function advanceWithFilm(state,rates,massKg,headspaceL,temperatureC,diameterUm,perforations,transportData,material,seconds=1) {
    const temperature=number(temperatureC,'temperature',30),diameter=number(diameterUm,'perforation diameter',900),count=number(perforations,'perforation count',200);
    if(!Number.isInteger(count))throw new RangeError('Perforation count must be an integer.');
    const conductance=filmConductance(transportData,material);
    if(diameter&&count){
      const anchor=number(transportData.temperature_anchor_c,'transport temperature',30),d=diameter/10000;
      const area=Math.PI*d*d/4,epsilon=d*.5,thickness=transportData.materials[material].thickness_mm/10;
      if(!transportData.perforation_diffusivity_cm2_day||typeof transportData.perforation_diffusivity_cm2_day!=='object')throw new RangeError('Published perforation coefficients are incomplete.');
      for(const key of Object.keys(OUTSIDE)){
        const diffusion=number(transportData.perforation_diffusivity_cm2_day[key],`${key} hole diffusivity`,Infinity,true);
        conductance[key]+=count*diffusion*area/(thickness+epsilon)/24;
      }
    }
    return advanceWithConductance(state,rates,massKg,headspaceL,temperature,conductance,seconds);
  }
  function advanceWithVariableHeadspace(state,rates,massKg,headspaceL,temperatureC,diameterUm,perforations,transportData,material,nitrogenFilmRatioOfOxygen,seconds=1,pressureBalanced=false) {
    const current=gasValues(state,'state',true),biological=gasValues(rates,'rates');
    const mass=number(massKg,'produce mass',Infinity,true),volume=number(headspaceL,'free headspace',Infinity,true);
    const temperature=number(temperatureC,'temperature',30),nitrogenFilmRatio=number(nitrogenFilmRatioOfOxygen,'nitrogen-to-oxygen film permeability ratio',5);
    const diameter=number(diameterUm,'perforation diameter',900),count=number(perforations,'perforation count',200);
    if(!Number.isInteger(count))throw new RangeError('Perforation count must be an integer.');
    const dt=number(seconds,'step seconds',1,true)/3600,conductance=filmConductance(transportData,material);
    conductance.nitrogen=conductance.o2*nitrogenFilmRatio;
    if(diameter&&count){
      const d=diameter/10000,area=Math.PI*d*d/4,epsilon=d*.5;
      const thickness=number(transportData.materials[material].thickness_mm,'film thickness',Infinity,true)/10;
      const diffusivity=transportData.perforation_diffusivity_cm2_day;
      for(const key of Object.keys(OUTSIDE)){
        const diffusion=number(diffusivity?.[key],`${key} hole diffusivity`,Infinity,true);
        conductance[key]+=count*diffusion*area/(thickness+epsilon)/24;
      }
      const nitrogenDiffusion=number(diffusivity?.nitrogen,'nitrogen hole diffusivity',Infinity,true);
      conductance.nitrogen+=count*nitrogenDiffusion*area/(thickness+epsilon)/24;
    }
    const outside={o2:OUTSIDE.o2,co2:OUTSIDE.co2,ethylene:OUTSIDE.ethylene,nitrogen:1-OUTSIDE.o2-OUTSIDE.co2};
    const fractions={o2:current.o2,co2:current.co2,ethylene:current.ethylene*1e-6,
      nitrogen:1-current.o2-current.co2-current.ethylene*1e-6};
    const amounts={};for(const[key,value]of Object.entries(fractions))amounts[key]=value*volume*1000;
    amounts.o2-=mass*biological.o2*dt;
    amounts.co2+=mass*biological.co2*dt;
    amounts.ethylene+=mass*biological.ethylene*dt/1000;
    for(const[key,value]of Object.entries(conductance))amounts[key]+=value*(outside[key]-fractions[key])*dt;
    if(Object.values(amounts).some(value=>!Number.isFinite(value)||value<0))throw new RangeError('Package gas inventory became negative or nonfinite; no value was substituted.');
    if(pressureBalanced&&diameter&&count){
      const exchangeMl=volume*1000-Object.values(amounts).reduce((sum,value)=>sum+value,0);
      const donor=exchangeMl>0?outside:fractions;
      for(const [gas,fraction] of Object.entries(donor))amounts[gas]+=exchangeMl*fraction;
      if(Object.values(amounts).some(value=>value<0))throw new RangeError('Pressure balancing exhausted a gas inventory.');
    }
    const total=Object.values(amounts).reduce((sum,value)=>sum+value,0);
    if(!Number.isFinite(total)||total<=0)throw new RangeError('Package headspace volume became invalid.');
    const nextVolume=total/1000;
    const result=gasValues({o2:amounts.o2/total,co2:amounts.co2/total,
      ethylene:amounts.ethylene/nextVolume*1000},'result',true);
    return {...result,headspace_l:nextVolume};
  }
  function rqFromRates(oxygen,co2) {number(oxygen,'oxygen rate');number(co2,'carbon dioxide rate');return oxygen===0?null:number(co2/oxygen,'calculated RQ');}
  function oxygenFromCo2(co2,rq) {return number(number(co2,'carbon dioxide rate')/number(rq,'RQ',Infinity,true),'derived oxygen rate');}
  function co2FromOxygen(oxygen,rq) {return number(number(oxygen,'oxygen rate')*number(rq,'RQ',Infinity,true),'derived carbon dioxide rate');}
  const api={advance,advanceWithFilm,advanceWithVariableHeadspace,filmConductance,rqFromRates,oxygenFromCo2,co2FromOxygen,
    cm3DayToMlHour:value=>number(value,'daily gas rate')/24,
    cm3EthyleneDayToUlHour:value=>number(number(value,'daily ethylene rate')*(1000/24),'hourly ethylene rate')};
  if(typeof module!=='undefined')module.exports=api;else root.PackageBalance=api;
})(globalThis);
