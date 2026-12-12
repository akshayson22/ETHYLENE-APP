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
  function advance(state,rates,massKg,headspaceL,temperatureC,diameterUm,perforations,seconds=1) {
    const current=gasValues(state,'state',true),biological=gasValues(rates,'rates');
    const mass=number(massKg,'produce mass',Infinity,true),volume=number(headspaceL,'free headspace',Infinity,true);
    const temperature=number(temperatureC,'temperature',30),diameter=number(diameterUm,'perforation diameter',900),count=number(perforations,'perforation count',200);
    if(!Number.isInteger(count))throw new RangeError('Perforation count must be an integer.');
    const dt=number(seconds,'step seconds',1,true)/3600,t=transport(temperature,diameter,count);
    return gasValues({
      o2:current.o2+(-mass*biological.o2+t.o2*(OUTSIDE.o2-current.o2))*dt/(1000*volume),
      co2:current.co2+(mass*biological.co2+t.co2*(OUTSIDE.co2-current.co2))*dt/(1000*volume),
      ethylene:current.ethylene+(mass*biological.ethylene/volume+t.ethylene*(OUTSIDE.ethylene-current.ethylene)/(1000*volume))*dt
    },'result',true);
  }
  function rqFromRates(oxygen,co2) {number(oxygen,'oxygen rate');number(co2,'carbon dioxide rate');return oxygen===0?null:number(co2/oxygen,'calculated RQ');}
  function oxygenFromCo2(co2,rq) {return number(number(co2,'carbon dioxide rate')/number(rq,'RQ',Infinity,true),'derived oxygen rate');}
  function co2FromOxygen(oxygen,rq) {return number(number(oxygen,'oxygen rate')*number(rq,'RQ',Infinity,true),'derived carbon dioxide rate');}
  const api={advance,rqFromRates,oxygenFromCo2,co2FromOxygen,
    cm3DayToMlHour:value=>number(value,'daily gas rate')/24,
    cm3EthyleneDayToUlHour:value=>number(number(value,'daily ethylene rate')*(1000/24),'hourly ethylene rate')};
  if(typeof module!=='undefined')module.exports=api;else root.PackageBalance=api;
})(globalThis);
