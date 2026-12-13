/* Synthetic engineering benchmarks, not biological validation or production load. */
const {performance}=require('node:perf_hooks');
const models=require('../static/js/commodity-models.js');
const {simulate:legacy}=require('../static/js/simulation-worker.js');
const spec=require('../static/parameters.json');
const registry=require('../static/commodity-models.json');
const base=Object.fromEntries(spec.map(field=>[field.name,field.default]));
function measure(name,run){const heap=process.memoryUsage().heapUsed,start=performance.now(),result=run();console.log(JSON.stringify({name,ms:performance.now()-start,heap_delta_bytes:process.memoryUsage().heapUsed-heap,rows:result.rows.length,valid:result.valid??true,stopped_at:result.stopped_at??null}));if(result.rows.length>1200)throw Error('Sample budget exceeded');}
measure('legacy-default',()=>legacy(base,spec));
measure('legacy-15-days',()=>legacy({...base,Test_days:15},spec));
for(const[id,model]of Object.entries(registry.models))if(model.package==='exploratory')measure(`${id}-short`,()=>models.simulate({...base,Commodity:id,...(model.family==='pear_static'?{Stage:'DCA4M31',Density:1000}:{}),StorageTemperature:(model.temperature[0]+model.temperature[1])/2,Test_days:.01,ScenarioMode:'exploratory',FreeHeadspaceL:1,EngineeringAcknowledged:true,mryan:0}));
measure('range-15-days',()=>models.simulate({...base,Commodity:'apple',Test_days:15,ScenarioMode:'exploratory',FreeHeadspaceL:10000,Wp:.0001,Perforationdiamicron:0,NumberofPerfo:0,EngineeringAcknowledged:true,mryan:0}));
for(const id of ['banana','feijoa']){const model=registry.models[id];measure(`${id}-study-maximum`,()=>models.simulate({...base,Commodity:id,StorageTemperature:(model.temperature[0]+model.temperature[1])/2,Test_days:model.package_validation_hours/24,ScenarioMode:'exploratory',FreeHeadspaceL:10000,Wp:.0001,Perforationdiamicron:0,NumberofPerfo:0,EngineeringAcknowledged:true,mryan:0}));}
const profile=Array.from({length:151},(_,i)=>({day:i/10,temperature:i%2?10:5}));
measure('151-point-15-day-rate-profile',()=>models.simulate({...base,Commodity:'apple',Test_days:15,TemperatureProfile:profile,TemperatureInterpolation:'smooth'}));
