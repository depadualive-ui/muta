'use strict';
const one = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const mobileMenu = one('.menu');
const nav = one('#nav');
const hero = one('.hero');
const progress = one('.progress');

function showMenu(open) {
  mobileMenu.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('open', open);
}
mobileMenu.onclick = event => {
  const opening = !nav.classList.contains('open');
  showMenu(opening);
  if (opening && event.detail === 0) one('a',nav).focus();
};
document.addEventListener('click', event => {
  if (!event.target.closest('.menu')) showMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    showMenu(false);
    mobileMenu.focus();
  }
});
one('.masthead').addEventListener('focusout', event => {
  if (!event.currentTarget.contains(event.relatedTarget)) showMenu(false);
});
const links = all('#nav a');
const sections = hero ? links.map(link => one(link.hash)) : [];
function syncNav() {
  document.body.classList.toggle('scrolled', scrollY > 50);
  if (progress) progress.style.scale = Math.min(1, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)) + ' 1';
  if (!hero) return;
  let index = 0;
  sections.forEach((element, i) => {
    if (element.getBoundingClientRect().top <= innerHeight * .42) index = i;
  });
  if (!links[index].hasAttribute('aria-current')) {
    links.forEach(link => link.removeAttribute('aria-current'));
    links[index].setAttribute('aria-current', 'location');
  }
}
addEventListener('scroll', syncNav, {passive:true});
addEventListener('resize', syncNav);
syncNav();

if (hero) {
  initShowcase();
  initCase();
  revealOnScroll();
}

function revealOnScroll() {
  if (!('IntersectionObserver' in window) || reduce.matches) return;
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      target.classList.remove('later');
      observer.unobserve(target);
    }
  }, { rootMargin:'0px 0px 3% 0px' });
  all('[data-reveal]').forEach(node => {
    if (node.getBoundingClientRect().top > innerHeight) node.classList.add('later');
    observer.observe(node);
  });
}

function initCase() {
  function expand(card, open) {
    const button = one('.expand',card);
    button.setAttribute('aria-expanded',String(open));
    button.setAttribute('aria-label',(open ? 'Cerrar' : 'Ver') + ' ficha de ' + one('h3',card).textContent);
    one('.access',card).inert = !open;
    one('.portrait-copy',card).inert = open;
  }
  all('.portrait').forEach(card => {
    const button = one('.expand',card);
    button.onclick = () => expand(card, button.getAttribute('aria-expanded') !== 'true');
    card.onkeydown = event => {
      if (event.key === 'Escape') { expand(card,false); button.focus(); }
    };
  });
  one('.headline a[href="#tuki"]').onclick = () => expand(one('#tuki'),true);
  const choices = one('.choices'), reset = one('.reset');
  const label = one('.case-result strong'), details = one('.case-result p');
  const initial = [label.textContent,details.textContent];
  const outcomes = [
    ['Corrección aprobada','La nómina simulada pasa de 0 a 4 horas extra. La decisión queda vinculada al registro de jornada.'],
    ['Revisión solicitada','El caso vuelve al equipo de nómina para validar las horas. El borrador sigue sin cambios.'],
    ['Propuesta descartada','El borrador conserva las 0 horas extra. El caso se cierra sin aplicar la propuesta de Mut.']
  ];
  function update(choice) {
    const done = choice !== null;
    [label.textContent,details.textContent] = done ? outcomes[choice] : initial;
    choices.hidden = done;
    reset.hidden = !done;
    (done ? reset : one('button',choices)).focus({preventScroll:true});
  }
  all('[data-choice]').forEach(button => button.onclick = () => update(+button.dataset.choice));
  reset.onclick = () => update(null);
}

