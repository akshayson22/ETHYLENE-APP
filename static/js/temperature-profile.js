/* Local freeform editor. Only plain day/temperature pairs reach the model. */
"use strict";
window.createTemperatureEditor=function(form,changed) {
  const mode=document.querySelector('#profileMode'),density=document.querySelector('#profileDensity');
  const host=document.querySelector('#temperatureChart'),controls=document.querySelector('#temperaturePointControls');
  const hidden=document.querySelector('#temperatureProfileValue'),message=document.querySelector('#profileEditMessage');
  const editing=window.ProfileEditing,ns='http://www.w3.org/2000/svg';
  let points=[],selected=0,svg,line,handles=[],chartWidth=730,dragging=null,typingBefore=null;
  let undoStack=[],redoStack=[],storedVariable=null;
  const duration=()=>Math.max(1/86400,Math.min(15,Number(form.elements.Test_days.value)||5));
  const base=()=>Number(form.elements.StorageTemperature.value)||0;
  const bounded=t=>Math.max(0,Math.min(30,t));
  const boundedDay=day=>Math.max(0,Math.min(duration(),day));
  const clone=source=>source.map(p=>({day:p.day,temperature:p.temperature}));
  const snapshot=()=>({points:clone(points),selected});
  const different=before=>JSON.stringify(before.points)!==JSON.stringify(points);
  const dayLabel=day=>day.toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:6,useGrouping:false});
  const tempLabel=t=>t.toLocaleString('en-GB',{minimumFractionDigits:1,maximumFractionDigits:6,useGrouping:false});
  function node(tag,text,attrs={}) {const e=document.createElement(tag);if(text)e.textContent=text;for(const[k,v]of Object.entries(attrs))e.setAttribute(k,v);return e;}
  function elapsed(day) {
    const s=Math.round(day*86400);return `${Math.floor(s/86400)} d ${[Math.floor(s%86400/3600),Math.floor(s%3600/60),s%60].map(v=>String(v).padStart(2,'0')).join(':')}`;
  }
  const pointLabel=i=>`Point ${i+1} of ${points.length} · Day ${dayLabel(points[i].day)} · ${elapsed(points[i].day)} from start · Cumulative ${(points[i].day*24).toFixed(2)} h`;
  function compactLabel(i) {
    const s=Math.round(points[i].day*86400),full=elapsed(points[i].day).split(' ')[2];
    const clock=full.endsWith(':00')?full.slice(0,-3):full,total=s===0?'0h':s>=3600?`${Number((s/3600).toFixed(2))}h`:s%60===0?`${s/60}m`:`${s}s`;
    return `${i+1}/${points.length} · D${Math.floor(s/86400)} ${clock} · ${total}`;
  }
  function toolbar() {
    const variable=mode.value==='supply';
    document.querySelector('#addTemperatureChange').disabled=!variable||points.length>=editing.MAX_POINTS;
    document.querySelector('#deleteTemperatureChange').disabled=!variable||selected===0||selected===points.length-1;
    document.querySelector('#undoTemperatureEdit').disabled=!variable||undoStack.length===0;
    document.querySelector('#redoTemperatureEdit').disabled=!variable||redoStack.length===0;
    document.querySelector('#flattenProfile').disabled=!variable;density.disabled=!variable;
    document.querySelector('#profileChangeCount').textContent=`${points.length} / ${editing.MAX_POINTS} changes`;
  }
  function remember(before) {
    if(!different(before))return;
    undoStack.push(before);if(undoStack.length>30)undoStack.shift();redoStack=[];toolbar();
  }
  function commitTyping() {if(typingBefore){const before=typingBefore;typingBefore=null;remember(before);}}
  function save() {hidden.value=mode.value==='supply'?JSON.stringify(points):'';}
  function update(keepDraft=false) {
    const curve=window.TemperatureInterpolation.prepare(points,'smooth'),x=d=>50+d/duration()*chartWidth,y=t=>210-t*6;
    let path=`M ${x(points[0].day)} ${y(points[0].temperature)}`;
    for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],h=b.day-a.day;path+=` C ${x(a.day+h/3)} ${y(a.temperature+curve.slopes[i-1]*h/3)}, ${x(b.day-h/3)} ${y(b.temperature-curve.slopes[i]*h/3)}, ${x(b.day)} ${y(b.temperature)}`;}
    line.setAttribute('d',path);
    handles.forEach((h,i)=>{h.setAttribute('cx',x(points[i].day));h.setAttribute('cy',y(points[i].temperature));h.setAttribute('r',i===selected?7:5);h.setAttribute('aria-valuenow',points[i].temperature);h.setAttribute('aria-label',`Temperature for ${pointLabel(i)}`);h.setAttribute('aria-valuetext',`${pointLabel(i)}, ${tempLabel(points[i].temperature)} degrees Celsius`);});
    const slider=controls.querySelector('#temperaturePointSlider');if(slider)slider.value=points[selected].temperature;
    const number=controls.querySelector('#temperaturePointNumber');if(number&&!keepDraft){number.value=Number(points[selected].temperature.toFixed(6));number.removeAttribute('aria-invalid');controls.querySelector('#temperaturePointError').textContent='';}
    const time=controls.querySelector('#temperaturePointHours');if(time&&document.activeElement!==time){time.value=Number((points[selected].day*24).toFixed(9));time.readOnly=selected===0||selected===points.length-1;time.setCustomValidity('');time.removeAttribute('aria-invalid');}
    const output=controls.querySelector('#temperaturePointSummary');if(output)output.textContent=`${pointLabel(selected)} · ${tempLabel(points[selected].temperature)} °C`;
    const temperature=controls.querySelector('#selectedPointTemperature');if(temperature)temperature.textContent=`${tempLabel(points[selected].temperature)} °C`;
    const select=controls.querySelector('#temperaturePoint');if(select){[...select.options].forEach((option,i)=>{const label=compactLabel(i);if(option.textContent!==label)option.textContent=label;option.title=pointLabel(i);});select.value=selected;select.title=pointLabel(selected);}
    const prev=controls.querySelector('#previousTemperaturePoint'),next=controls.querySelector('#nextTemperaturePoint');
    if(prev)prev.disabled=selected===0;if(next)next.disabled=selected===points.length-1;
    save();toolbar();
  }
  function edit(value,keepDraft=false,rememberEdit=true) {
    const before=snapshot();points[selected].temperature=bounded(keepDraft?value:Math.round(value*10)/10);
    update(keepDraft);if(rememberEdit)remember(before);if(different(before))changed();
  }
  function action(operation) {
    commitTyping();const before=snapshot();
    try {const result=operation();points=result.points;selected=result.selected;draw();remember(before);message.textContent='';if(different(before))changed();}
    catch(error){message.textContent=error.message;}
  }
  function travel(backward) {
    commitTyping();const from=backward?undoStack:redoStack,to=backward?redoStack:undoStack;if(!from.length)return;
    to.push(snapshot());const state=from.pop();points=clone(state.points);selected=Math.min(state.selected,points.length-1);draw();message.textContent=backward?'Temperature edit undone.':'Temperature edit restored.';changed();
  }
  function starter(flat=false) {
    const old=points,end=duration(),count=Math.ceil(end*Number(density.value)),curve=old.length?window.TemperatureInterpolation.prepare(old,'smooth'):null;
    points=Array.from({length:count+1},(_,i)=>{const day=i===count?end:i/Number(density.value);return{day,temperature:flat?bounded(base()):curve?curve.at(day):bounded(base())};});selected=Math.min(selected,points.length-1);
  }
  function shape(tag,attrs,text) {const e=document.createElementNS(ns,tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,v);if(text)e.textContent=text;svg.append(e);return e;}
  function buildControls() {
    controls.replaceChildren();if(mode.value!=='supply')return;
    const picker=node('div',null,{class:'temperature-point-picker'}),select=node('select',null,{id:'temperaturePoint','aria-describedby':'temperaturePointSummary'});
    const label=node('label','Edit temperature point',{for:'temperaturePoint'});
    points.forEach((p,i)=>select.append(node('option',compactLabel(i),{value:i,title:pointLabel(i)})));
    select.addEventListener('change',()=>{commitTyping();selected=Number(select.value);update();});
    const nav=node('div',null,{class:'temperature-point-navigation'});nav.append(select);
    for(const[id,text,step]of[['previousTemperaturePoint','Previous',-1],['nextTemperaturePoint','Next',1]]) {
      const b=node('button',text,{id,type:'button',class:'btn secondary small','aria-label':`${text} temperature point`});
      b.addEventListener('click',()=>{commitTyping();selected=Math.max(0,Math.min(points.length-1,selected+step));update();});nav.append(b);
    }
    const time=node('input',null,{id:'temperaturePointHours',name:'SelectedPointHours',type:'number',min:0,max:duration()*24,step:'any',form:form.id,required:'',inputmode:'decimal','aria-describedby':'temperatureTimeHelp temperaturePointSummary'});
    function applyTime() {
      if(time.readOnly)return;
      if(!time.validity.valid||!Number.isFinite(time.valueAsNumber)){time.setAttribute('aria-invalid','true');message.textContent='Enter a time inside the simulation window.';return;}
      try {const result=editing.move(points,selected,time.valueAsNumber/24,points[selected].temperature,duration());action(()=>result);}
      catch(error){time.setAttribute('aria-invalid','true');time.setCustomValidity(error.message);message.textContent=error.message;}
    }
    time.addEventListener('input',()=>{time.setCustomValidity('');time.removeAttribute('aria-invalid');});time.addEventListener('change',applyTime);
    time.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();applyTime();}});
    picker.append(label,nav,node('label','Time from start (hours)',{for:time.id}),time,node('p','Type any time and press Enter or leave the field. Start/end times stay anchored; their temperatures remain editable.',{id:'temperatureTimeHelp',class:'metric-note'}));
    const temperatureControl=node('div',null,{class:'temperature-point-value'});
    const slider=node('input',null,{id:'temperaturePointSlider',type:'range',min:0,max:30,step:'any','aria-describedby':'temperaturePointSummary'});
    slider.addEventListener('pointerdown',()=>{commitTyping();typingBefore=snapshot();});
    slider.addEventListener('input',()=>edit(Number(slider.value),false,!typingBefore));slider.addEventListener('change',commitTyping);
    slider.addEventListener('keydown',e=>{const increments={ArrowUp:.1,ArrowRight:.1,ArrowDown:-.1,ArrowLeft:-.1,PageUp:1,PageDown:-1};if(!(e.key in increments)&&!['Home','End'].includes(e.key))return;e.preventDefault();edit(e.key==='Home'?0:e.key==='End'?30:points[selected].temperature+increments[e.key]);});
    const number=node('input',null,{id:'temperaturePointNumber',name:'SelectedPointTemperature',type:'number',min:0,max:30,step:'any',required:'',inputmode:'decimal',form:form.id,'aria-describedby':'temperaturePointError temperaturePointSummary'});
    const error=node('p',null,{id:'temperaturePointError',class:'temperature-point-error','aria-live':'polite'});
    number.addEventListener('focus',()=>{commitTyping();typingBefore=snapshot();});
    number.addEventListener('input',()=>{if(number.value===''||!number.validity.valid||!Number.isFinite(number.valueAsNumber)){number.setAttribute('aria-invalid','true');error.textContent='Not applied. Enter a temperature from 0 to 30 °C.';return;}number.removeAttribute('aria-invalid');error.textContent='';edit(number.valueAsNumber,true,false);});
    number.addEventListener('change',()=>{commitTyping();if(number.validity.valid)update();});number.addEventListener('blur',commitTyping);
    temperatureControl.append(node('label','Selected point temperature',{for:slider.id}),slider,node('span',null,{id:'selectedPointTemperature'}),node('label','Type temperature (°C)',{for:number.id}),number,error);
    const output=node('output',null,{id:'temperaturePointSummary','aria-live':'polite','aria-atomic':'true'});controls.append(picker,temperatureControl,output);
  }
  function draw(withControls=true) {
    if(withControls)commitTyping();host.replaceChildren();handles=[];
    const width=Math.max(260,host.clientWidth);chartWidth=width-70;
    svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox',`0 0 ${width} 260`);svg.classList.add('temperature-svg');svg.setAttribute('aria-label','Editable supply-chain temperature profile');host.append(svg);
    shape('rect',{x:50,y:30,width:chartWidth,height:180,fill:'transparent','data-temperature-surface':'true'});
    for(let i=0;i<=3;i++){const y=210-i*60;shape('line',{x1:50,x2:width-20,y1:y,y2:y,stroke:'#dde6ec'});shape('text',{x:40,y:y+4,'text-anchor':'end',fill:'#526171','font-size':12},`${i*10} °C`);}
    for(let i=0;i<=4;i++)shape('text',{x:50+i*chartWidth/4,y:237,'text-anchor':'middle',fill:'#526171','font-size':12},`${(duration()*i/4).toFixed(2)}`);
    shape('text',{x:50+chartWidth/2,y:257,'text-anchor':'middle',fill:'#526171','font-size':12},'Time · days');
    line=shape('path',{fill:'none',stroke:'#729225','stroke-width':3,'data-temperature-curve':'smooth'});
    if(mode.value==='supply')points.forEach((p,i)=>{
      const handle=shape('circle',{r:5,fill:'#005caa',stroke:'white','stroke-width':2,tabindex:0,role:'slider','data-point-index':i,'aria-valuemin':0,'aria-valuemax':30,'aria-orientation':'vertical'});handles.push(handle);
      handle.addEventListener('focus',()=>{if(!dragging){commitTyping();selected=i;update();}});
      handle.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','Home','End'].includes(e.key)){e.preventDefault();selected=i;edit(e.key==='Home'?0:e.key==='End'?30:points[i].temperature+(e.key==='ArrowUp'?.5:-.5));}else if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();action(()=>editing.move(points,i,boundedDay(points[i].day+(e.key==='ArrowRight'?1:-1)*(e.shiftKey?1/24:1/1440)),points[i].temperature,duration()));}else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();action(()=>editing.remove(points,i,duration()));}});
    });
    if(withControls)buildControls();update(!withControls&&document.activeElement?.id==='temperaturePointNumber');
  }
  function position(event) {const matrix=svg?.getScreenCTM();if(!matrix)return null;return new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());}
  host.addEventListener('pointerdown',event=>{
    if(mode.value!=='supply'||event.button!==0||!event.isPrimary)return;
    const local=position(event);if(!local||local.x<50||local.x>50+chartWidth||local.y<30||local.y>210)return;
    commitTyping();const before=snapshot(),handle=event.target.closest('[data-point-index]'),inverse=svg.getScreenCTM().inverse();
    try {
      if(handle){selected=Number(handle.dataset.pointIndex);update();}
      else {const added=editing.add(points,boundedDay((local.x-50)/chartWidth*duration()),bounded((210-local.y)/6),duration());points=added.points;selected=added.selected;draw();if(different(before))changed();}
      dragging={id:event.pointerId,before,index:selected,x:event.clientX,y:event.clientY,inverse,width:chartWidth,end:duration(),moved:false};host.setPointerCapture(event.pointerId);event.preventDefault();
    }catch(error){message.textContent=error.message;}
  });
  host.addEventListener('pointermove',event=>{
    if(!dragging||dragging.id!==event.pointerId)return;
    if(!dragging.moved&&Math.hypot(event.clientX-dragging.x,event.clientY-dragging.y)<3)return;
    // Freeze the gesture transform so wrapping labels/scroll anchoring cannot shift an accepted edit.
    const local=new DOMPoint(event.clientX,event.clientY).matrixTransform(dragging.inverse);
    try {const before=snapshot(),result=editing.move(points,dragging.index,boundedDay((local.x-50)/dragging.width*dragging.end),Math.round(bounded((210-local.y)/6)*10)/10,duration());points=result.points;selected=result.selected;dragging.index=selected;dragging.moved=true;update();if(different(before))changed();message.textContent='';}catch(error){message.textContent=error.message;}
  });
  function finishGesture(event,cancel=false) {
    if(!dragging||dragging.id!==event.pointerId)return;const gesture=dragging;dragging=null;
    if(cancel){const altered=different(gesture.before);points=clone(gesture.before.points);selected=gesture.before.selected;draw();if(altered)changed();}
    else {remember(gesture.before);draw();}
    if(host.hasPointerCapture(event.pointerId))host.releasePointerCapture(event.pointerId);
  }
  host.addEventListener('pointerup',e=>finishGesture(e));host.addEventListener('pointercancel',e=>finishGesture(e,true));host.addEventListener('lostpointercapture',e=>finishGesture(e,true));
  document.querySelector('#addTemperatureChange').addEventListener('click',()=>action(()=>{
    let i=selected<points.length-1?selected:0;if(selected===points.length-1)for(let j=1;j<points.length-1;j++)if(points[j+1].day-points[j].day>points[i+1].day-points[i].day)i=j;
    const day=(points[i].day+points[i+1].day)/2;return editing.add(points,day,window.TemperatureInterpolation.prepare(points,'smooth').at(day),duration());
  }));
  document.querySelector('#deleteTemperatureChange').addEventListener('click',()=>action(()=>editing.remove(points,selected,duration())));
  document.querySelector('#undoTemperatureEdit').addEventListener('click',()=>travel(true));document.querySelector('#redoTemperatureEdit').addEventListener('click',()=>travel(false));
  document.querySelector('#flattenProfile').addEventListener('click',()=>{commitTyping();const before=snapshot();points=points.map(p=>({day:p.day,temperature:bounded(base())}));draw();remember(before);if(different(before))changed();});
  density.addEventListener('change',()=>{commitTyping();const before=snapshot();starter();draw();remember(before);message.textContent='Starter spacing applied. Undo restores the previous shape.';changed();});
  mode.addEventListener('change',()=>{commitTyping();undoStack=[];redoStack=[];try{if(mode.value==='constant'){storedVariable=snapshot();points=[{day:0,temperature:base()},{day:duration(),temperature:base()}];}else if(storedVariable){points=editing.resize(storedVariable.points,duration()).points;selected=Math.min(storedVariable.selected,points.length-1);storedVariable=null;}else starter(true);message.textContent='';}catch(error){mode.value='constant';points=[{day:0,temperature:base()},{day:duration(),temperature:base()}];message.textContent=error.message;}selected=Math.min(selected,points.length-1);draw();changed();});
  window.addEventListener('resize',()=>{if(points.length)draw(false);});
  return {
    sync(name){
      if(name==='Test_days'&&points.length){commitTyping();try{points=mode.value==='constant'?[{day:0,temperature:base()},{day:duration(),temperature:base()}]:editing.resize(points,duration()).points;selected=Math.min(selected,points.length-1);undoStack=[];redoStack=[];draw();message.textContent='Duration updated; existing change times were preserved where possible.';}catch(error){form.elements.Test_days.value=points.at(-1).day;form.querySelector('[data-slider="Test_days"]').value=points.at(-1).day;message.textContent=error.message;}}
      else if(name==='StorageTemperature'&&(mode.value==='constant'||points.every(p=>p.temperature===points[0].temperature))){points=points.map(p=>({day:p.day,temperature:mode.value==='constant'?base():bounded(base())}));undoStack=[];redoStack=[];draw();}
    },
    reset(){mode.value='supply';density.value='1';selected=0;undoStack=[];redoStack=[];typingBefore=null;storedVariable=null;starter(true);draw();message.textContent='';},
    values(){save();return mode.value==='supply'?clone(points):undefined;},
    restore(){try{const saved=JSON.parse(hidden.value||'null');if(saved){points=editing.validate(saved,duration());mode.value='supply';density.value=String(Math.max(1,Math.min(10,Math.round((points.length-1)/duration()))));draw();return;}}catch{/* Ignore rejected form state; server validates independently. */}starter(true);draw();}
  };
};
