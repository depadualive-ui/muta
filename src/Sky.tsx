import { useEffect, useRef, useState } from 'react';
import type { Lang } from './i18n';

// Original artwork, 1672 by 941. Image and canvas share the same cover crop.
function islandWeather(layer: HTMLCanvasElement, scene: number) {
  const atlas = new Image();
  atlas.decoding='async';
  atlas.src='/islas/cumulus.webp';
  const sunset = document.createElement('canvas');
  atlas.onload=()=>{
    sunset.width=atlas.naturalWidth;
    sunset.height=atlas.naturalHeight;
    const c=sunset.getContext('2d'); if(!c) return;
    c.drawImage(atlas,0,0);
    c.globalCompositeOperation='source-atop';
    const color=c.createLinearGradient(0,0,0,sunset.height);
    color.addColorStop(0,'#ffb77030');
    color.addColorStop(1,'#ff9b8480');
    c.fillStyle=color;
    c.fillRect(0,0,sunset.width,sunset.height);
  };
  const g=layer.getContext('2d')!;
  let lastSize=0;
  const tau=Math.PI*2;
  const frac=(n:number)=>n-Math.floor(n);
  const limit=(x:number)=>Math.max(0,Math.min(1,x));
  const random=(i:number)=>frac(Math.sin(i*12.1381)*4131.935);
  const drops=Array.from({length:78},(_,i)=>({
    across:random(i+55)-.5, phase:random(i+188), width:random(i+284),
    jitter:random(i+423)*tau, velocity:.8+random(i+904)*.4
  }));
  function cloud(id:number,x:number,y:number,w:number,a:number) {
    if(!atlas.naturalWidth || a<=.002) return;
    g.globalAlpha=a;
    g.drawImage(scene===2 && sunset.width===584 ? sunset:atlas,0,id*224,584,224,x,y,w,w*224/584);
  }
  // Release individual clouds at different depths and let them leave the
  // frame in the same direction. Ramps hide the two ends of each track.
  function bank(t:number,id:number,start:number,end:number,y:number,w:number,velocity:number,alpha:number,phase:number) {
    const travel=frac(t*velocity/(end-start)+phase);
    const x=start+(end-start)*travel;
    const a=alpha*limit(Math.min(travel,1-travel)*4.5);
    cloud(id,x-w*.5,y+Math.sin(phase*59+t*.32)*5,w,a);
  }
  function clouds(t:number) {
    g.save();
    if(scene===0){
      bank(t,1,100,795,106,364,11,.83,.47);
      bank(t,2,60,780,205,252,16,.68,.79);
      bank(t,0,930,1360,89,222,10,.56,.45);
      bank(t,2,1065,1350,151,145,13,.44,.47);
      bank(t,1,-120,615,442,395,14,.91,.48);
      bank(t,0,-220,620,529,468,22,.95,.75);
      bank(t,2,220,811,475,238,15,.74,.67);
      bank(t,1,12,793,520,332,20,.89,.70);
      bank(t,0,-60,840,531,330,19,.83,.42);
      bank(t,0,-290,510,626,527,34,.97,.56);
      bank(t,2,-300,445,733,565,43,.98,.69);
      bank(t,1,-240,467,780,502,31,.96,.28);
    }else if(scene===1){
      bank(t,2,142,750,142,307,12,.84,.42);
      bank(t,0,120,818,197,245,10,.89,.68);
      bank(t,1,445,981,63,193,10,.5,.5);
      bank(t,1,-100,655,318,406,14,.8,.69);
      bank(t,2,-144,795,416,390,21,.78,.76);
      bank(t,0,-155,785,473,347,22,.95,.65);
      bank(t,2,80,725,494,277,19,.96,.34);
      bank(t,1,-150,680,574,437,26,.88,.81);
      bank(t,0,-300,654,620,525,28,.98,.41);
      bank(t,2,-245,680,737,600,39,.94,.47);
    }else{
      bank(t,2,147,955,86,315,11,.42,.68);
      bank(t,2,70,799,197,383,13,.44,.28);
      bank(t,1,8,710,259,202,9,.36,.67);
      bank(t,0,-160,655,387,349,12,.55,.57);
      bank(t,2,-10,915,418,349,15,.55,.81);
      bank(t,2,439,975,439,204,15,.73,.4);
      bank(t,0,-160,769,497,425,20,.71,.37);
      bank(t,2,10,758,539,448,21,.78,.63);
      bank(t,1,-255,530,616,482,34,.68,.5);
    }
    g.restore();
  }

  function falls(t:number,x:number,y:number,w:number,h:number,drift:number,offset:number) {
    const gold=scene===2;
    const light=gold?'#fff9df':'#f8ffff';
    g.save();
    g.translate(x,y);
    g.lineCap='round';
    const ribbon=g.createLinearGradient(0,0,0,h);
    ribbon.addColorStop(0,gold?'#ffebc3cc':'#ecfeffdd');
    ribbon.addColorStop(.24,gold?'#eaafa179':'#60cde9a6');
    ribbon.addColorStop(.69,gold?'#f8c5a356':'#64c3e55c');
    ribbon.addColorStop(1,'#ffffff00');
    g.fillStyle=ribbon;
    g.beginPath();
    g.moveTo(-w*.54,0);
    g.bezierCurveTo(-w*.44,12,drift-w*.65,h*.66,drift-w*.77,h);
    g.lineTo(drift+w*.81,h);
    g.bezierCurveTo(drift+w*.5,h*.63,w*.4,h*.12,w*.55,0);
    g.closePath();g.fill();

    // Water accelerates away from the lip. Use the same trajectory for the
    // head and tail of each strand, so they stretch on the way down.
    const fall=(u:number)=>h*u*(.26+.74*u);
    const lateral=(u:number,d:typeof drops[number])=>drift*u+w*d.across*(.94+.54*u*u)+u*Math.sin(7*u+d.jitter+t*2.7)*w*.054;
    for(const d of drops){
      const u=frac(d.phase+(t+offset)*d.velocity*.91);
      const v=Math.max(0,u-(.04+.124*d.width));
      const foam=Math.abs(d.across)>.34;
      g.strokeStyle=foam||d.width>.37?light:gold?'#d98660':'#218dad';
      g.globalAlpha=(foam?.87:d.width<.38?.53:.74)*limit((1-u)*3.2);
      g.lineWidth=w*(.03+.085*d.width)*(1-.26*u);
      g.beginPath();
      g.moveTo(lateral(v,d),fall(v));
      const mid=(v+u)/2;
      g.quadraticCurveTo(lateral(mid,d),fall(mid),lateral(u,d),fall(u));
      g.stroke();
      if(d.width>.48){
        // Fine droplets leaving the edges of the sheet.
        const side=d.across<0?-1:1;
        g.fillStyle=light;
        g.globalAlpha=limit((1-u)*2.3)*.74;
        g.beginPath();g.arc(drift*u+side*w*(.43+.75*u*d.width),fall(u),w*(.016+.032*d.width),0,tau);g.fill();
      }
    }
    g.globalAlpha=.88;g.strokeStyle=light;g.lineWidth=w*.105;
    g.beginPath();g.moveTo(-w*.54,2);g.quadraticCurveTo(0,-1+Math.sin(t*5),w*.53,1);g.stroke();
    // Slowly rising spray at the level where the stream enters the cloud sea.
    for(let i=0;i<9;i++){
      const u=frac(i/9+t*.46);
      cloud(i%3,drift+w*(Math.sin(i*64)*u-2.1),h*(.88-u*.15),w*(3+1.6*u),.29*Math.sin(u*Math.PI));
    }
    g.restore();
  }

  function swifts(t:number) {
    const flight=frac(.38+t/34);
    const alpha=limit(Math.min(flight,1-flight)*7);
    g.save();
    g.fillStyle=scene===2?'#78494a':'#294b5b';
    for(let i=0;i<5;i++){
      const x=162+flight*680-i*29;
      const y=147+Math.sin(flight*6+i*.33)*46+random(i+12)*47+(scene===2?52:0);
      const size=(.78+.22*Math.sin(t*.21+i))*(.62+random(i+86)*.51);
      const up=3.1+4*Math.sin(t*5.7+i*2.1);
      g.save();g.translate(x,y);g.scale(size,size);g.rotate(.15*Math.cos(i+t*.8));
      g.globalAlpha=alpha*.6;
      g.beginPath();g.moveTo(-10,-up);g.quadraticCurveTo(-4,-up*.8,0,-1);
      g.quadraticCurveTo(5,-up-1,10,-up);g.quadraticCurveTo(5,-up*.55,0,2);
      g.quadraticCurveTo(-5,-up*.61,-10,-up);g.fill();g.restore();
    }
    g.restore();
  }
  function hologram(t:number) {
    g.save();
    g.globalCompositeOperation='screen';
    for(const [x,y,w,h,skew,offset] of [[901,327,171,117,-.092,0],[882,450,148,104,.048,1.65]]){
      const progress=frac((t+offset)/3.6);
      g.save();g.transform(1,skew,.34,1,x,y);
      const px=progress*w;
      const glow=g.createLinearGradient(px-42,0,px,0);
      glow.addColorStop(0,'#66fffe00');glow.addColorStop(1,'#a1ffff98');
      g.globalAlpha=.84*Math.sin(Math.PI*progress);
      g.fillStyle=glow;g.fillRect(Math.max(0,px-42),1,Math.min(px,42),h-3);
      g.fillStyle='#beffff';g.fillRect(px,1,1.8,h-3);g.restore();
    }
    g.restore();
  }
  function leaves(t:number) {
    g.save();
    for(let i=0;i<11;i++){
      const u=frac(t*(.071+.042*random(i+7))+i*.173);
      const size=5+random(i+2)*8;
      const x=1577-random(i+45)*546-u*376+Math.sin(u*11+i*2.5)*53;
      const y=52+u*790+Math.sin(13*u+i)*30;
      const visible=limit(Math.max(1088-x,x-1460,171-y,y-518)/54);
      if(!visible) continue;
      g.save();g.translate(x,y);g.rotate(u*9+i+.3*Math.cos(t*2+i));
      g.scale(size,size*Math.sin(i+u*18));
      g.globalAlpha=.81*visible*Math.sin(u*Math.PI);
      g.fillStyle=['#e97c13','#ffb022','#bf5220'][i%3];
      g.beginPath();g.moveTo(-1,0);g.quadraticCurveTo(.12,-1,1,.03);g.quadraticCurveTo(0,.84,-1,0);g.fill();
      g.fillStyle='#ffda7c';g.fillRect(-.9,-.03,1.9,.055);g.restore();
    }
    g.restore();
  }
  return (time:number,width:number)=>{
    const size=Math.max(800,Math.min(1856,Math.round(width*Math.min(devicePixelRatio,1.7))));
    if(lastSize!==size){
      layer.width=lastSize=size;
      layer.height=Math.round(size*941/1672);
      g.setTransform(size/1672,0,0,layer.height/941,0,0);
    }
    g.clearRect(0,0,1672,941);
    g.save();
    clouds(time);
    swifts(time);
    if(scene===0){
      falls(time,678,430,24,190,-7,0);
      falls(time,1405,207,4,50,5,.3);
    }else if(scene===1){
      falls(time,689,411,18,112,-3,.2);
      falls(time,813,362,11,94,-3,.7);
      falls(time,703,682,7,50,-7,.42);
      hologram(time);
    }else{
      falls(time,889,385,19,116,-7,.4);
      leaves(time);
    }
    g.restore();
  };
}

