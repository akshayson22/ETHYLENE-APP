/* Shared by the editor, CSV export and simulation worker. No dependencies. */
"use strict";
(function(root) {
  function prepare(points, mode="linear") {
    if(!['linear','smooth'].includes(mode))throw new Error('Unsupported temperature interpolation.');
    const n=points.length, h=[],d=[],slopes=Array(n).fill(0);
    for(let i=0;i<n-1;i++){h.push(points[i+1].day-points[i].day);d.push((points[i+1].temperature-points[i].temperature)/h[i]);}
    if(n===2){slopes[0]=slopes[1]=d[0];}
    else {
      function endpoint(h0,h1,d0,d1) {
        let value=((2*h0+h1)*d0-h0*d1)/(h0+h1);
        if(Math.sign(value)!==Math.sign(d0))value=0;
        else if(Math.sign(d0)!==Math.sign(d1)&&Math.abs(value)>3*Math.abs(d0))value=3*d0;
        return value;
      }
      slopes[0]=endpoint(h[0],h[1],d[0],d[1]);slopes[n-1]=endpoint(h[n-2],h[n-3],d[n-2],d[n-3]);
      for(let i=1;i<n-1;i++) {
        if(d[i-1]===0||d[i]===0||Math.sign(d[i-1])!==Math.sign(d[i]))continue;
        const w1=2*h[i]+h[i-1],w2=h[i]+2*h[i-1];slopes[i]=(w1+w2)/(w1/d[i-1]+w2/d[i]);
      }
    }
    function at(day) {
      if(day<=points[0].day)return points[0].temperature;
      if(day>=points[n-1].day)return points[n-1].temperature;
      let low=0,high=n-1;while(high-low>1){const mid=(low+high)>>1;if(day<points[mid].day)high=mid;else low=mid;}
      const a=points[low].temperature,b=points[high].temperature,t=(day-points[low].day)/h[low];
      if(mode==='linear')return a+(b-a)*t;
      const t2=t*t,t3=t2*t,value=(2*t3-3*t2+1)*a+(t3-2*t2+t)*h[low]*slopes[low]+(-2*t3+3*t2)*b+(t3-t2)*h[low]*slopes[high];
      return Math.max(Math.min(a,b),Math.min(Math.max(a,b),value));
    }
    return {at,slopes};
  }
  if(typeof module!=='undefined')module.exports={prepare};else root.TemperatureInterpolation={prepare};
})(globalThis);