function initShowcase() {
  const panel = one('.player'), sound = one('.sound'), pause = one('.motion');
  const worlds = all('.world'), copy = all('.headline');
  const stage = one('.panorama');
  let scene = 0, visible = true, muted = true, paused = reduce.matches;
  const wind = breeze(one('.wind'), stage);
  let synth;
  const refresh = () => {
    const active = visible && !document.hidden && !panel.open;
    hero.classList.toggle("resting",!active);
    wind.setActive(active && !paused);
    if (synth) synth.setActive(active && !muted,scene);
  };
  function motion(off) {
    paused = off;
    document.body.classList.toggle('paused', off);
    pause.title = off ? 'Activar animaciones' : 'Pausar animaciones';
    pause.setAttribute('aria-label', pause.title);
    refresh();
  }
  motion(paused);
  reduce.addEventListener('change', e => motion(e.matches));
  pause.onclick = () => motion(!paused);
  if (!window.AudioContext && !window.webkitAudioContext) sound.hidden = true;
  sound.onclick = () => {
    synth ??= soundscape();
    muted = !muted;
    sound.setAttribute('aria-pressed',String(!muted));
    sound.title = muted ? 'Activar música' : 'Silenciar música';
    refresh();
  };
  function select(index) {
    const moveFocus = document.activeElement.closest('.world,.headline');
    scene = (index + worlds.length) % worlds.length;
    hero.dataset.scene = scene;
    worlds.forEach((world,i) => {
      for (const item of [world,copy[i]]) {
        item.inert = i !== scene;
        item.classList.toggle('is-active', i === scene);
      }
    });
    one('.meter b').textContent = '0'+(scene+1);
    one('.meter i').style.translate = 100*scene+'% 0';
    if (moveFocus) one('[data-dir="1"]').focus({preventScroll:true});
    if (synth && !muted) synth.chime(scene);
  }
  all('a[href="#inicio"]').forEach(link => link.addEventListener('click', () => select(0)));
  all('[data-dir]').forEach(button => button.onclick = () => select(scene + Number(button.dataset.dir)));
  all('[data-go]').forEach(button => button.onclick = () => select(Number(button.dataset.go)));
  hero.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      select(scene + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });
  let origin;
  hero.addEventListener('touchstart', event => {
    origin = event.touches.length === 1 ? event.touches[0] : null;
  },{passive:true});
  hero.addEventListener('touchend', event => {
    if (!origin) return;
    const touch = event.changedTouches[0];
    const x = touch.clientX - origin.clientX, y = touch.clientY - origin.clientY;
    if (Math.abs(x)>55 && Math.abs(x)>2*Math.abs(y)) select(scene + (x>0 ? -1 : 1));
    origin = null;
  },{passive:true});
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {visible=entry.isIntersecting;refresh()}).observe(hero);
  }
  document.addEventListener('visibilitychange',refresh);
  initPlayer(panel,refresh);
}