const motionQuery = '(prefers-reduced-motion: reduce)';
export function Sky({ art, lang }: { art:'hero'|'mut'|'tuki'; lang:Lang }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [paused,setPaused] = useState(() => matchMedia(motionQuery).matches || localStorage.getItem('muta-sky') === 'off');
  useEffect(() => {
    const preference = matchMedia(motionQuery);
    function followSystem() { setPaused(preference.matches || localStorage.getItem('muta-sky') === 'off'); }
    preference.addEventListener('change',followSystem);
    return () => preference.removeEventListener('change',followSystem);
  }, []);
  useEffect(() => {
    const canvas=ref.current;
    if (!canvas || paused || !canvas.getContext('2d')) return;
    const paint=islandWeather(canvas,art === 'hero' ? 0 : art === 'mut' ? 1 : 2);
    let elapsed=0, previous=0, frame=0, visible=false;
    const draw=(now:number) => {
      frame=requestAnimationFrame(draw);
      if (now-previous<31) return;
      elapsed+=Math.min(.06,(now-previous)/1000);
      previous=now;
      paint(elapsed,Math.max(canvas.clientWidth,canvas.clientHeight*1672/941));
    };
    function sync(){
      const play=visible && !document.hidden && !document.querySelector('dialog[open]');
      if(play && !frame){ previous=performance.now(); frame=requestAnimationFrame(draw); }
      if(!play){ cancelAnimationFrame(frame); frame=0; }
    }
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();});
    observer.observe(canvas);
    const dialogs=new MutationObserver(sync);
    dialogs.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});
    document.addEventListener('visibilitychange',sync);
    return ()=>{
      cancelAnimationFrame(frame);
      dialogs.disconnect();observer.disconnect();
      document.removeEventListener('visibilitychange',sync);
    };
  },[paused,art]);
  const label=lang==='en'?(paused?'Play scenery':'Pause scenery'):(paused?'Animar paisaje':'Pausar paisaje');
  return <>
    <div className={'sky sky-'+art} aria-hidden="true">
      <img src={'/islas/'+art+'.webp'} width="1672" height="941" alt="" draggable="false" />
      <canvas ref={ref} hidden={paused}/>
    </div>
    <button type="button" className="still" title={label} aria-label={label} onClick={()=>{
      localStorage.setItem('muta-sky',paused?'on':'off'); setPaused(!paused);
    }}><svg aria-hidden="true" width="15" height="15" viewBox="0 0 20 20" fill="currentColor">
       <path d={paused?'M5 2 17 10 5 18Z':'M4 3H8V17H4ZM12 3H16V17H12Z'}/>
    </svg></button>
  </>;
}
