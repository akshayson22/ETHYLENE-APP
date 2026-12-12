/* Scientific evidence boundaries are part of the application contract. */
const assert=require('node:assert/strict');
const catalog=require('../static/commodities.json');
const {rateAt,profile}=require('../static/js/commodity-rates.js');
const interpolation=require('../static/js/temperature-interpolation.js');
assert.equal(catalog.commodities.length,28);
assert.equal(new Set(catalog.commodities.map(c=>c.id)).size,28);
assert.equal(catalog.commodities.filter(c=>c.package_model).length,1);
const apple=catalog.commodities.find(c=>c.id==='apple');
assert.deepEqual(rateAt(apple,'respiration',5),{low:3,high:7,method:'Published reference range'});
assert.deepEqual(rateAt(apple,'respiration',7.5),{low:4,high:8.5,method:'Linear interpolation between published ranges'});
for(const temperature of [-1,21,NaN])assert.equal(rateAt(apple,'respiration',temperature),null);
const cucumber=catalog.commodities.find(c=>c.id==='cucumber');
assert.equal(rateAt(cucumber,'ethylene',19),null);
assert.equal(rateAt(cucumber,'ethylene',20).high,1);
for(const id of ['pineapple','orange','carrot','strawberry','lettuce'])assert.equal(rateAt(catalog.commodities.find(c=>c.id===id),'ethylene',20),null);
const pepper=catalog.commodities.find(c=>c.id==='bell-pepper');
assert.equal(rateAt(pepper,'ethylene',9),null);assert.equal(rateAt(pepper,'ethylene',15).high,0.2);
for(const item of catalog.commodities) {
  assert.match(item.source,/^[a-z-]+$/);assert.ok(item.icon&&item.note);
  for(const kind of ['respiration','ethylene']){
    let previous=-Infinity;
    for(const [t,low,high]of item[kind]){assert.ok(t>previous&&Number.isFinite(t));assert.ok(low>=0&&high>=low&&Number.isFinite(high));previous=t;assert.equal(rateAt(item,kind,t).low,low);}
  }
  const params={Wp:0.5,Test_days:5,TemperatureProfile:[{day:0,temperature:5},{day:2.345,temperature:25},{day:5,temperature:5}]};
  const rows=profile(item,params,interpolation);
  assert.ok(rows.length<=1200);assert.equal(rows[0][0],0);assert.equal(rows.at(-1)[0],5);assert.ok(rows.some(row=>row[0]===2.345));
  assert.ok(rows.every(row=>row.every(value=>value===null||Number.isFinite(value))));
}
assert.throws(()=>profile(apple,{Wp:0.5,Test_days:5,TemperatureProfile:[]},interpolation));
assert.throws(()=>profile(apple,{Wp:0,Test_days:5},interpolation));
const unknown={...require('../static/parameters.json').reduce((p,f)=>({...p,[f.name]:f.default}),{}),Commodity:'mandarin'};
assert.throws(()=>require('../static/js/simulation-worker.js').simulate(unknown,require('../static/parameters.json')),/enabled complete-rate/);
console.log('PASS 28-scope reference schema, source knots, bounded interpolation, missing/censored data, profile gaps and reference-only package isolation');
