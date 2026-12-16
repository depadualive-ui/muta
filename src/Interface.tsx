import { useState, useEffect, useRef, type ReactNode } from 'react';
import type { Lang } from './i18n';

const paths = {
  search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM16 16l6 6',
  down:'m6 9 6 6 6-6',
  reset:'M3 11a9 9 0 1 1 2.5 7.5M3 4v7h7',
  bars:'M4 20v-6m6 6V5m6 15V9m5 11V2',
  desk: 'M3 9.5 12 3l9 6.5V20a1 1 0 0 1-1 1h-5V14H9v7H4a1 1 0 0 1-1-1Z',
  stack: 'M3 12 12 17 21 12M3 16 12 21 21 16M3 8 12 3 21 8 12 13Z',
  book: 'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14',
  inbox: 'M2 14l4-10h12l4 10v5a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-5H8l1.5 3h5l1.5-3h6',
  office: 'M3 21V4h12v17M15 10h6v11H2M7 8h.1M11 8h.1M7 12h.1M11 12h.1M7 16h.1M11 16h.1',
  add: 'M12 5v14M5 12h14', right:'M5 12h14m-6-6 6 6-6 6', back:'M19 12H5m6-6-6 6 6 6',
  next:'m9 6 6 6-6 6', leftpanel:'M3 4h18v16H3ZM9 4v16', rightpanel:'M3 4h18v16H3Zm12 0v16',
  chip:'M5 5h14v14H5Zm4 4h6v6H9ZM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
  exit:'M10 4H4v16h6M10 12h11m-5-5 5 5-5 5',
  language:'M2 5h12m-6-3v3M5 8c1 3 3 5 6 7M12 5c-1 5-4 9-9 12m9 4 5-12 5 12m-8-4h6',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon:'M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z',
  chat:'M21 11a9 8 0 0 1-9 8 11 11 0 0 1-4-1l-5 2 1.5-5A9 8 0 1 1 21 11ZM8 10h8m-8 3h5',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2',
  link:'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2m3 6a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
  check:'m4 12 5 5L20 6', close:'M6 6l12 12m0-12L6 18', up:'M12 20V4m-7 7 7-7 7 7',
  key:'M21 8a5 5 0 1 0-9.6 2L3 18v3h4v-3h3v-2l4-4a5 5 0 0 0 7-4ZM17 7h.1',
  shield:'m12 2 8 3v6c0 5-3 8-8 11-5-3-8-6-8-11V5Zm-4 9 3 3 5-5',
  laptop:'M4 17V5h16v12M2 17h20l-1 3H3Z', file:'M5 3h10l4 4v14H5Zm9 0v5h5m-10 4h6m-6 4h4',
  calendar:'M3 5h18v16H3ZM7 3v4m10-4v4M3 10h18m-14 5h2m3 0h2',
  target:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 3v4m0 10v4M3 12h4m10 0h4m-9 0h.1',
  mail:'M3 5h18v14H3Zm0 1 9 7 9-7',
  clip:'M20 11 11 20a6 6 0 0 1-8-8l9-9a4 4 0 0 1 6 6l-9 9a2 2 0 0 1-3-3l8-8',
  mic:'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 11a7 7 0 0 0 14 0m-7 7v3m-3 0h6',
  wave:'M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4',
  grid:'M3 3h7v7H3Zm11 0h7v7h-7ZM3 14h7v7H3Zm11 0h7v7h-7Z'
};

