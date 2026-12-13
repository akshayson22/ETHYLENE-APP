/* Constant-memory implementation of the published one-second recurrences.
   No adaptive time step, approximation of the model, network or retained data. */
"use strict";
let profileInterpolation, modelLoader;
if(typeof module!=='undefined')profileInterpolation=require('./temperature-interpolation.js');
else {const helper=new URL('temperature-interpolation.js',self.location.href);helper.search=self.location.search;importScripts(helper.href);profileInterpolation=self.TemperatureInterpolation;}
function validateParameters(params, spec) {
  if(params.Commodity!==undefined&&params.Commodity!=='avocado')throw new Error('Package simulation is avocado-only. Use the reference-rate explorer for other commodities.');
  if(!['linear','smooth'].includes(params.TemperatureInterpolation===undefined?'linear':params.TemperatureInterpolation))throw new Error('Unsupported temperature interpolation.');
  for (const field of spec) {
    const value = params[field.name];
    if (!Number.isFinite(value) || value < field.min || (field.max !== null && value > field.max) || (field.integer && !Number.isInteger(value))) {
      throw new Error(`Check ${field.label.toLowerCase()} and its supported range.`);
    }
  }
  const headspace=params.Vl*1000-params.Wp/0.001;
  if (!Number.isFinite(headspace) || headspace<100) throw new Error("Headspace must be finite and at least 100 mL. Increase package volume or reduce fruit mass.");
  const density=params.TemperaturePointsPerDay??1,profile=params.TemperatureProfile;
  if(!Number.isInteger(density)||density<1||density>10)throw new Error("Temperature points per day must be an integer from 1 to 10.");
  if(profile!==undefined && profile!==null) {
    if(!Array.isArray(profile)||profile.length<2||profile.length>151)throw new Error("Temperature profile must contain 2 to 151 points.");
    let previous=-1;
    for(const point of profile) {
      if(!point || !Number.isFinite(point.day)||!Number.isFinite(point.temperature)||point.day<=previous||point.day>params.Test_days||point.temperature<0||point.temperature>30)throw new Error("Profile days must increase within the duration; temperatures must be 0 to 30 °C.");
      previous=point.day;
    }
    if(profile[0].day!==0||Math.abs(profile.at(-1).day-params.Test_days)>1e-10)throw new Error("Temperature profile must cover day zero through the selected duration.");
  }
}
function productionRates(temperature,oxygen=0.209) {
  const kelvin=temperature+273.15, oxygenRate=5.96e8*Math.exp(-36275/(8.314472*kelvin))*oxygen**0.75;
  return {temperature_c:temperature,oxygen_fraction:oxygen,oxygen_consumption_ml_kg_h:oxygenRate,respiration_co2_ml_kg_h:oxygenRate*0.85,ethylene_production_ul_kg_h:1.19e12*Math.exp(-63836/(8.314472*kelvin))*oxygen**0.93};
}
function temperatureCoefficients(temperature,diameter,perforations) {
  const T=temperature+273.15,R=8.314472;
  const ko=5.96e8*Math.exp(-36275/(R*T)),ke=1.19e12*Math.exp(-63836/(R*T));
  const decay=Math.exp(-0.695197*Math.exp(-(22871.97195/R)*((1/T)-(1/294.81)))/3600);
  if(diameter<=0)return [ko,ke,0,0,0,decay];
  const te=perforations*((0.04*7.2)+((2.4382e-6*T**1.81)/(7.2**0.05*0.003**0.25*diameter**0.8)))*(0.78539816339*diameter**2)*3600;
  const to=perforations*((T**1.724*1.00909e-5)/diameter)*(0.78539816339*diameter**2)*3600;
  return [ko,ke,to,3*to,te,decay];
}
function simulate(params, spec) {
  if(params.Commodity!==undefined&&params.Commodity!=='avocado'||(params.PackageBasis??'study')!=='study') {
    if(typeof module!=='undefined')return require('./commodity-models.js').simulate(params);
    return self.CommodityModels.simulate(params);
  }
  validateParameters(params, spec);
  const {Wp,StorageTemperature,Perforationdiamicron,NumberofPerfo,mryan,Vl,Test_days} = params;
  const dt=1/3600, steps=Math.floor((Test_days*24)/dt);
  if (steps<1 || steps>1296000) throw new Error("Choose a simulation from one second to 15 days.");
  const V=Vl*1000-Wp/0.001, T=StorageTemperature+273.15, R=8.314472, diameter=Perforationdiamicron/10000;
  let ko=5.96e8*Math.exp(-36275/(R*T)), ke=1.19e12*Math.exp(-63836/(R*T));
  const k=0.695197*Math.exp(-(22871.97195/R)*((1/T)-(1/294.81))), capacity=2.842475151*(mryan/1000)*1e6/(V/1000);
  let decay=Math.exp(-k*dt);
  let to=0, tc=0, te=0;
  if (diameter>0) {
    const transmissionE=((0.04*7.2)+((2.4382e-6*T**1.81)/(7.2**0.05*0.003**0.25*diameter**0.8)))*(0.78539816339*diameter**2)*3600;
    const transmissionO=((T**1.724*1.00909e-5)/diameter)*(0.78539816339*diameter**2)*3600;
    te=NumberofPerfo*transmissionE;to=NumberofPerfo*transmissionO;
    tc=3*to;
  }
  const tailStart=Math.max(Math.floor(steps*0.9),steps-21600), tailHours=(steps-tailStart)*dt;
  function stats(initial) {return {end:initial,min:initial,max:initial,peak_day:dt/24,auc_hours:0,prev:initial,tailMin:Infinity,tailMax:-Infinity};}
  const oxygen=stats(20.9), co2=stats(0), bare=stats(0), filtered=stats(0), exhausted=stats(0);
  function observe(s,value,index,time) {
    if (!Number.isFinite(value)) throw new Error("These inputs produce non-finite results. Check the package and perforation settings.");
    s.auc_hours+=(s.prev+value)*0.5*dt; s.prev=value; s.end=value;
    s.min=Math.min(s.min,value);
    if (value>s.max) {s.max=value;s.peak_day=time;}
    if(index>=tailStart) {s.tailMin=Math.min(s.tailMin,value);s.tailMax=Math.max(s.tailMax,value);}
  }
  const count=Math.min(1196,steps+1), indices=Array.from({length:count},(_,j)=>Math.floor(j*steps/(count-1)));
  const points=[];
  const extrema=Array.from({length:5},()=>[dt/24,20.9,0,0,0,0]);
  let crossingPoint=null;
  function capture(target,t,ov,cv,ev,fv,xv) {target[0]=t/24;target[1]=ov*100;target[2]=cv*100;target[3]=ev;target[4]=Math.max(0,fv);target[5]=Math.max(0,xv);}
  let sample=0, o=0.209,c=0,e=0,f=0,removed=0,firstCross=null,crossBase=0,time=dt;
  points.push([time/24,20.9,0,0,0,0]); sample++;
  const profile=params.TemperatureProfile;
  const temperatureCurve=profile?profileInterpolation.prepare(profile,params.TemperatureInterpolation??'linear'):null;
  let previousTemperature=profile?null:StorageTemperature;
  for(let i=0;i<steps;i++) {
    if(profile) {
      const day=i/86400;
      const temperature=temperatureCurve.at(day);
      if(temperature!==previousTemperature) {
        [ko,ke,to,tc,te,decay]=temperatureCoefficients(temperature,diameter,NumberofPerfo);
        previousTemperature=temperature;
      }
    }
    const ro=-(ko*(o**0.75)*Wp*dt/V);
    const nextO=Math.max(0,o+(ro+(to*dt*(0.209-o))/V));
    const nextC=Math.max(0,c+((-ro*0.85)+(tc*dt*(0-c))/V));
    const production=(ke*(o**0.93)*Wp*dt)/(V/1000);
    const nextE=Math.max(0,e+(production+(-(te*dt*(e-0))/V)));
    const nextF=(nextE-(e-f))*decay;
    removed=nextE-nextF;
    time+=dt;
    if(firstCross===null && removed>capacity) {firstCross=i+1;crossBase=f;}
    const candidate=firstCross===null ? nextF : crossBase+(removed-capacity);
    if(nextO*100<oxygen.min)capture(extrema[0],time,nextO,nextC,nextE,nextF,candidate);
    if(nextC*100>co2.max)capture(extrema[1],time,nextO,nextC,nextE,nextF,candidate);
    if(nextE>bare.max)capture(extrema[2],time,nextO,nextC,nextE,nextF,candidate);
    if(Math.max(0,nextF)>filtered.max)capture(extrema[3],time,nextO,nextC,nextE,nextF,candidate);
    if(Math.max(0,candidate)>exhausted.max)capture(extrema[4],time,nextO,nextC,nextE,nextF,candidate);
    if(firstCross===i+1){crossingPoint=[0,0,0,0,0,0];capture(crossingPoint,time,nextO,nextC,nextE,nextF,candidate);}
    observe(oxygen,nextO*100,i+1,time/24); observe(co2,nextC*100,i+1,time/24);
    observe(bare,nextE,i+1,time/24); observe(filtered,Math.max(0,nextF),i+1,time/24); observe(exhausted,Math.max(0,candidate),i+1,time/24);
    if(sample<count && i+1===indices[sample]) {points.push([time/24,nextO*100,nextC*100,nextE,Math.max(0,nextF),Math.max(0,candidate)]);sample++;}
    o=nextO;c=nextC;e=nextE;f=nextF;
  }
  // Match the Python model's final-capacity branch, including its crossing rule.
  const didExhaust=mryan>0 && removed>capacity;
  const ethylene=mryan<=0?bare:didExhaust?exhausted:filtered;
  const selected=mryan<=0?3:didExhaust?5:4;
  const extras=[extrema[0],extrema[1],extrema[selected-1]];
  if(didExhaust && crossingPoint)extras.push(crossingPoint);
  const bounded=Array.from(new Map([...points,...extras].map(point=>[point[0],point])).values()).sort((a,b)=>a[0]-b[0]);
  function finish(s,key,label,unit,tolerance) {
    const range=s.tailMax-s.tailMin;
    return {key,label,unit,end:s.end,min:s.min,max:s.max,peak_day:s.peak_day,auc_hours:s.auc_hours,mean:s.auc_hours/(steps*dt),tail_range:range,settled:tailHours>=1 && range<=Math.max(tolerance,Math.abs(s.end)*0.01)};
  }
  return {
    rows:bounded.map(p=>[p[0],p[1],p[2],p[selected]]), params,
    summary:{gases:[finish(oxygen,"oxygen","Oxygen","%",0.02),finish(co2,"co2","Carbon dioxide","%",0.02),finish(ethylene,"ethylene","Ethylene","ppm",0.005)],
      tail_hours:tailHours,steps,headspace_l:V/1000,duration_days:Test_days,
      end_rates:productionRates(profile?profile.at(-1).temperature:StorageTemperature,o),
      scavenger:{active:mryan>0,capacity,remaining:mryan<=0?capacity:didExhaust?0:capacity-removed,exhausted_day:didExhaust?(firstCross+1)*dt/24:null}}
  };
}
if(typeof self!=="undefined") self.onmessage=async event=>{
  try {
    if(event.data.params.Commodity&&event.data.params.Commodity!=='avocado'||(event.data.params.PackageBasis??'study')!=='study') {
      if(!modelLoader)modelLoader=(async()=>{
        const local=name=>{const url=new URL(name,self.location.href);url.search=self.location.search;return url.href;};
        importScripts(...['profile-editing.js','published-models.js','package-balance.js','commodity-models.js'].map(local));
        const responses=await Promise.all(['../commodity-models.json','../commodities.json'].map(name=>fetch(local(name),{credentials:'same-origin'})));
        if(responses.some(response=>!response.ok))throw Error('Release model data could not be loaded. Reload the page.');
        const [registry,catalog]=await Promise.all(responses.map(response=>response.json()));self.CommodityModels.configure(registry,catalog);
      })();
      await modelLoader;
    }
    const started=performance.now();const result=simulate(event.data.params,event.data.spec);result.compute_ms=performance.now()-started;self.postMessage({id:event.data.id,result});}
  catch(error) {self.postMessage({id:event.data.id,error:error.message});}
};
if(typeof module!=="undefined") module.exports={simulate,validateParameters,productionRates};
