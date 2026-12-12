/* Pure, bounded profile edits. No DOM, storage, timers or network requests. */
"use strict";
(function(root) {
  const MAX_POINTS=151;
  const interpolation=typeof module!=='undefined'?require('./temperature-interpolation.js'):root.TemperatureInterpolation;
  const epsilon=end=>Math.max(1e-12,end*1e-10);
  const copy=points=>points.map(point=>({day:point.day,temperature:point.temperature}));

  function duration(end) {
    if(!Number.isFinite(end)||end<=0||end>15)throw new Error('Choose a duration greater than zero and no longer than 15 days.');
    if(end<=1e-12)throw new Error('This duration is too short to keep distinct start and end changes.');
  }
  function coordinate(day,temperature,end) {
    if(!Number.isFinite(day)||day<0||day>end)throw new Error('Choose a time within the simulation duration.');
    if(!Number.isFinite(temperature)||temperature<0||temperature>30)throw new Error('Choose a temperature from 0 to 30 °C.');
  }
  function validate(points,end) {
    duration(end);
    if(!Array.isArray(points)||points.length<2||points.length>MAX_POINTS)throw new Error('A profile needs 2 to 151 changes, including its endpoints.');
    let previous=-Infinity;
    for(const point of points) {
      if(!point||typeof point!=='object')throw new Error('Invalid temperature change.');
      coordinate(point.day,point.temperature,end);
      if(point.day-previous<=epsilon(end))throw new Error('Temperature changes need distinct, increasing times.');
      previous=point.day;
    }
    if(points[0].day!==0||Math.abs(points[points.length-1].day-end)>epsilon(end))throw new Error('Keep the first change at day zero and the last at the simulation end.');
    const result=copy(points);
    result[result.length-1].day=end;
    return result;
  }
  function indexOf(points,index) {
    if(!Number.isInteger(index)||index<0||index>=points.length)throw new Error('Select an existing temperature change.');
  }
  function insert(points,point) {
    const index=points.findIndex(existing=>existing.day>point.day);
    const selected=index<0?points.length:index;
    points.splice(selected,0,point);
    return {points,selected};
  }
  function add(points,day,temperature,end) {
    const next=validate(points,end);
    coordinate(day,temperature,end);
    const existing=next.findIndex(point=>Math.abs(point.day-day)<=epsilon(end));
    // Selecting an existing time must never overwrite its accepted temperature.
    if(existing>=0)return {points:next,selected:existing};
    if(next.length===MAX_POINTS)throw new Error('This profile already has 151 changes. Remove one before adding another.');
    return insert(next,{day,temperature});
  }
  function move(points,index,day,temperature,end) {
    const next=validate(points,end);
    indexOf(next,index);coordinate(day,temperature,end);
    if(index===0||index===next.length-1) {
      next[index].temperature=temperature;
      return {points:next,selected:index};
    }
    next.splice(index,1);
    if(next.some(point=>Math.abs(point.day-day)<=epsilon(end)))throw new Error('A change already exists at this time. Choose another time or edit that change.');
    return insert(next,{day,temperature});
  }
  function remove(points,index,end) {
    const next=validate(points,end);
    indexOf(next,index);
    if(index===0||index===next.length-1)throw new Error('The start and end changes keep the full simulation window and cannot be removed.');
    next.splice(index,1);
    return {points:next,selected:Math.min(index,next.length-1)};
  }
  function resize(points,end) {
    duration(end);
    const oldEnd=Array.isArray(points)&&points.length?points[points.length-1]?.day:NaN;
    const next=validate(points,oldEnd);
    if(end===oldEnd)return {points:next,selected:next.length-1};
    if(end>oldEnd) {
      if(next.length===MAX_POINTS)throw new Error('Extending this profile needs another endpoint. Remove a change first; no accepted changes were dropped.');
      next.push({day:end,temperature:next[next.length-1].temperature});
      return {points:next,selected:next.length-1};
    }
    const temperature=interpolation.prepare(next,'smooth').at(end);
    const kept=next.filter(point=>point.day===0||point.day<end-epsilon(end));
    kept.push({day:end,temperature});
    return {points:kept,selected:kept.length-1};
  }
  const api={add,move,remove,resize,validate,MAX_POINTS};
  if(typeof module!=='undefined')module.exports=api;else root.ProfileEditing=api;
})(globalThis);