export function Icon({ name, size = 18 }: { name: keyof typeof paths; size?: number }) {
  return <svg className="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" width={size} height={size}
    stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

export function Wordmark() {
  return <span className="word" role="img" aria-label="Muta"><svg aria-hidden="true" focusable="false" viewBox="0 0 485 140"><path fillRule="evenodd" transform="translate(0 0)" d="M3 121V20Q3 3 21 3H29Q42 3 48 17L72 72L96 17Q102 3 115 3H123Q141 3 141 20V121Q141 133 129 133H120Q109 133 109 121V58L88 107Q84 118 73 118H71Q60 118 56 107L35 58V121Q35 133 24 133H15Q3 133 3 121Z"/><path fillRule="evenodd" transform="translate(146 0)" d="M3 48Q3 37 14 37H25Q36 37 36 48V91Q36 108 51 108Q69 108 69 87V48Q69 37 80 37H91Q102 37 102 48V122Q102 133 91 133H82Q71 133 71 123V118Q61 135 39 135Q3 135 3 96Z"/><path fillRule="evenodd" transform="translate(253 0)" d="M16 20Q16 10 27 9L38 8Q49 7 49 18V37H66Q76 37 76 48V54Q76 64 66 64H49V92Q49 106 61 106H69Q78 106 78 116V122Q78 130 70 133Q62 135 52 135Q16 135 16 99V64H10Q1 64 1 54V47Q1 37 11 37H16Z"/><path fillRule="evenodd" transform="translate(334 0)" d="M1 85C1 55 18 35 44 35Q66 35 76 51V48Q76 37 87 37H96Q107 37 107 48V122Q107 133 96 133H87Q76 133 76 122V119Q65 135 44 135C18 135 1 115 1 85ZM34 85C34 99 42 108 55 108C68 108 76 99 76 85C76 71 68 62 55 62C42 62 34 71 34 85Z"/><circle className="period" cx="467" cy="117" r="17"/></svg></span>;
}

export function Portrait({agent}: {agent: 'mut' | 'tuki'}) {
  return <span aria-hidden="true" className={'portrait ' + agent} />;
}

// Only the separate demonstration shell opts in. A normal app session never
// clears work data or redirects Google sign-in to a demonstration space.
export const showcase = document.documentElement.dataset.showcase === '1';
export type Space = 'company'|'personal'|'login';
export function changeSpace(space:Space, reset=false) {
  if (!showcase) return;
  const url = new URL(location.href);
  url.searchParams.set('demo',space);
  url.hash='';
  sessionStorage.setItem('muta-preview-enter',reset?'reset':'switch');
  if (url.href===location.href) location.reload();
  else location.replace(url.href);
}

export function DemoFlag({lang}: {lang: Lang}) {
  const [open,setOpen]=useState(false);
  const en=lang==='en';
  if (!showcase) return <span className="demo-flag">{en?'Demo · Sample data':'Demo · Datos ficticios'}</span>;
  const spaces: [Space,string,string][] = [
    ['company',en?'Mut · Company':'Mut · Empresa',en?'Review an IT incident and the evidence.':'Revisa una incidencia de IT y sus evidencias.'],
    ['personal',en?'Tuki · Personal account':'Tuki · Cuenta personal',en?'Read your mail and plan the day.':'Consulta tu correo y prepara la agenda.'],
    ['login',en?'Sign-in screen':'Pantalla de acceso',en?'Set up a desk for the HR team.':'Configura el despacho de RRHH.']
  ];
  return <>
    <button className="demo-flag preview-switch" aria-haspopup="dialog" aria-expanded={open} onClick={()=>setOpen(true)}>
      Demo<span>{en?' · Sample data':' · Datos ficticios'}</span><Icon name="down" size={14}/>
    </button>
    {open && <Layer className="test-switch" label={en?'Explore demo':'Explorar la demo'} onClose={()=>setOpen(false)}>
      <section className="modal demo-tour">
        <header><Wordmark/><button className="square" onClick={()=>setOpen(false)} aria-label={en?'Close':'Cerrar'}><Icon name="close"/></button></header>
        <h2>{en?'Choose a space':'Elige un espacio'}</h2>
        <p className="fine">{en?'Fictional data and simulated responses. No external accounts or real messages.':'Datos ficticios y respuestas simuladas. Puedes probar sin conectar una cuenta ni enviar mensajes.'}</p>
        {spaces.map(([key,title,desc])=><button key={key} className="tour-option" onClick={()=>changeSpace(key)}>
          {key==='login'?<span className="login-symbol"><Icon name="office"/></span>:<Portrait agent={key==='company'?'mut':'tuki'}/>}
          <span><b>{title}</b><small>{desc}</small></span><Icon name="next"/>
        </button>)}
        <button className="restart" onClick={()=>changeSpace('company',true)}><Icon name="reset" size={16}/>{en?'Reset demo cases':'Restablecer casos de prueba'}</button>
      </section>
    </Layer>}
  </>;
}

export function CaseFilters({lang,filter,setFilter,query,setQuery}:{
  lang:Lang; filter:string; setFilter:(value:string)=>void; query:string; setQuery:(q:string)=>void;
}){
  const en=lang==='en';
  const [searching,setSearching]=useState(false);
  const label=en?'Search cases':'Buscar casos';
  const names=en?['All','Pending','Reviewed']:['Todas','Pendientes','Revisadas'];
  return <div className="case-filters">
    {searching ? <div className="case-search"><Icon name="search" size={17}/>
      <input type="search" autoFocus aria-label={label} placeholder={label} value={query} onChange={e=>setQuery(e.currentTarget.value)}
        onKeyDown={e=>{if(e.key==='Escape'){setQuery('');setSearching(false)}}}/>
      <button className="square" aria-label={en?'Clear search':'Cerrar búsqueda'} onClick={()=>{setSearching(false);setQuery('')}}><Icon name="close" size={16}/></button>
    </div> : <>
      <div role="group" aria-label={en?'Status':'Estado'}>{['all','pending','reviewed'].map((value,i)=>
        <button key={value} aria-pressed={filter===value} onClick={()=>setFilter(value)}>{names[i]}</button>)}</div>
      <button className="square" aria-label={label} title={label} onClick={()=>{setFilter('all');setSearching(true)}}><Icon name="search" size={18}/></button>
    </>}
  </div>;
}

export function CaseProgress({lang,total,approved,rejected}:{lang:Lang;total:number;approved:number;rejected:number}){
  const en=lang==='en';
  const done=approved+rejected;
  return <div className="progress-card">
    <div className="case-meter">
      <svg viewBox="0 0 104 104" aria-hidden="true">
        <circle cx="52" cy="52" r="44" />
        <circle cx="52" cy="52" r="44" pathLength="100" strokeDasharray={100*(done/(total||1))+' 100'} />
      </svg>
      <div><b>{done}<small>/{total}</small></b><small>{en?'reviewed':'revisadas'}</small></div>
    </div>
    <ul>{[total-done,approved,rejected].map((n,i)=><li key={i}>
    {en?['Pending','Approved','Rejected'][i]:['Pendientes','Aprobadas','Rechazadas'][i]}<b>{n}</b></li>)}</ul>
  </div>;
}

export function StateLabel({value,lang}: {value:string; lang:Lang}) {
  const values: Record<string, string[]> = {pending:['Pendiente','Pending'],approved:['Aprobada','Approved'],
    rejected:['Rechazada','Rejected'],assigned:['Asignada','Assigned']};
  return <span className="state" data-status={value}>{values[value]?.[lang === 'es' ? 0 : 1] ?? value}</span>;
}

export function Percent({value}: {value:number}) {
  return <>{Math.round(value > 1 ? value : value * 100)} %</>;
}

export function Layer({label, className, onClose, children}: {
  label:string; className:string; onClose:()=>void; children:ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current!;
    const previous = document.activeElement;
    node.showModal();
    const first = node.querySelector<HTMLElement>('input:not([type=hidden]):not(:disabled), textarea:not(:disabled)');
    (first || node.querySelector('button'))?.focus({preventScroll:true});
    return () => {
      node.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({preventScroll:true});
    };
  }, []);
  return <dialog ref={ref} className={className} aria-label={label}
    onCancel={event => {event.preventDefault(); event.stopPropagation(); onClose();}}
    onClick={event => {event.stopPropagation(); if (event.target === event.currentTarget) onClose();}}>
    {children}
  </dialog>;
}
