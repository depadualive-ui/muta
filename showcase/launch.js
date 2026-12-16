// Loaded before React only on the separate demonstration origin.
(() => {
  const selector = new URL(location.href).searchParams.get('demo');
  const space = selector==='login'?'login':selector==='personal'||selector==='1'?'personal':'company';
  const reset = sessionStorage.getItem('muta-preview-enter')==='reset';
  sessionStorage.removeItem('muta-preview-enter');
  if (reset) {
    for (const key of Object.keys(sessionStorage)) if(key.startsWith('muta-case-demo-')) sessionStorage.removeItem(key);
    for (const key of Object.keys(localStorage)) if(key==='muta-v2'||key.startsWith('muta-v2-mut-')||key.startsWith('muta-v2-desk-')||key.startsWith('muta-v2-briefing-')) localStorage.removeItem(key);
  }
  document.documentElement.dataset.showcase='1';
  document.documentElement.dataset.demo='1';
  document.documentElement.dataset.space=space;
  if (space==='company') {
    localStorage.setItem('muta-v2-session','antonio.padua');
    localStorage.setItem('muta-v2-desk-antonio.padua',JSON.stringify({department:'it',role:'Técnico de sistemas',start:'00:00',end:'23:59',modules:['Asignaciones','Procedimientos']}));
  } else {
    localStorage.removeItem('muta-v2-session');
    if(space==='login') localStorage.removeItem('muta-v2-desk-nuria');
  }
  if(location.protocol!=='file:') document.cookie='muta_explore='+(space==='login'?'0':'1')+'; Path=/; SameSite=Lax';
})();