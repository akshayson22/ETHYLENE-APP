/* Reference air rates, not package kinetics. Missing evidence is never zero. */
"use strict";
(function(root) {
  const editing=typeof module!=='undefined'?require('./profile-editing.js'):root.ProfileEditing;
  function rateAt(commodity,kind,temperature) {
    if(!['respiration','ethylene'].includes(kind)||!Number.isFinite(temperature))return null;
    const band=kind==='ethylene'?commodity.ethylene_band:null;
    if(band&&temperature>=band.from&&temperature<=band.to)return {low:band.low,high:band.high,method:'Published temperature-band range'};
    const rows=commodity[kind]||[];
    if(!rows.length||temperature<rows[0][0]||temperature>rows.at(-1)[0])return null;
    const exact=rows.find(row=>Math.abs(row[0]-temperature)<1e-9);
    if(exact)return {low:exact[1],high:exact[2],method:'Published reference range'};
    const index=rows.findIndex(row=>row[0]>temperature);
    if(index<1)return null;
    const a=rows[index-1],b=rows[index],fraction=(temperature-a[0])/(b[0]-a[0]);
    return {low:a[1]+fraction*(b[1]-a[1]),high:a[2]+fraction*(b[2]-a[2]),method:'Linear interpolation between published ranges'};
  }
  function profile(commodity,params,interpolation) {
    const end=params.Test_days;
    if(!Number.isFinite(end)||end<1/86400||end>15||!Number.isFinite(params.Wp)||params.Wp<=0||params.Wp>6)throw Error('Choose a positive mass up to 6 kg and a duration from one second to 15 days.');
    const points=editing.validate(params.TemperatureProfile,end);
    const curve=interpolation.prepare(points,'smooth');
    // Include every user-selected knot; keep the entire duration within 1200 rows.
    const times=new Set(points.map(point=>point.day));
    for(let i=0;i<1000;i++)times.add(end*i/999);
    return [...times].sort((a,b)=>a-b).map(day=>{
      const temperature=curve.at(day),co2=rateAt(commodity,'respiration',temperature),ethylene=rateAt(commodity,'ethylene',temperature);
      return [day,temperature,co2?.low??null,co2?.high??null,ethylene?.low??null,ethylene?.high??null];
    });
  }
  const api={rateAt,profile};
  if(typeof module!=='undefined')module.exports=api;else root.CommodityRates=api;
})(globalThis);