// Each film keeps its original Spanish captions. A Blob also works on file://.
function initPlayer(panel, refresh) {
  const videos = [
    {file:'pelicula', title:'Muta en 90 segundos', text:`WEBVTT

00:00.685 --> 00:03.690
Muta es un sistema de inteligencia artificial

00:03.725 --> 00:06.470
que ayuda a tu empresa a delegar el trabajo
que se repite.

00:08.405 --> 00:11.110
Tu equipo conserva el control sobre las
decisiones.

00:13.345 --> 00:17.580
Un Mut es un agente de inteligencia
artificial con un encargo continuo.

00:18.105 --> 00:21.440
Trabaja con tus reglas y consulta las fuentes
que le autorizas.

00:22.245 --> 00:25.160
Le pides a un Mut que revise el cierre de
cada mes.

00:26.825 --> 00:30.760
Cuando llega el momento, comprueba los datos
y te deja un caso preparado,

00:31.045 --> 00:32.950
con la evidencia y una propuesta.

00:34.075 --> 00:35.810
Tu equipo lo revisa y decide.

00:37.615 --> 00:39.350
Veamos la nómina de septiembre.

00:42.275 --> 00:46.340
El Mut compara el borrador con el registro de
jornada y el convenio.

00:46.725 --> 00:50.460
En el registro aparecen cuatro horas extra
que faltan en la nómina.

00:52.015 --> 00:55.200
El Mut adjunta la evidencia y propone
incluirlas.

00:57.485 --> 01:02.190
La responsable de nómina abre el caso y
comprueba de dónde sale la diferencia.

01:03.495 --> 01:07.450
Puede aprobar la corrección, rechazarla o
pedir más información.

01:07.955 --> 01:10.780
El cambio queda en espera hasta que ella lo
aprueba.

01:11.105 --> 01:13.900
Su decisión queda registrada junto a la
evidencia.

01:15.515 --> 01:19.640
En el siguiente cierre, el Mut puede
consultar cómo se resolvió el caso.

01:20.025 --> 01:24.970
El mismo sistema sirve para otros encargos,
en facturación o en atención al cliente.

01:26.255 --> 01:29.570
Muta. Trabajo delegado. Decisión humana.
`},
    {file:'espacios', title:'Dos mundos separados', text:`WEBVTT

00:00.000 --> 00:08.000
Muta no es un chatbot. Es el lugar donde viven dos agentes distintos.

00:08.000 --> 00:20.000
A la izquierda, Mut. El agente de la empresa. Recibe una solicitud, la clasifica y prepara una asignación. El equipo revisa. La persona decide.

00:20.000 --> 00:32.000
A la derecha, Tuki. Tu asistente personal. Correo, agenda y briefing. Solo accede a lo que tú autorizas.

00:32.000 --> 00:44.000
Tuki no ve las asignaciones de Mut. Mut no ve tu Gmail personal. La frontera no es un detalle: es el producto.

00:44.000 --> 00:54.000
Una empresa. Una persona. Dos agentes. Una sola Muta.

00:54.000 --> 01:00.000
Mut para la empresa. Tuki para ti. Muta para ambos.
`},
    {file:'sistema', title:'El sistema', text:`WEBVTT

00:00.480 --> 00:02.230
Muta no es un chatbot.

00:02.620 --> 00:05.250
Es el lugar donde viven los agentes de tu empresa.

00:05.640 --> 00:09.160
Un espacio de trabajo local para delegar el trabajo que se repite.

00:09.530 --> 00:10.610
La IA prepara.

00:10.950 --> 00:12.340
La persona decide.

00:14.150 --> 00:15.150
Dos motores.

00:15.620 --> 00:17.210
Qwen entiende el texto.

00:17.710 --> 00:19.940
Qwen VL lee documentos.

00:20.420 --> 00:22.840
El trabajo no sale de tu infraestructura.

00:25.150 --> 00:26.920
Mut trabaja para la empresa.

00:27.340 --> 00:28.620
Tuki trabaja para ti.

00:29.190 --> 00:30.630
Dos ámbitos separados.

00:30.920 --> 00:32.180
Una sola interfaz.

00:36.150 --> 00:37.950
La IA prepara el caso.

00:38.250 --> 00:39.470
La persona aprueba.

00:39.790 --> 00:41.230
Todo queda registrado.
`},
    {file:'empresa', title:'Mut y la empresa', text:`WEBVTT

00:00.480 --> 00:02.430
Mut es el agente de la empresa.

00:02.730 --> 00:04.310
No es un asistente personal.

00:04.790 --> 00:06.900
Es un rol con una cartera de casos.

00:10.150 --> 00:12.570
Mut.infra recibe una solicitud,

00:12.960 --> 00:16.440
la clasifica y decide qué departamento debe resolverla.

00:16.900 --> 00:18.300
Crea una asignación.

00:22.150 --> 00:27.260
El caso llega al equipo con evidencia, procedimiento, propuesta y SLA.

00:27.660 --> 00:28.830
No empieza de cero.

00:33.150 --> 00:34.100
Mut propone.

00:34.500 --> 00:36.570
La persona aprueba o rechaza.

00:37.070 --> 00:39.240
Nada se ejecuta sin una persona.
`},
    {file:'personal', title:'Un día con Tuki', text:`WEBVTT

00:00.480 --> 00:02.000
Tuki trabaja para ti.

00:02.130 --> 00:03.270
No para la empresa.

00:03.490 --> 00:06.280
Es tu asistente personal dentro de Muta.

00:10.150 --> 00:14.230
Prepara tu briefing, revisa tu agenda y te ayuda con el correo.

00:14.380 --> 00:16.030
Lo importante, primero.

00:22.150 --> 00:24.220
Solo accede a lo que autorizas.

00:24.370 --> 00:27.450
Puedes vincular o desvincular Google cuando quieras.

00:27.630 --> 00:28.700
Tú decides.

00:33.150 --> 00:35.780
Tuki no ve la infraestructura de la empresa.

00:36.000 --> 00:38.090
Tampoco recibe asignaciones de Mut.

00:38.240 --> 00:40.150
Son dos ámbitos distintos.
`},
    {file:'nomina', title:'Horas extra de septiembre', text:``}
  ];
  const video = one('video',panel);
  let id, url;
  function clear() {
    video.pause();
    video.replaceChildren();
    video.removeAttribute('src');
    if (url) URL.revokeObjectURL(url);
    url = null;
  }
  function show(next) {
    clear();
    id = next;
    const {file,title,text} = videos[next];
    one('#film-title').textContent = title;
    video.setAttribute('aria-label', title + (text ? '' : '. Sin audio. El registro recoge cuatro horas extra y el borrador, cero.'));
    video.src = 'assets/islas/' + file + '.mp4';
    one('.film-footer a').href = video.src;
    if (text) {
      const cc = document.createElement('track');
      cc.kind = 'captions';
      cc.label = 'Español';
      cc.srclang = 'es';
      cc.src = url = URL.createObjectURL(new Blob([text],{type:'text/vtt'}));
      video.appendChild(cc);
    }
    if (!panel.open) panel.showModal();
    refresh();
    video.play().catch(() => { /* Native controls allow manual start. */ });
  }
  all('[data-film]').forEach(link => link.addEventListener('click',event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || !panel.showModal) return;
    event.preventDefault();
    show(+link.dataset.film);
  }));
  panel.addEventListener('close', () => {clear();video.load();refresh()});
  one('.film-header button').onclick = () => panel.close();
  one('.film-footer button').onclick = () => show(id < 4 ? id + 1 : 0);
  panel.onclick = ({target}) => {if (target === panel) panel.close()};
}

