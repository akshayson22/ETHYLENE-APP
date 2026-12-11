/* Bounded, local-only temperature editor. No retained inputs or network calls. */
"use strict";
window.createTemperatureEditor = function(form, changed) {
  const mode=document.querySelector('#profileMode'), density=document.querySelector('#profileDensity');
  const host=document.querySelector('#temperatureChart'), controls=document.querySelector('#temperaturePointControls');
  const hidden=document.querySelector('#temperatureProfileValue');
  const ns='http://www.w3.org/2000/svg';
  let points=[], selected=0, svg, line, handles=[], dragging=null, chartWidth=730;
  const duration=()=>Math.max(1/86400,Math.min(15,Number(form.elements.Test_days.value)||5));
  const base=()=>Number(form.elements.StorageTemperature.value)||0;
  const bounded=t=>Math.max(0,Math.min(30,t));
  const dayLabel=day=>day.toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:6,useGrouping:false});
  function elapsed(day) {
    const seconds=Math.round(day*86400),days=Math.floor(seconds/86400),hours=Math.floor(seconds%86400/3600),minutes=Math.floor(seconds%3600/60);
    return `${days} d ${[hours,minutes,seconds%60].map(value=>String(value).padStart(2,'0')).join(':')}`;
  }
  const pointLabel=i=>`Point ${i+1} of ${points.length} · Day ${dayLabel(points[i].day)} · ${elapsed(points[i].day)} from start`;
  function at(day, source=points) {
    if(!source.length)return bounded(base());
    for(let i=1;i<source.length;i++)if(day<=source[i].day) {
      const a=source[i-1],b=source[i];return a.temperature+(b.temperature-a.temperature)*(day-a.day)/(b.day-a.day);
    }
    return source[source.length-1].temperature;
  }
  function rebuild(flat=false) {
    const old=points, end=duration(), count=Math.ceil(end*Number(density.value));
    points=Array.from({length:count+1},(_,i)=>{const day=i===count?end:i/Number(density.value);return {day,temperature:flat?bounded(base()):at(day,old)};});
    selected=Math.min(selected,points.length-1);draw();
  }
  function save() {hidden.value=mode.value==='supply'?JSON.stringify(points):'';}
  function shape(tag,attrs,text) {const node=document.createElementNS(ns,tag);for(const [k,v]of Object.entries(attrs))node.setAttribute(k,v);if(text!==undefined)node.textContent=text;svg.append(node);return node;}
  function update() {
    line.setAttribute('points',points.map(p=>`${50+p.day/duration()*chartWidth},${210-p.temperature*6}`).join(' '));
    handles.forEach((h,i)=>{h.setAttribute('cy',210-points[i].temperature*6);h.setAttribute('aria-valuenow',points[i].temperature.toFixed(1));h.setAttribute('aria-valuetext',`${pointLabel(i)}, ${points[i].temperature.toFixed(1)} degrees Celsius`);h.setAttribute('r',i===selected?7:5);});
    const temp=controls.querySelector('input');if(temp)temp.value=points[selected].temperature;
    const output=controls.querySelector('#temperaturePointSummary');if(output)output.textContent=`${pointLabel(selected)} · ${points[selected].temperature.toFixed(1)} °C`;
    const temperature=controls.querySelector('#selectedPointTemperature');if(temperature)temperature.textContent=`${points[selected].temperature.toFixed(1)} °C`;
    const select=controls.querySelector('select');if(select)select.value=String(selected);
    const previous=controls.querySelector('#previousTemperaturePoint'),next=controls.querySelector('#nextTemperaturePoint');
    if(previous)previous.disabled=selected===0;if(next)next.disabled=selected===points.length-1;
    save();
  }
  function edit(value, notify=true) {points[selected].temperature=bounded(Math.round(value*10)/10);update();if(notify)changed();}
  function draw() {
    host.replaceChildren();controls.replaceChildren();handles=[];
    const variable=mode.value==='supply';
    if(!variable)points=[{day:0,temperature:base()},{day:duration(),temperature:base()}];
    selected=Math.min(selected,points.length-1);
    const width=Math.max(260,host.clientWidth);chartWidth=width-70;
    svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox',`0 0 ${width} 260`);svg.setAttribute('aria-label','Temperature profile over the selected simulation duration');svg.classList.add('temperature-svg');host.append(svg);
    for(let i=0;i<=3;i++){const y=210-i*60;shape('line',{x1:50,x2:width-20,y1:y,y2:y,stroke:'#dde6ec'});shape('text',{x:40,y:y+4,'text-anchor':'end',fill:'#526171','font-size':12},`${i*10} °C`);}
    for(let i=0;i<=4;i++)shape('text',{x:50+i*chartWidth/4,y:237,'text-anchor':'middle',fill:'#526171','font-size':12},`${(duration()*i/4).toFixed(2)}`);
    shape('text',{x:50+chartWidth/2,y:257,'text-anchor':'middle',fill:'#526171','font-size':12},'Time · days');
    line=shape('polyline',{fill:'none',stroke:'#729225','stroke-width':3});
    if(variable)points.forEach((p,i)=>{
      const h=shape('circle',{cx:50+p.day/duration()*chartWidth,cy:210-p.temperature*6,r:5,fill:'#005caa',stroke:'white','stroke-width':2,tabindex:0,role:'slider','aria-label':`Temperature for ${pointLabel(i)}`,'aria-valuemin':0,'aria-valuemax':30,'aria-orientation':'vertical'});handles.push(h);
      h.addEventListener('pointerdown',e=>{selected=i;dragging=i;h.setPointerCapture(e.pointerId);update();e.preventDefault();});
      h.addEventListener('pointermove',e=>{if(dragging!==i)return;const matrix=svg.getScreenCTM();if(!matrix)return;const local=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());edit((210-local.y)/6);});
      const stop=()=>{dragging=null;};h.addEventListener('pointerup',stop);h.addEventListener('pointercancel',stop);h.addEventListener('lostpointercapture',stop);
      h.addEventListener('focus',()=>{selected=i;update();});
      h.addEventListener('keydown',e=>{if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();selected=i;edit(e.key==='Home'?0:e.key==='End'?30:p.temperature+(['ArrowUp','ArrowRight'].includes(e.key)?.5:-.5));});
    });
    if(variable) {
      const picker=document.createElement('div');picker.className='temperature-point-picker';
      const label=document.createElement('label');label.textContent='Edit temperature point';const select=document.createElement('select');select.id='temperaturePoint';label.htmlFor=select.id;
      points.forEach((p,i)=>{const option=document.createElement('option');option.value=i;option.textContent=pointLabel(i);select.append(option);});select.addEventListener('change',()=>{selected=Number(select.value);update();});
      const navigation=document.createElement('div');navigation.className='temperature-point-navigation';navigation.append(select);
      for(const [id,text,step]of [['previousTemperaturePoint','Previous',-1],['nextTemperaturePoint','Next',1]]) {
        const button=document.createElement('button');button.id=id;button.type='button';button.className='btn secondary small';button.textContent=text;button.setAttribute('aria-label',`${text} temperature point`);button.setAttribute('aria-controls','temperaturePoint temperatureChart');
        button.addEventListener('click',()=>{selected=Math.max(0,Math.min(points.length-1,selected+step));update();});navigation.append(button);
      }
      picker.append(label,navigation);
      const temperatureControl=document.createElement('div');temperatureControl.className='temperature-point-value';const sliderLabel=document.createElement('label');sliderLabel.textContent='Selected point temperature';sliderLabel.htmlFor='temperaturePointSlider';
      const slider=document.createElement('input');slider.id='temperaturePointSlider';slider.type='range';slider.min=0;slider.max=30;slider.step=.1;slider.setAttribute('aria-describedby','temperaturePointSummary');slider.addEventListener('input',()=>edit(Number(slider.value)));
      const temperature=document.createElement('span');temperature.id='selectedPointTemperature';temperatureControl.append(sliderLabel,slider,temperature);
      const output=document.createElement('output');output.id='temperaturePointSummary';output.setAttribute('aria-live','polite');output.setAttribute('aria-atomic','true');controls.append(picker,temperatureControl,output);
    }
    density.disabled=!variable;document.querySelector('#flattenProfile').disabled=!variable;update();
  }
  mode.addEventListener('change',()=>{rebuild(mode.value!=='supply');changed();});
  density.addEventListener('change',()=>{rebuild();changed();});
  document.querySelector('#flattenProfile').addEventListener('click',()=>{rebuild(true);changed();});
  window.addEventListener('resize',()=>{if(points.length)draw();});
  return {
    sync(name){if(name==='Test_days')rebuild();else if(name==='StorageTemperature' && (mode.value==='constant'||points.every(p=>p.temperature===points[0].temperature)))rebuild(true);},
    reset(){mode.value='supply';density.value='1';selected=0;rebuild(true);},
    values(){save();return mode.value==='supply'?points.map(p=>({...p})):undefined;},
    restore(){try{const saved=JSON.parse(hidden.value||'null');if(Array.isArray(saved)&&saved.length>=2&&saved.length<=151){points=saved;mode.value='supply';density.value=String(Math.max(1,Math.min(10,Math.round((saved.length-1)/duration()))));draw();return;}}catch{/* Ignore malformed form state; server validates independently. */}rebuild(true);}
  };
};