// Distances below refer to the illustration's 1672 × 941 coordinate system.
// Each sprite is an illuminated 3D volume baked in video-islas/atmosphere.cjs.
function islandWeather(stage) {
  const atlas = new Image();
  atlas.decoding='async';
  atlas.src='assets/islas/cumulus.webp';
  const layers = all('.terrain',stage);
  const sunset = document.createElement('canvas');
  atlas.onload=()=>{
    sunset.width=atlas.naturalWidth;
    sunset.height=atlas.naturalHeight;
    const c=sunset.getContext('2d');
    c.drawImage(atlas,0,0);
    c.globalCompositeOperation='source-atop';
    const color=c.createLinearGradient(0,0,0,sunset.height);
    color.addColorStop(0,'#ffb77030');
    color.addColorStop(1,'#ff9b8480');
    c.fillStyle=color;
    c.fillRect(0,0,sunset.width,sunset.height);
  };
  // Only the active landscape has a canvas. It inherits the camera, crop,
  // responsive mask and the foreground text scrim of the original scene.
  const layer=document.createElement('canvas');
  layer.className='weather';
  layer.setAttribute('aria-hidden','true');
  const g=layer.getContext('2d');
  if(!g) return ()=>{};
  let scene=-1, lastSize=0;
  const tau=Math.PI*2;
  const frac=n=>n-Math.floor(n);
  const limit=x=>Math.max(0,Math.min(1,x));
  const random=i=>frac(Math.sin(i*12.1381)*4131.935);
  const drops=Array.from({length:78},(_,i)=>({
    across:random(i+55)-.5, phase:random(i+188), width:random(i+284),
    jitter:random(i+423)*tau, velocity:.8+random(i+904)*.4
  }));
  function cloud(id,x,y,w,a) {
    if(!atlas.naturalWidth || a<=.002) return;
    g.globalAlpha=a;
    g.drawImage(scene===2 && sunset.width===584 ? sunset:atlas,0,id*224,584,224,x,y,w,w*224/584);
  }
  // Release individual clouds at different depths and let them leave the
  // frame in the same direction. Ramps hide the two ends of each track.
  function bank(t,id,start,end,y,w,velocity,alpha,phase) {
    const travel=frac(t*velocity/(end-start)+phase);
    const x=start+(end-start)*travel;
    const a=alpha*limit(Math.min(travel,1-travel)*4.5);
    cloud(id,x-w*.5,y+Math.sin(phase*59+t*.32)*5,w,a);
  }
  function clouds(t) {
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

  function falls(t,x,y,w,h,drift,offset) {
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
    const fall=u=>h*u*(.26+.74*u);
    const lateral=(u,d)=>drift*u+w*d.across*(.94+.54*u*u)+u*Math.sin(7*u+d.jitter+t*2.7)*w*.054;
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

  function swifts(t) {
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
  function hologram(t) {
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
  function leaves(t) {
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
  return (time,index,width)=>{
    if(scene!==index){
      scene=index;
      layers[index].append(layer);
    }
    const size=Math.max(800,Math.min(1856,Math.round(width*Math.min(devicePixelRatio,1.7))));
    if(lastSize!==size){
      layer.width=lastSize=size;
      layer.height=Math.round(size*941/1672);
      g.setTransform(size/1672,0,0,layer.height/941,0,0);
    }
    g.clearRect(0,0,1672,941);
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
  };
}

// Wind, pollen and small paired wings are drawn independently of the backdrop.
function breeze(canvas, stage) {
  const weather = islandWeather(stage);
  const g = canvas.getContext('2d');
  let width, height, running = false, frame, last = 0, time = 0;
  let wink = 0, release;
  all('.tag').forEach(tag => tag.addEventListener('pointerenter', () => {
    clearTimeout(release);
    wink = Number(tag.dataset.go);
    release = setTimeout(()=>{wink=0},420);
  }));
  let mx = 0, my = 0, x = 0, y = 0;
  function fit() {
    width = hero.clientWidth;
    height = hero.clientHeight;
    const dpr = Math.min(1.6,devicePixelRatio);
    canvas.width = width*dpr;
    canvas.height = height*dpr;
    g.setTransform(dpr,0,0,dpr,0,0);
  }
  fit();
  addEventListener('resize', fit);
  hero.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    mx = e.clientX/width-.5;
    my = (e.clientY-hero.getBoundingClientRect().top)/height-.5;
  });
  hero.addEventListener('pointerleave', () => { mx=my=0 });
  const motes = Array.from({length:74}, () => ({
    u:Math.random(), v:Math.random(), r:.6+Math.random()*1.7,
    speed:6+Math.random()*19, offset:Math.random()*Math.PI*2
  }));
  function butterfly(s, u, v, size, reverse) {
    const mobile = width<=700;
    const cx = width*u + Math.sin(s*.64)*(mobile?14:35) + Math.cos(s*1.6)*8 - x*24;
    const cy = height*v + Math.cos(s*.91)*19+Math.sin(s*2.7)*6-y*14;
    const flap = .1+.9*Math.abs(Math.cos(s*9.8));
    g.save();
    g.translate(cx,cy);
    g.rotate((reverse?-1:1)*.52+Math.sin(s*1.5)*.24);
    g.scale(size*flap,size);
    for(const sign of [-1,1]){
      g.save();
      g.scale(sign,1);
      g.beginPath();
      g.moveTo(0,0);
      g.bezierCurveTo(13,-22,19,-9,7,0);
      g.bezierCurveTo(14,7,3,11,0,0);
      g.fillStyle=sign===1?'#ff8b18':'#f35913';
      g.strokeStyle='#8c4716';
      g.lineWidth=.9;
      g.stroke();g.fill();
      g.restore();
    }
    g.restore();
  }
  function draw(now) {
    frame = requestAnimationFrame(draw);
    if (now-last < 31) return;
    time += Math.min(.06,(now-last)/1000);
    last = now;
    x += (mx-x)*.065;
    y += (my-y)*.065;
    const zoom = 1.018+.006*Math.sin(time*.49);
    stage.style.setProperty('--camera','translate3d('+(-x*width*.009)+'px,'+(-y*height*.008)+'px,0) scale('+zoom+')');
    g.clearRect(0,0,width,height);
    const art = one('.is-active .terrain',stage);
    weather(time,+hero.dataset.scene,stage.clientWidth);
    const bounds = art.getBoundingClientRect();
    const origin = canvas.getBoundingClientRect();
    if (Number(getComputedStyle(art.parentElement).opacity) > .98) {
      g.save();
      g.translate(bounds.left-origin.left,bounds.top-origin.top);
      g.scale(bounds.width/1672,bounds.height/941);
      visor(g,['hero','mut','tuki'][+hero.dataset.scene],time,wink);
      g.restore();
    }
    const phone = width<=700;
    const floor = phone ? height*.49 : 0;
    const field = height-floor;
    for(const m of motes) {
      const px = (width*(phone?m.u:.35+.65*m.u) + time*m.speed + 14*Math.cos(time+m.offset))%width;
      const py = floor+field-((field*m.v+time*m.speed*.55)%field);
      if(!phone && px < width*.33) continue;
      g.globalAlpha = (.37+.33*Math.sin(time*1.7+m.offset)) * Math.min(1,Math.abs(py-floor)/60);
      g.fillStyle = m.offset<3?'#fff':'#ffe276';
      g.beginPath();g.arc(px-x*12,py-y*10,m.r,0,Math.PI*2);g.fill();
    }
    g.globalAlpha=.95;
    butterfly(time,phone?.32:.48,phone?.82:.67,phone?.5:.8,false);
    butterfly(time*.79+4,phone?.9:.72,phone?.57:.19,phone?.48:.61,true);
    g.globalAlpha=1;
  }
  return {setActive(enabled) {
    if (enabled === running) return;
    running = enabled;
    if (running) {last = performance.now(); frame = requestAnimationFrame(draw)}
    else {
      cancelAnimationFrame(frame);
      g.clearRect(0,0,width,height);
    }
  }};
}

// Islas de Muta · original sixteen-bar score, 114 bpm with swung eighths.
function islandMusic(ctx, output) {
  const beat = 60 / 114, duration = 4 * beat;
  const when = step => (step + (step % 2 ? .11 : 0)) * beat / 2;
  const hz = key => 440 * 2 ** ((key - 69) / 12);
  const wave = partials => ctx.createPeriodicWave(new Float32Array(partials.length), new Float32Array(partials));
  const wood = wave([0, 1, .17, .04, .1]), pluck = wave([0, 1, .45, .22, .08, .055, .025]);
  const reed = wave([0, 1, .035, .145, .012, .04]), round = wave([0, 1, .34, .095]);
  const echo = ctx.createDelay(1), reflection = ctx.createGain();
  echo.delayTime.value = beat * .75;
  reflection.gain.value = .105;
  echo.connect(reflection).connect(output);

  function note(key, at, length, level, shape, rise = .006, bend = 0, send = false) {
    const source = ctx.createOscillator(), env = ctx.createGain();
    if (shape) source.setPeriodicWave(shape);
    source.frequency.value = hz(key);
    if (bend) {
      source.detune.setValueAtTime(bend, at);
      source.detune.exponentialRampToValueAtTime(1, at + .07);
    }
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(level, at + rise);
    env.gain.exponentialRampToValueAtTime(level * .18, at + length * .53);
    env.gain.exponentialRampToValueAtTime(.00001, at + length);
    source.connect(env).connect(output);
    if (send) env.connect(echo);
    source.start(at);
    source.stop(at + length);
  }

  // Reuse two short, filtered noise samples for the shaker and handclap.
  function percussion(clap) {
    const rate = ctx.sampleRate, sample = ctx.createBuffer(1, Math.round(rate * .17), rate);
    const data = sample.getChannelData(0);
    let lo = 0, hi = 0, seed = 173;
    for (let i=0; i<data.length; i++) {
      const t = i/rate, x = (seed = seed * 16807 % 2147483647)/1073741824 - 1;
      lo += (x-lo) * (1-Math.exp(-2*Math.PI*1100/rate));
      hi += (x-hi) * (1-Math.exp(-2*Math.PI*6300/rate));
      const strikes = t < .026 ? Math.exp(-(t % .013)*210) : .93 * Math.exp(-(t-.026)*43);
      data[i] = clap ? (hi-lo)*strikes : (x-hi)*Math.min(t*90,1)*Math.exp(-t*36);
    }
    return sample;
  }
  const palms = percussion(true), shaker = percussion(false);
  function hit(buffer, at, volume, pitch = 1) {
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = pitch;
    gain.gain.value = volume;
    source.connect(gain).connect(output);
    source.start(at);
  }
  // Root, fifth, then close voicings for the offbeat chords.
  const harmony = [
    [38,45,57,62,66,71], [35,42,57,62,66,69], [31,38,59,62,66,69], [33,40,57,61,64,69],
    [40,47,55,59,62,66], [42,49,57,61,64,69], [31,38,55,59,62,69], [33,40,55,61,64,69]
  ];
  const changes = [0,1,2,3, 0,1,4,7, 4,5,6,3, 1,6,7,0];
  // Each pair gives an eighth-note position and a MIDI pitch. Gaps let the bass answer.
  const melody = [
    [0,74, 2,78, 3,81, 5,83, 6,81], [0,78, 3,74, 5,71, 7,73],
    [0,74, 2,79, 3,78, 5,76, 6,74], [1,73, 2,76, 4,69, 7,76],
    [0,78, 2,81, 3,83, 5,86, 6,81], [0,78, 1,76, 2,74, 5,71],
    [0,76, 2,79, 4,83, 5,81, 7,79], [0,76, 3,73, 4,69, 6,73],
    [0,71, 1,74, 3,76, 6,79], [0,81, 2,78, 5,76, 7,73],
    [0,74, 1,78, 3,79, 6,83], [0,81, 2,76, 4,73, 7,69],
    [0,71, 2,74, 3,78, 5,81, 6,78], [0,79, 3,78, 5,74, 7,71],
    [0,73, 2,76, 3,79, 5,81, 6,85], [0,86, 3,81, 4,78, 6,74]
  ];
  function playBar(number, start, scene) {
    const bar = number % melody.length, chord = harmony[changes[bar]];
    const time = i => start + when(i);
    const bridge = bar >= 8 && bar < 12;
    for (const i of [0,4]) {
      note(35, time(i), .28, .072, null, .004, 1390);
      note(chord[i===4 ? 1 : 0], time(i)+.012, .53, .096, round, .012);
    }
    if (!bridge) note(chord[0]+12, time(3), .24, .047, round);
    if (bar%2 || scene===1) note(chord[1], time(7), .23, .052, round);
    for (const i of [2,6]) {
      hit(palms, time(i)+.012, bridge ? .029 : .052, i===2 ? .95 : 1.07);
      note(62, time(i), .11, .018, wood);
    }
    for (let i=0;i<8;i++) {
      if (!bridge || i%2) hit(shaker,time(i),i%2 ? .031 : .013,i%2 ? .94 : 1.14);
    }
    for (const i of (bridge ? [1,5] : [1,3,5,7])) {
      chord.slice(2).forEach((key,j)=>note(key,time(i)+.009*j,i===5 ? .37 : .26,i%4===1 ? .022 : .014,pluck));
    }
    const phrase = melody[bar];
    for (let j=0;j<phrase.length;j+=2) {
      const i=phrase[j], key=phrase[j+1], at=time(i);
      const long = (phrase[j+2] ?? 8) - i >= 2;
      const soft = bridge || scene===2;
      note(key,at,long ? .59 : .34,i%2 ? .067 : .085,soft ? reed : wood,soft ? .025 : .005,soft ? 46 : 0,true);
      note(key+12,at,.15,soft ? .007 : .017,null);
      if (long && scene===1) note(key-12,at+.013,.4,.024,pluck);
    }
    if (bar%4===3) {
      for (const i of [5,6,7]) hit(shaker,time(i)+.115,.023,1.22);
    }
  }
  function chime(scene, at, bar) {
    const chord = harmony[changes[bar%changes.length]];
    const order = [[2,3,4],[4,2,3],[4,3,2]][scene];
    order.forEach((v,i)=>note(chord[v]+12,at+i*beat/3,.48,.042,wood,.008,0,true));
  }
  return {duration,playBar,chime};
}

function soundscape() {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  const music = islandMusic(ctx,master);
  let bar=0, next=0, timer=null, stopTimer=null, scene=0, lastChime=-1;
  function schedule() {
    if (next < ctx.currentTime) next = ctx.currentTime+.035;
    if (next <= ctx.currentTime+.18) {
      music.playBar(bar++,next,scene);
      next += music.duration;
    }
  }
  return {
    chime(n) {
      scene=n;
      if (timer!==null && ctx.currentTime-lastChime>.36) {
        lastChime=ctx.currentTime;
        music.chime(n,lastChime+.015,Math.max(0,bar-1));
      }
    },
    setActive(on,n) {
      scene=n;
      if (on === (timer!==null)) return;
      clearTimeout(stopTimer);
      const now=ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(on ? .68 : 0,now,on ? .028 : .012);
      if (on) {
        ctx.resume().catch(()=>{});
        schedule();
        timer=setInterval(schedule,80);
      } else {
        clearInterval(timer);
        timer=null;
        stopTimer=setTimeout(()=>ctx.suspend().catch(()=>{}),90);
      }
    }
  };
}

// Coordinates are in the original artboard. Each pair of LEDs has its own blinking rhythm.
function visor(g, scene, seconds, hover = 0) {
  function pair(robot, angle, scale, points) {
    const warm = robot === 2;
    const phase = warm ? (seconds+2.35)%4.85 : (seconds+2.91)%6.3;
    const wink = robot === hover;
    const amount = Math.max(0, Math.min(1, (0.17-Math.abs(phase-.17))/.115));
    if (amount === 0 && !wink) return;
    points.forEach(([x,y,glass],index)=>{
      if (wink && index===0 && amount===0) return;
      const shut = wink && index===1 ? 1 : amount;
      g.save();
      g.translate(x,y);
      g.rotate(-angle);
      g.scale(scale,scale);
      g.scale(1,1.35);
      const shade=g.createRadialGradient(0,0,14,0,0,28);
      shade.addColorStop(0,glass);
      shade.addColorStop(.36,glass);
      shade.addColorStop(1,glass+'00');
      g.fillStyle=shade;
      g.fillRect(-28,-28,56,56);
      g.scale(1,1/1.35);
      g.shadowColor=warm?'#ff8b12':'#22ffff';
      g.shadowBlur=7*scale;
      g.strokeStyle=warm?'#ffdf69':'#13fbf8';
      g.lineWidth=18-11*shut;
      g.lineCap='round';
      g.beginPath();
      g.moveTo(-12*shut,-13*(1-shut));
      g.quadraticCurveTo(0,-12*shut,12*shut,13*(1-shut));
      g.stroke();
      g.restore();
    });
  }
  if(scene==='hero'){
    pair(1,.23,1,[[991,278,'#393835'],[1084,263,'#172a30']]);
    pair(2,.45,.72,[[1345,393,'#574638'],[1407,367,'#504838']]);
  }else if(scene==='mut'){
    pair(1,.23,1,[[1192,344,'#273534'],[1283,325,'#15222a']]);
  }else if(scene==='tuki'){
    pair(2,.32,.96,[[1260,354,'#513828'],[1347,330,'#68493b']]);
  }
}

