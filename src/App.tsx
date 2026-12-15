import { useEffect, useRef, useState, type FormEvent } from 'react';
import { t, type Lang } from './i18n';
import { isPermissionGranted, requestPermission, sendNotification } from '@tauri-apps/plugin-notification';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;
import './styles.css';

type DeptId = 'rrhh' | 'it' | 'atc' | 'log';
type Status = 'pending' | 'approved' | 'rejected';

type Dept = { id: DeptId; name: string; blurb: string; approver: string };
type Incident = {
  id: string;
  title: string;
  description: string;
  system: string;
  dept: DeptId | null;
  alternative?: DeptId;
  confidence: number;
  procedure: string;
  procedureVersion: string;
  reason: string;
  evidence: string[];
  steps: string[];
  proposal: string;
  status: Status;
  sla: string;
  createdAt: number;
};

const DEPTS: Dept[] = [
  { id: 'rrhh', name: 'RRHH', blurb: 'Nómina, altas, ausencias', approver: 'Marta Ruiz' },
  { id: 'it', name: 'IT', blurb: 'Accesos, equipos, ERP', approver: 'Iván Castro' },
  { id: 'atc', name: 'ATC', blurb: 'Clientes, devoluciones, SLA', approver: 'Lucía Torres' },
  { id: 'log', name: 'Logística', blurb: 'Reparto, stock, transportistas', approver: 'Diego Salas' },
];

type Employee = { id: 'nuria' | 'antonio' | 'miguel' | 'antonio.padua'; name: string; deptId: DeptId; role: string; email: string; password: string };
type DeskConfig = { department: DeptId; role: string; start: string; end: string; modules: string[] };
async function systemNotify(title: string, body: string): Promise<boolean> {
  try {
    let granted = await isPermissionGranted();
    if (!granted) granted = (await requestPermission()) === 'granted';
    if (granted) { sendNotification({ title, body }); return true; }
  } catch { /* no es Tauri */ }
  try {
    if (typeof Notification === 'undefined') return false;
    if (Notification.permission === 'default') await Notification.requestPermission();
    if (Notification.permission === 'granted') { new Notification(title, { body }); return true; }
  } catch { /* sin permisos */ }
  return false;
}

async function imagePayload(file: File): Promise<{ base64: string; preview: string }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const preview = canvas.toDataURL('image/jpeg', 0.82);
  return { base64: preview.split(',')[1], preview };
}

async function pdfPayload(file: File): Promise<{ text: string; images: string[]; preview: string }> {
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pages = Math.min(pdf.numPages, 3);
  const chunks: string[] = [];
  const images: string[] = [];
  let preview = '';
  for (let pageNumber = 1; pageNumber <= pages; pageNumber++) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    chunks.push(content.items.map((item: any) => item.str || '').join(' '));
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(1, 1280 / base.width);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const context = canvas.getContext('2d');
    if (context) {
      await page.render({ canvas, canvasContext: context, viewport }).promise;
      const data = canvas.toDataURL('image/jpeg', 0.82);
      images.push(data.split(',')[1]);
      if (!preview) preview = data;
    }
  }
  return { text: chunks.join('\n').slice(0, 8000), images, preview };
}

type GoogleUser = { id: string; name: string; email: string; picture?: string; personal: true };
type RemoteClassification = { department: DeptId | null; procedure: string; confidence: number; reason: string; steps: string[]; model?: string };

const USERS: Employee[] = [
  { id: 'nuria', name: 'Nuria', deptId: 'rrhh', role: 'Administrativa', email: 'nuria@aurora.es', password: 'muta' },
  { id: 'antonio', name: 'Antonio', deptId: 'it', role: 'Técnico de sistemas', email: 'antonio@aurora.es', password: 'muta' },
  { id: 'miguel', name: 'Miguel', deptId: 'log', role: 'Coordinador de reparto', email: 'miguel@aurora.es', password: 'muta' },
  { id: 'antonio.padua', name: 'Antonio de Padua', deptId: 'it', role: 'Técnico de sistemas', email: 'antonio.padua@aurora.es', password: 'muta' },
];

const SEED: Incident[] = [
  {
    id: 'inc_1', title: 'Marta Ruiz no puede entrar al ERP', system: 'ERP',
    description: 'Marta cambió de puesto el lunes. El ERP sigue con el rol anterior y el acceso está bloqueado. RRHH confirma el cambio; IT debe ajustar el rol.',
    dept: 'it', alternative: 'rrhh', confidence: 0.92, procedure: 'alta_cambio_puesto', procedureVersion: 'v3',
    reason: 'El sistema de origen es ERP, la cola es de accesos y el disparador es un cambio de puesto con error de rol.',
    evidence: ['ERP: rol actual “Administración”', 'RRHH: cambio a Analista de Compras confirmado', 'Sede 2: equipo pendiente de asignar'],
    steps: ['Validar el cambio con RRHH.', 'Retirar el rol anterior.', 'Asignar el rol de Analista de Compras.', 'Confirmar acceso y registrar.'],
    proposal: 'Actualizar el rol de Marta a Analista de Compras, retirar el acceso de Administración y asignarle el equipo de la sede 2. No se ejecuta hasta tu OK.',
    status: 'pending', sla: '4 h', createdAt: Date.now() - 1000 * 60 * 42,
  },
  {
    id: 'inc_2', title: 'Acceso VPN bloqueado', system: 'Red',
    description: 'El token de VPN de Carlos Pérez ha caducado y no puede conectarse desde casa.',
    dept: 'it', confidence: 0.88, procedure: 'renovar_vpn', procedureVersion: 'v2',
    reason: 'Sistema de red, error de autenticación y usuario con token caducado.',
    evidence: ['Token caducado hace 2 días', 'Último acceso correcto: viernes 18:10'],
    steps: ['Verificar identidad.', 'Emitir token nuevo.', 'Registrar la emisión.'],
    proposal: 'Emitir un token VPN nuevo para Carlos y registrar la entrega.', status: 'pending', sla: '2 h', createdAt: Date.now() - 1000 * 60 * 90,
  },
  {
    id: 'inc_3', title: 'Equipo nuevo sin asignar', system: 'Inventario',
    description: 'Hay un portátil en el almacén de IT sin usuario asignado desde hace 12 días.',
    dept: 'it', confidence: 0.71, procedure: 'asignar_equipo', procedureVersion: 'v1',
    reason: 'Activo sin propietario; el procedimiento existe, pero falta confirmar la persona.',
    evidence: ['Activo: portátil Lenovo', 'Sin usuario desde el 27/11'],
    steps: ['Confirmar destinatario.', 'Asignar activo.', 'Actualizar inventario.'],
    proposal: 'Asignar el portátil a la nueva incorporación de Compras.', status: 'pending', sla: '24 h', createdAt: Date.now() - 1000 * 60 * 60 * 5,
  },
  {
    id: 'inc_4', title: 'Faltan horas en la nómina', system: 'Payroll',
    description: 'Marta Ruiz tiene 168 horas registradas y 164 pagadas; el complemento se repite dos meses.',
    dept: 'rrhh', confidence: 0.95, procedure: 'cierre_nomina', procedureVersion: 'v4',
    reason: 'Sistema de nómina, diferencia de horas y complemento duplicado.',
    evidence: ['168 registradas / 164 pagadas', 'Complemento 240 € actual y anterior'],
    steps: ['Revisar horas.', 'Verificar complemento.', 'Regularizar con aprobación.'],
    proposal: 'Regularizar 312 € antes del cierre, sin modificar la nómina hasta la aprobación.', status: 'pending', sla: '8 h', createdAt: Date.now() - 1000 * 60 * 60 * 2,
  },
  {
    id: 'inc_5', title: 'Devolución fuera de plazo', system: 'ATC',
    description: 'Un cliente pide devolver un pedido entregado hace 22 días.',
    dept: 'atc', confidence: 0.83, procedure: 'devolucion_excepcion', procedureVersion: 'v2',
    reason: 'Reclamación de cliente y plazo fuera de la política general.',
    evidence: ['Pedido entregado hace 22 días', 'Política general: 14 días'],
    steps: ['Revisar el caso.', 'Decidir excepción.', 'Responder al cliente.'],
    proposal: 'Aceptar la devolución como excepción y generar la etiqueta.', status: 'pending', sla: '6 h', createdAt: Date.now() - 1000 * 60 * 60 * 4,
  },
  {
    id: 'inc_6', title: 'Pedido retrasado en reparto', system: 'WMS',
    description: 'El transportista no ha entregado el pedido 8841 y el cliente lleva dos días esperando.',
    dept: 'log', confidence: 0.9, procedure: 'incidencia_reparto', procedureVersion: 'v3',
    reason: 'Evento de reparto retrasado y cliente afectado.',
    evidence: ['Pedido 8841', 'Último escaneo: hace 28 h', 'Cliente: Norteña S.L.'],
    steps: ['Localizar el pedido.', 'Contactar al transportista.', 'Avisar al cliente.'],
    proposal: 'Reclamar al transportista y avisar al cliente con nueva fecha estimada.', status: 'pending', sla: '3 h', createdAt: Date.now() - 1000 * 60 * 60 * 7,
  },
  {
    id: 'inc_7', title: 'Solicitud sin clasificar', system: 'Formulario',
    description: '“Necesito que alguien revise lo de ayer.” No hay más contexto.',
    dept: null, confidence: 0.34, procedure: 'sin_clasificar', procedureVersion: 'v1',
    reason: 'No hay sistema, ni persona, ni procedimiento que coincida con la descripción.',
    evidence: ['Sin datos de origen', 'Sin referencia de empleado o pedido'],
    steps: ['Pedir más información.', 'Revisar con una persona.'],
    proposal: 'Pedir al solicitante el sistema, la persona y el resultado esperado.', status: 'pending', sla: '—', createdAt: Date.now() - 1000 * 60 * 20,
  },
];

const KEY = 'muta-v2';

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as { incidents: Incident[]; audits: string[] };
  } catch { /* ignore */ }
  return { incidents: SEED, audits: [] };
}

export default function App() {
  const demoMode = new URLSearchParams(window.location.search).get('demo');
  useEffect(() => {
    if (!demoMode) return;
    document.documentElement.dataset.demo = '1';
    if (demoMode === 'company' && !localStorage.getItem('muta-v2-session')) {
      localStorage.setItem('muta-v2-session', 'antonio.padua');
      localStorage.setItem('muta-v2-desk-antonio.padua', JSON.stringify({ department: 'it', role: 'Técnico de sistemas', start: '00:00', end: '23:59', modules: ['Asignaciones', 'KPIs', 'Agenda', 'Procedimientos'] }));
    }
    if (sessionStorage.getItem('muta-demo-started')) return;
    sessionStorage.setItem('muta-demo-started', '1');
    fetch('/api/demo/start', { method: 'POST' }).then(() => window.location.replace(`/?demo=${demoMode}`)).catch(() => {});
  }, [demoMode]);

  const [state, setState] = useState(load);
  const [googleUser, setGoogleUser] = useState<GoogleUser | null>(null);
  const [googleProfile, setGoogleProfile] = useState<GoogleUser | null>(null);
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('muta-v2-lang') === 'en' ? 'en' : 'es'));
  const [railCollapsed, setRailCollapsed] = useState(() => localStorage.getItem('muta-v2-rail') === 'closed');
  const [contextCollapsed, setContextCollapsed] = useState(() => localStorage.getItem('muta-v2-context') === 'closed');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (localStorage.getItem('muta-v2-theme-v2') === 'light' ? 'light' : 'dark'));
  const [userId, setUserId] = useState(() => localStorage.getItem('muta-v2-session') ?? '');
  const user = USERS.find(item => item.id === userId);
  const [onboarded, setOnboarded] = useState(() => user ? Boolean(localStorage.getItem(`muta-v2-desk-${user.id}`)) : false);
  const [desk, setDesk] = useState<DeskConfig | null>(() => { if (!user) return null; try { return JSON.parse(localStorage.getItem(`muta-v2-desk-${user.id}`) || 'null') as DeskConfig | null; } catch { return null; } });
  const [sleeping, setSleeping] = useState(false);
  const [serverInside, setServerInside] = useState<boolean | null>(null);
  const [briefing, setBriefing] = useState<string[]>(() => { if (!user) return []; try { return JSON.parse(localStorage.getItem(`muta-v2-briefing-${user.id}`) || '[]') as string[]; } catch { return []; } });
  const [intro, setIntro] = useState(false);
  const [page, setPage] = useState<'home' | 'dept' | 'assignments' | 'procedures'>('dept');
  const [deptId, setDeptId] = useState<DeptId>(user?.deptId ?? 'rrhh');
  const [selectedId, setSelectedId] = useState<string>('');
  const [tuki, setTuki] = useState(false);
  const [chatAgent, setChatAgent] = useState<ChatAgent>('tuki');
  const [newOpen, setNewOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [engineOpen, setEngineOpen] = useState(false);

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(state)); }, [state]);
  useEffect(() => {
    fetch('/api/auth/google/me').then(response => response.ok ? response.json() : response.status === 401 ? fetch('/api/auth/google/restore', { method: 'POST' }).then(restore => restore.ok ? restore.json() : null) : null).then(data => {
      if (!data?.user) return;
      if (user) setGoogleProfile(data.user); else setGoogleUser(data.user);
    }).catch(() => {});
  }, [user?.id]);
  useEffect(() => { localStorage.setItem('muta-v2-rail', railCollapsed ? 'closed' : 'open'); localStorage.setItem('muta-v2-context', contextCollapsed ? 'closed' : 'open'); }, [railCollapsed, contextCollapsed]);
  useEffect(() => { localStorage.setItem('muta-v2-lang', lang); localStorage.setItem('muta-v2-theme-v2', theme); document.documentElement.lang = lang; document.documentElement.dataset.theme = theme; }, [lang, theme]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 3500); return () => clearTimeout(t); }, [toast]);

  const dept = DEPTS.find(item => item.id === deptId)!;
  const deptIncidents = state.incidents.filter(item => item.dept === deptId);
  const selected = selectedId ? state.incidents.find(item => item.id === selectedId) : undefined;
  const pending = state.incidents.filter(item => item.status === 'pending');
  const unclassified = state.incidents.filter(item => !item.dept);

  function counts(id: DeptId) { return state.incidents.filter(item => item.dept === id && item.status === 'pending').length; }

  function inWorkHours() {
    if (serverInside !== null) return serverInside;
    if (!desk) return false;
    const [sh, sm] = desk.start.split(':').map(Number);
    const [eh, em] = desk.end.split(':').map(Number);
    const now = new Date();
    const minutes = now.getHours() * 60 + now.getMinutes();
    return minutes >= sh * 60 + sm && minutes < eh * 60 + em;
  }
  const available = inWorkHours() && !sleeping;

  useEffect(() => {
    if (!desk) return;
    const check = () => {
      const [sh, sm] = desk.start.split(':').map(Number);
      const [eh, em] = desk.end.split(':').map(Number);
      const now = new Date();
      const minutes = now.getHours() * 60 + now.getMinutes();
      const inside = serverInside ?? (minutes >= sh * 60 + sm && minutes < eh * 60 + em);
      if (!inside && !sleeping) enterSleep();
      if (inside && sleeping) { setSleeping(false); setTuki(true); }
    };
    const timer = setInterval(check, 30_000);
    check();
    return () => clearInterval(timer);
  }, [desk, sleeping, state.incidents, serverInside]);


  function enterSleep() {
    const pending = state.incidents.filter(item => item.dept === user?.deptId && item.status === 'pending');
    const lines = pending.length
      ? [`Mut.${user?.deptId} ha preparado ${pending.length} ${pending.length === 1 ? 'asignación' : 'asignaciones'}; ${pending.length === 1 ? 'una espera' : 'varias esperan'} tu OK.`, `Puedes revisarlas al volver: ${pending.slice(0, 2).map(item => item.title).join(' · ')}`]
      : [`No ha habido nada urgente en tu departamento. Mut.${user?.deptId} ha revisado los procedimientos.`];
    localStorage.setItem(`muta-v2-briefing-${user?.id}`, JSON.stringify(lines));
    setBriefing(lines);
    void fetch('/api/briefing', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user: user?.id, items: pending.map(item => ({ title: item.title })) }) }).then(r => r.ok ? r.json() : null).then(data => { if (data?.lines) { setBriefing(data.lines); localStorage.setItem(`muta-v2-briefing-${user?.id}`, JSON.stringify(data.lines)); } }).catch(() => {});
    setSleeping(true);
    setTuki(false);
  }

  useEffect(() => {
    if (!user || !desk) return;
    let active = true;
    const sync = async () => {
      try {
        const response = await fetch(`/api/schedule/status?user=${encodeURIComponent(user.id)}`);
        if (!response.ok) return;
        const data = await response.json();
        if (active && data.configured) setServerInside(Boolean(data.inside));
      } catch { /* fallback local */ }
    };
    void sync();
    const timer = setInterval(sync, 30_000);
    return () => { active = false; clearInterval(timer); };
  }, [user?.id, desk?.start, desk?.end]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    fetch(`/api/briefing?user=${encodeURIComponent(user.id)}`).then(r => r.ok ? r.json() : null).then(data => {
      if (active && data?.lines?.length && !data.read) setBriefing(data.lines);
    }).catch(() => {});
    return () => { active = false; };
  }, [user?.id]);

  function openDept(id: DeptId) {
    setDeptId(id);
    const first = state.incidents.find(item => item.dept === id);
    if (first) setSelectedId(first.id);
    setPage('dept');
  }

  function decide(id: string, status: Status) {
    setState(prev => ({
      ...prev,
      incidents: prev.incidents.map(item => item.id === id ? { ...item, status } : item),
      audits: [`${new Date().toLocaleString('es-ES')} · ${DEPTS.find(d => d.id === deptId)?.approver} · ${status === 'approved' ? 'Aprobado' : 'Rechazado'} · ${prev.incidents.find(i => i.id === id)?.title}`, ...prev.audits],
    }));
    const serverId = localStorage.getItem(`muta-v2-mut-${id}`);
    if (serverId) void fetch(`/api/mut/assignments/${encodeURIComponent(serverId)}/status`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: status === 'approved' ? 'approved' : 'rejected', actor: DEPTS.find(d => d.id === deptId)?.approver || 'Humano' }) }).catch(() => {});
    setToast(status === 'approved' ? 'Aprobado. Mut ejecutará con el permiso de IT.' : 'Rechazado. Queda registrado.');
  }

  function classify(title: string, description: string): Pick<Incident, 'dept' | 'confidence' | 'procedure' | 'procedureVersion' | 'reason' | 'steps' | 'alternative'> {
    const text = `${title} ${description}`.toLowerCase();
    if (/erp|acceso|vpn|equipo|licencia|software|login/.test(text)) return { dept: 'it', alternative: /cambio|puesto|alta/.test(text) ? 'rrhh' : undefined, confidence: 0.86, procedure: 'acceso_it', procedureVersion: 'v1', reason: 'Sistema o término de acceso/equipo detectado por reglas y procedimiento.', steps: ['Validar identidad.', 'Revisar permisos.', 'Ejecutar con aprobación.'] };
    if (/n[oó]mina|horas|complemento|ausencia|vacaciones/.test(text)) return { dept: 'rrhh', confidence: 0.88, procedure: 'procedimiento_rrhh', procedureVersion: 'v1', reason: 'Términos de nómina o ausencia.', steps: ['Revisar dato.', 'Aplicar norma.', 'Regularizar con aprobación.'] };
    if (/devoluci[oó]n|cliente|sla|reclamaci[oó]n/.test(text)) return { dept: 'atc', confidence: 0.82, procedure: 'atencion_cliente', procedureVersion: 'v1', reason: 'Términos de cliente o devolución.', steps: ['Revisar caso.', 'Aplicar política.', 'Responder.'] };
    if (/pedido|entrega|stock|transportista|reparto/.test(text)) return { dept: 'log', confidence: 0.84, procedure: 'logistica', procedureVersion: 'v1', reason: 'Términos de pedido, stock o reparto.', steps: ['Localizar.', 'Contactar.', 'Avisar.'] };
    return { dept: null, confidence: 0.31, procedure: 'sin_clasificar', procedureVersion: 'v1', reason: 'Sin sistema, persona ni procedimiento coincidente.', steps: ['Pedir más información.', 'Revisión humana.'] };
  }

  function createIncident(title: string, description: string, remote?: RemoteClassification) {
    const c = remote ? { dept: remote.department, confidence: remote.confidence, procedure: remote.procedure, procedureVersion: remote.model || 'deepseek', reason: remote.reason, steps: remote.steps, alternative: undefined } : classify(title, description);
    const incident: Incident = { id: `inc_${Date.now()}`, title, description, system: 'Manual', ...c, evidence: ['Entrada manual', 'Sin evidencia de sistema todavía'], proposal: c.dept ? 'Revisar la incidencia y confirmar el procedimiento antes de actuar.' : 'Pedir más datos antes de enrutar.', status: 'pending', sla: '—', createdAt: Date.now() };
    setState(prev => ({ ...prev, incidents: [incident, ...prev.incidents], audits: [`${new Date().toLocaleString('es-ES')} · Mut.infra · Incidencia recibida · ${title}`, ...prev.audits] }));
    if (c.dept) void fetch('/api/mut/assignments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title, description, dept: c.dept, system: incident.system, procedure: c.procedure, confidence: c.confidence, reason: c.reason, steps: c.steps, actor: 'Mut.infra' }) }).then(response => response.ok ? response.json() : null).then(data => { if (data?.assignment?.id) localStorage.setItem(`muta-v2-mut-${incident.id}`, data.assignment.id); }).catch(() => {});
    setNewOpen(false);
    setToast(c.dept ? `Enrutada a ${DEPTS.find(d => d.id === c.dept)?.name} con confianza ${Math.round(c.confidence * 100)} %.` : 'Sin clasificar. Necesita revisión humana.');
    if (c.dept === user?.deptId) { setDeptId(c.dept); setSelectedId(incident.id); setPage('dept'); }
    else if (c.dept) setToast(`Enrutada a ${DEPTS.find(d => d.id === c.dept)?.name}. Tu Despacho no tiene acceso a ese departamento.`);
  }

  function logout() {
    localStorage.removeItem('muta-v2-session');
    setUserId('');
    setOnboarded(false);
    setDesk(null);
    setSleeping(false);
    setServerInside(null);
    setBriefing([]);
    setTuki(false);
    setIntro(false);
    setPage('dept');
    setSelectedId('');
  }

  if (!user && googleUser) return <PersonalDesk lang={lang} user={googleUser} onLogout={async () => { await fetch('/api/auth/google/logout', { method: 'POST' }); setGoogleUser(null); window.history.replaceState({}, '', '/'); }} />;

  if (!user) {
    return <Login lang={lang} setLang={setLang} theme={theme} setTheme={setTheme} onLogin={(selected) => { localStorage.setItem('muta-v2-session', selected.id); setUserId(selected.id); setDeptId(selected.deptId); setSelectedId(''); setOnboarded(Boolean(localStorage.getItem(`muta-v2-desk-${selected.id}`))); setDesk(JSON.parse(localStorage.getItem(`muta-v2-desk-${selected.id}`) || 'null')); setGoogleUser(null); setGoogleProfile(null); setBriefing(JSON.parse(localStorage.getItem(`muta-v2-briefing-${selected.id}`) || '[]')); setPage('dept'); }} />;
  }
  if (!onboarded) {
    return <DeskSetup lang={lang} user={user} onDone={(config) => { localStorage.setItem(`muta-v2-desk-${user.id}`, JSON.stringify(config)); void fetch('/api/desk', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user: user.id, start: config.start, end: config.end }) }).catch(() => {}); setDesk(config); setOnboarded(true); setDeptId(user.deptId); setSelectedId(''); setPage('dept'); setIntro(true); }} />;
  }

  return (
    <div className={`app ${railCollapsed ? 'rail-collapsed' : ''}`}>
      <aside className="rail">
        <div className="brand"><span className="mark"><i /></span><span className="word">muta<span>.</span></span></div>
        <div className="org"><span>Empresa</span><b>Aurora Suministros</b></div>
        <nav>
          <button data-active={page === 'dept'} onClick={() => { setSelectedId(''); setPage('dept'); }}>{t(lang, 'nav.mut')} · {dept.name}</button>
          <button data-active={page === 'assignments'} onClick={() => setPage('assignments')}>{t(lang, 'nav.assignments')} <b>{counts(dept.id)}</b></button>
          <button data-active={page === 'procedures'} onClick={() => setPage('procedures')}>{t(lang, 'nav.procedures')}</button>
        </nav>
        <div className="rail-foot"><div className="prefs"><button onClick={() => setLang(lang === 'es' ? 'en' : 'es')}>{lang === 'es' ? 'EN' : 'ES'}</button><button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? '☀' : '☾'}</button></div><span>{user.name} · {dept.name}</span><button onClick={logout}>{t(lang, 'nav.disconnect')}</button></div>
      </aside>

      <main className="main">
        <header className="top">
          <div className="top-tools"><button onClick={() => setRailCollapsed(value => !value)} title="Mostrar u ocultar panel izquierdo">☰</button><button onClick={() => setContextCollapsed(value => !value)} title="Mostrar u ocultar panel derecho">▥</button><button onClick={() => setEngineOpen(true)} title="Motor DeepSeek">Motor</button></div>
          <span>Muta <b>/</b> {page === 'home' ? 'Mapa de agentes' : `${dept.name} · Mut`}</span>
          {googleProfile ? <span className="google-link"><b>Google vinculado</b><small>{googleProfile.email}</small><button onClick={async () => { await fetch('/api/auth/google/logout', { method: 'POST' }); setGoogleProfile(null); }}>Desvincular</button></span> : <button className="google-link" onClick={() => window.location.assign('/api/auth/google/start')}>Vincular Google</button>}
        </header>

        {page === 'home' ? (
          <section className="page home">
            <p className="kicker">El entorno</p>
            <h1>Quién trabaja hoy.</h1>
            <p className="lede">Un Mut.infra recibe las incidencias y las reparte. Cuatro Muts de departamento las convierten en trabajo con norma y aprobación.</p>

            <div className="triage">
              <div><p className="kicker">Puerta de entrada</p><h2>Mut.infra</h2><p>Clasifica, detecta departamento y aplica el procedimiento. No ejecuta acciones.</p></div>
              <div className="stats"><div><b>{state.incidents.length}</b><span>hoy</span></div><div><b>{pending.length}</b><span>esperando OK</span></div><div><b>{unclassified.length}</b><span>sin clasificar</span></div></div>
            </div>

            <div className="section"><span>Departamentos</span><span>4 Muts activos</span></div>
            <div className="depts">
              {DEPTS.map(item => (
                <button className="dept" key={item.id} onClick={() => openDept(item.id)}>
                  <i className={`dot ${counts(item.id) > 2 ? 'warn' : ''}`} />
                  <h3>{item.name}</h3><p>{item.blurb}</p><span className="count">{counts(item.id)} pendientes</span>
                </button>
              ))}
            </div>

            <div className="section"><span>Necesita una persona</span><span>{pending.length}</span></div>
            <div className="needs">
              {pending.slice(0, 4).map(item => (
                <button className="need" key={item.id} onClick={() => { if (item.dept) openDept(item.dept); }}>
                  <b>{item.dept ? DEPTS.find(d => d.id === item.dept)?.name : 'Sin clasificar'}</b>
                  <p>{item.title}</p><span>{item.status === 'pending' ? 'Revisar' : item.status}</span>
                </button>
              ))}
            </div>

            <button className="new-incident" onClick={() => setNewOpen(true)}>+ Nueva incidencia</button>
          </section>
        ) : page === 'assignments' ? (
          <AssignmentsView lang={lang} dept={dept} incidents={deptIncidents} onOpen={id => { setSelectedId(id); setPage('dept'); }} onBack={() => setPage('dept')} />
        ) : page === 'procedures' ? (
          <ProceduresView lang={lang} dept={dept} incidents={deptIncidents} onBack={() => setPage('dept')} />
        ) : (
          <DepartmentView lang={lang} dept={dept} user={user} contextOpen={!contextCollapsed} onNew={() => setNewOpen(true)} incidents={deptIncidents} selected={selected} onSelect={setSelectedId} onDecide={decide} onHome={() => { setSelectedId(''); setPage('dept'); }} onProcedures={() => setPage('procedures')} />
        )}
      </main>

      {!tuki && <BottomChatBar lang={lang} allowMut onOpen={(agent) => { setChatAgent(agent); setTuki(true); }} />}
      {!available && (
        <div className="tuki-sleep">
          <img src="/tuki.png" alt="Tuki" /><span><b>Tuki en segundo plano</b><small>{sleeping ? 'Vuelve por la mañana' : `Fuera de tu horario · ${desk?.start}–${desk?.end}`}</small></span>
          {sleeping && <button onClick={() => { setSleeping(false); setTuki(true); }}>Volver por la mañana</button>}
        </div>
      )}
      {tuki && <TukiOverlay lang={lang} user={user} dock briefing={briefing} initialAgent={chatAgent} allowMut department={user.deptId} useGmail={Boolean(googleProfile)} useCalendar={Boolean(googleProfile)} onSleep={enterSleep} onClose={() => { setTuki(false); localStorage.removeItem(`muta-v2-briefing-${user.id}`); setBriefing([]); void fetch('/api/briefing/read', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user: user.id }) }).catch(() => {}); }} />}
      {intro && <TukiIntro lang={lang} user={user} onClose={() => setIntro(false)} />}
      {newOpen && <NewIncident lang={lang} onClose={() => setNewOpen(false)} onCreate={createIncident} />}
      {engineOpen && <EnginePanel onClose={() => setEngineOpen(false)} />}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

function PersonalDesk({ lang, user, onLogout }: { lang: Lang; user: GoogleUser; onLogout: () => void }) {
  const [chatOpen, setChatOpen] = useState(false);
  const [mutNotice, setMutNotice] = useState(false);
  const [chatAgent, setChatAgent] = useState<ChatAgent>('tuki');
  const [briefing, setBriefing] = useState<string[]>([]);
  const [commitments, setCommitments] = useState<Commitment[]>([]);
  const [review, setReview] = useState<{ title: string; lines: string[] } | null>(null);
  const [conflictWarning, setConflictWarning] = useState('');
  const [connections, setConnections] = useState<{ google: string; gmail: boolean; calendar: boolean; calendarError?: string } | null>(null);
  const [notifications, setNotifications] = useState<string>(() => typeof Notification !== 'undefined' ? Notification.permission : 'unsupported');
  const [engineOpen, setEngineOpen] = useState(false);
  useEffect(() => { if (chatOpen) setTimeout(() => document.querySelector('.inline-chat')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); }, [chatOpen]);
  useEffect(() => { fetch('/api/tuki/briefing').then(response => response.ok ? response.json() : null).then(data => { if (data?.lines) setBriefing(data.lines); }).catch(() => {}); }, []);
  useEffect(() => { fetch('/api/tuki/commitments').then(response => response.ok ? response.json() : null).then(data => { if (data?.commitments) setCommitments(data.commitments); }).catch(() => {}); }, []);
  useEffect(() => { fetch('/api/tuki/connections').then(response => response.ok ? response.json() : null).then(data => { if (data?.google) setConnections(data); }).catch(() => {}); }, []);  useEffect(() => {
    const check = () => {
      if (new Date().getHours() < 18) return;
      const key = `muta-v2-autoclose-${user.id}-${new Date().toISOString().slice(0, 10)}`;
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, '1');
      void loadReview('close-day');
    };
    check();
    const timer = setInterval(check, 60_000);
    return () => clearInterval(timer);
  }, [user.id]);

  const [messages, setMessages] = useState<{ id: string; subject: string; from: string; snippet: string; bucket: string; reason: string }[]>([]);
  const [status, setStatus] = useState('Cargando correo…');
  async function load() {
    setStatus('Cargando correo…');
    try {
      const response = await fetch('/api/gmail/messages');
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Gmail no disponible');
      setMessages(data.messages || []);
      setStatus('');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Gmail no disponible');
    }
  }
  useEffect(() => { void load(); }, []);
  useEffect(() => {
    const check = async () => {
      try {
        const response = await fetch('/api/tuki/calendar');
        if (!response.ok) return;
        const data = await response.json();
        const now = Date.now();
        const upcoming = (data.events || []).filter((event: { conflict?: boolean; start: string }) => event.conflict && event.start && new Date(event.start).getTime() > now && new Date(event.start).getTime() - now <= 30 * 60 * 1000);
        if (upcoming.length) {
          const minutes = Math.max(1, Math.round((new Date(upcoming[0].start).getTime() - now) / 60000));
          const text = `${upcoming.length} conflicto${upcoming.length === 1 ? '' : 's'} · ${upcoming[0].summary} en ${minutes} min`;
          setConflictWarning(text);
          const key = `muta-v2-notified-${user.id}-${new Date(upcoming[0].start).toISOString().slice(0, 16)}`;
          if (notifications === 'granted' && !localStorage.getItem(key)) {
            localStorage.setItem(key, '1');
            void systemNotify('Muta · Conflicto de agenda', text);
          }
        }
      } catch { /* Calendar opcional */ }
    };
    void check();
    const timer = setInterval(check, 60_000);
    return () => clearInterval(timer);
  }, [user.id]);
  async function enableNotifications() {
    const granted = await systemNotify('Muta', 'Avisos de agenda activados.');
    setNotifications(granted ? 'granted' : 'denied');
  }
  useEffect(() => {
    const check = async () => {
      try {
        const response = await fetch('/api/tuki/reminders');
        if (!response.ok) return;
        const data = await response.json();
        for (const reminder of data.reminders || []) {
          if (new Date(reminder.due).getTime() > Date.now()) continue;
          const key = `muta-v2-reminder-${user.id}-${reminder.id}`;
          if (localStorage.getItem(key)) continue;
          localStorage.setItem(key, '1');
          void systemNotify('Tuki · Recordatorio', reminder.text);
        }
      } catch { /* sin recordatorios */ }
    };
    void check();
    const timer = setInterval(check, 30_000);
    return () => clearInterval(timer);
  }, [user.id]);
  async function loadReview(kind: 'close-day' | 'weekly' | 'meeting-prep' | 'calendar') {
    const response = await fetch(`/api/tuki/${kind}`);
    const data = await response.json();
    if (!response.ok) return;
    if (kind === 'calendar') {
      const lines = (data.events || []).map((event: { summary: string; start: string; location?: string; conflict?: boolean }) => `${event.conflict ? '⚠ Conflicto · ' : ''}${event.summary}${event.start ? ` · ${new Date(event.start).toLocaleString('es-ES')}` : ''}${event.location ? ` · ${event.location}` : ''}`);
      if (data.conflicts?.length) lines.push(`${data.conflicts.length} solapamientos detectados.`);
      setReview({ title: 'Agenda de hoy y mañana', lines: lines.length ? lines : ['No hay eventos en Google Calendar.'] });
      return;
    }
    setReview({ title: kind === 'weekly' ? 'Revisión semanal' : kind === 'meeting-prep' ? 'Preparación de reuniones' : 'Cierre del día', lines: data.lines || [] });
  }
  async function toggleFollowUp(item: Commitment) {
    const enabled = !item.followUp;
    const response = await fetch('/api/tuki/commitments/followup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: item.id, enabled }) });
    if (response.ok) setCommitments(previous => previous.map(entry => entry.id === item.id ? { ...entry, followUp: enabled } : entry));
  }
  async function updateCommitment(id: string, status: 'done' | 'dismissed') {
    const response = await fetch('/api/tuki/commitments/status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, status }) });
    if (response.ok) setCommitments(previous => previous.map(item => item.id === id ? { ...item, status } : item));
  }
  return (
    <div className="personal-desk">
      <div className="personal-top"><span className="word">muta<span>.</span></span><span>Cuenta personal · Tuki</span><span className="prefs"><button type="button" onClick={() => setEngineOpen(true)}>Motor</button></span></div>
      <main className="personal-main">
        {conflictWarning && <div className="conflict-warning"><b>⚠ Agenda</b><span>{conflictWarning}</span><button onClick={() => { void loadReview('calendar'); setConflictWarning(''); }}>Ver agenda</button><button onClick={() => setConflictWarning('')}>Cerrar</button></div>}
        <p className="kicker">Tuki · Correo personal</p>
        <h1>Hola, {user.name}.</h1>
        <p className="lede">{user.email} · He conectado tu Gmail en modo lectura.</p>
        <div className="personal-actions"><button className="primary" onClick={load}>Actualizar correo</button><button onClick={() => setChatOpen(true)}>Hablar con Tuki</button><button onClick={() => setMutNotice(true)}>Hablar con tu Mut</button><button onClick={onLogout}>Desconectar</button></div>
        {status && <p className="fine">{status}</p>}
        <div className="tuki-functions">
          <section><h4>Correo</h4><div><button onClick={() => document.querySelector('.personal-briefing')?.scrollIntoView({ behavior: 'smooth' })}>Briefing</button><button onClick={() => setChatOpen(true)}>Último correo</button><button onClick={() => document.querySelector('.mail-groups')?.scrollIntoView({ behavior: 'smooth' })}>Bandeja</button></div></section>
          <section><h4>Agenda</h4><div><button onClick={() => void loadReview('calendar')}>Hoy</button><button onClick={() => void loadReview('meeting-prep')}>Reuniones</button><button onClick={() => void enableNotifications()}>{notifications === 'granted' ? 'Avisos activos' : 'Activar avisos'}</button></div></section>
          <section><h4>Seguimiento</h4><div><button onClick={() => document.querySelector('.commitments')?.scrollIntoView({ behavior: 'smooth' })}>Compromisos</button><button onClick={() => void loadReview('close-day')}>Cierre del día</button><button onClick={() => void loadReview('weekly')}>Semanal</button></div></section>
          <section><h4>Conexiones</h4><div className="connection-state">{connections ? <><span>Gmail: conectado</span><span className={connections.calendar ? '' : 'bad'}>Calendar: {connections.calendar ? 'conectado' : 'sin permiso'}</span>{!connections.calendar && <button onClick={() => window.location.assign('/api/auth/google/start')}>Reconectar Google</button>}</> : <span>Google no vinculado</span>}</div></section>
        </div>
        {mutNotice && <p className="mut-notice">Mut pertenece a una cuenta de empresa. Esta cuenta es personal: Tuki sí está disponible.</p>}
        {review && <div className="personal-briefing review-box"><b>{review.title}</b>{review.lines.map(line => <span key={line}>{line}</span>)}</div>}
        {briefing.length > 0 && <div className="personal-briefing"><b>Briefing de Tuki</b>{briefing.map(line => <span key={line}>{line}</span>)}</div>}
        {commitments.filter(item => item.status === 'pending').length > 0 && <section className="commitments"><div className="commitments-head"><b>Compromisos</b><span>{commitments.filter(item => item.status === 'pending').length} pendientes</span></div>{commitments.filter(item => item.status === 'pending').slice(0, 6).map(item => <article className="commitment" key={item.id}><div><span className="commitment-kind">{item.direction === 'outbound' ? 'Tú prometiste' : 'Te prometieron'}</span><b>{item.what}</b><small>{item.person} · {item.due}</small><p>{item.quote}</p></div><div className="commitment-actions"><button className={item.followUp ? 'follow-active' : ''} onClick={() => void toggleFollowUp(item)}>{item.followUp ? 'Seguimiento ✓' : 'Seguir'}</button><button onClick={() => void updateCommitment(item.id, 'done')}>Hecho</button><button onClick={() => void updateCommitment(item.id, 'dismissed')}>Descartar</button></div></article>)}</section>}
        <div className="mail-groups">
          {[
            { key: 'action', label: 'Requiere respuesta', hint: 'Pregunta, decisión o confirmación' },
            { key: 'waiting', label: 'Esperando', hint: 'Algo pendiente o en espera' },
            { key: 'info', label: 'Solo información', hint: 'Sin acción inmediata' },
            { key: 'noise', label: 'Ruido', hint: 'Automático o boletín' },
          ].map(group => {
            const items = messages.filter(message => message.bucket === group.key);
            return <section className="mail-group" key={group.key}>
              <div className="inbox-head"><b>{group.label}</b><span>{items.length}</span></div>
              <p className="mail-hint">{group.hint}</p>
              {items.map(message => <article className="mail" key={message.id}><b>{message.subject}</b><span>{message.from}</span><p>{message.snippet}</p><small>{message.reason}</small></article>)}
              {!items.length && <p className="mail-empty">Nada por aquí.</p>}
            </section>;
          })}
        </div>
      </main>
      {!chatOpen && <BottomChatBar lang={lang} allowMut={false} onOpen={(next) => { setChatAgent(next); setChatOpen(true); }} />}
      {chatOpen && <div className="inline-chat"><TukiOverlay lang={lang} user={{ name: user.name, id: user.id }} briefing={[]} useGmail useCalendar inline initialAgent={chatAgent} allowMut={false} onClose={() => setChatOpen(false)} /></div>}
      {engineOpen && <EnginePanel onClose={() => setEngineOpen(false)} />}
    </div>
  );
}


function SupportPanel({ dept, user, onClose }: { dept: Dept; user: Employee; onClose: () => void }) {
  const [items, setItems] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const load = async () => {
    const response = await fetch(`/api/mut/assignments?dept=${dept.id}`);
    const data = await response.json();
    if (response.ok) { setItems(data.assignments || []); setSelected((current: any) => data.assignments?.find((item: any) => item.id === current?.id) || data.assignments?.[0] || null); }
  };
  useEffect(() => { void load(); }, [dept.id]);
  const scan = async () => {
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await fetch('/api/support/scan', { method: 'POST' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'No se pudo escanear.');
      setMessage(`${data.found || 0} correos leídos · ${data.created || 0} asignaciones creadas`);
      await load();
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'No se pudo escanear.'); }
    finally { setBusy(false); }
  };
  const decide = async (status: 'approved' | 'rejected') => {
    if (!selected) return;
    setBusy(true); setError('');
    try {
      const response = await fetch(`/api/mut/assignments/${encodeURIComponent(selected.id)}/status`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status, actor: user.name }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'No se pudo decidir.');
      await load();
      setMessage(status === 'approved' ? 'Aprobada. Ya puedes crear el borrador.' : 'Rechazada y auditada.');
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'No se pudo decidir.'); }
    finally { setBusy(false); }
  };
  const draft = async () => {
    if (!selected) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await fetch(`/api/mut/assignments/${encodeURIComponent(selected.id)}/draft`, { method: 'POST' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'No se pudo crear el borrador.');
      setMessage('Borrador creado en Gmail. El envío sigue siendo humano.');
      await load();
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'No se pudo crear el borrador.'); }
    finally { setBusy(false); }
  };
  return (
    <div className="modal-scrim support-scrim" onClick={onClose}>
      <section className="support-panel" onClick={event => event.stopPropagation()}>
        <header>
          <div><p className="kicker">MUT · SOPORTE</p><h2>{dept.name}</h2><p className="fine">Correos con etiqueta <b>soporte</b> · revisión y decisión humana</p></div>
          <button onClick={onClose}>Cerrar</button>
        </header>
        <div className="support-actions"><button className="primary" onClick={() => void scan()} disabled={busy}>{busy ? 'Trabajando…' : 'Escanear bandeja'}</button><button onClick={() => void load()} disabled={busy}>Actualizar</button><span>{items.length} asignaciones</span></div>
        {message && <p className="support-message">{message}</p>}
        {error && <p className="login-error">{error}</p>}
        <div className="support-layout">
          <div className="support-list">
            {items.map(item => <button key={item.id} className={selected?.id === item.id ? 'active' : ''} onClick={() => setSelected(item)}><b>{item.title}</b><span>{item.customer || 'Cliente'} · {item.status}</span></button>)}
            {!items.length && <p className="fine">Sin asignaciones. Pulsa Escanear bandeja.</p>}
          </div>
          <div className="support-detail">
            {selected ? <>
              <p className="kicker">{selected.source === 'gmail' ? 'CORREO DE SOPORTE' : 'ASIGNACIÓN'}</p>
              <h2>{selected.title}</h2>
              <p className="fine">{selected.customerEmail || selected.customer}</p>
              <p>{selected.description}</p>
              <div className="badges"><span className="badge blue">{selected.dept.toUpperCase()} {Math.round((selected.confidence || 0) * 100)} %</span><span className="badge">{selected.status}</span><span className="badge">SLA {selected.slaHours} h</span></div>
              <h3>Propuesta de Mut</h3><p>{selected.reason || 'Sin motivo registrado.'}</p>
              <h3>Pasos</h3><ol>{selected.steps?.map((step: string) => <li key={step}>{step}</li>)}</ol>
              <h3>Auditoría</h3><div className="support-audit">{selected.audit?.map((entry: any, index: number) => <p key={index}><b>{entry.action}</b> · {entry.actor} · {new Date(entry.at).toLocaleString('es-ES')}</p>)}</div>
              <div className="buttons">
                {selected.status === 'assigned' && <><button className="primary" onClick={() => void decide('approved')} disabled={busy}>Aprobar</button><button onClick={() => void decide('rejected')} disabled={busy}>Rechazar</button></>}
                {selected.status === 'approved' && !selected.draftId && <button className="primary" onClick={() => void draft()} disabled={busy}>{busy ? 'Redactando…' : 'Crear borrador en Gmail'}</button>}
                {selected.draftId && <a className="support-draft-link" href="https://mail.google.com/mail/u/0/#drafts" target="_blank" rel="noreferrer">Abrir borrador en Gmail</a>}
              </div>
            </> : <p className="fine">Selecciona una solicitud.</p>}
          </div>
        </div>
      </section>
    </div>
  );
}


function AssignmentsView({ lang, dept, incidents, onOpen, onBack }: {
  lang: Lang; dept: Dept; incidents: Incident[]; onOpen: (id: string) => void; onBack: () => void;
}) {
  return (
    <section className="page assignments-page">
      <button className="back-link" onClick={onBack}>← Mi Mut</button>
      <p className="kicker">Asignaciones · {dept.name}</p>
      <h1>{lang === 'en' ? `Work for ${dept.name}.` : `Trabajo de ${dept.name}.`}</h1>
      <p className="lede">{lang === 'en' ? 'Cases Mut.infra prepared for your team. Open one to review evidence and decide.' : 'Casos que Mut.infra ha preparado para tu equipo. Abre uno para revisar la evidencia y decidir.'}</p>
      <div className="assignment-list">
        {incidents.map(item => (
          <button className="assignment-row" key={item.id} onClick={() => onOpen(item.id)}>
            <div><b>{item.title}</b><span>{item.description}</span></div>
            <div className="assignment-meta"><span className="badge blue">{Math.round(item.confidence * 100)} %</span><span className={`badge ${item.status === 'approved' ? 'ok' : ''}`}>{item.status}</span><span className="assignment-arrow">→</span></div>
          </button>
        ))}
        {!incidents.length && <div className="empty-panel"><b>Sin asignaciones todavía.</b><p>Cuando Mut.infra reciba una solicitud, aparecerá aquí.</p></div>}
      </div>
    </section>
  );
}

function ProceduresView({ lang, dept, incidents, onBack }: {
  lang: Lang; dept: Dept; incidents: Incident[]; onBack: () => void;
}) {
  const procedures = [...new Map(incidents.map(item => [item.procedure, item])).values()];
  return (
    <section className="page procedures-page">
      <button className="back-link" onClick={onBack}>← Mi Mut</button>
      <p className="kicker">Procedimientos · {dept.name}</p>
      <h1>{lang === 'en' ? 'Rules Mut applies.' : 'Reglas que Mut aplica.'}</h1>
      <p className="lede">{lang === 'en' ? 'Every case carries a procedure and a version. Mut does not improvise: it applies what is already defined.' : 'Cada caso lleva asociado un procedimiento y una versión. Mut no improvisa: aplica lo que ya está definido.'}</p>
      <div className="procedure-list">
        {procedures.map(item => (
          <article key={item.procedure}>
            <header><span className="badge blue">{item.procedure}</span><span className="fine">v{item.procedureVersion}</span></header>
            <p>{item.reason}</p>
            <ol>{item.steps.map(step => <li key={step}>{step}</li>)}</ol>
          </article>
        ))}
        {!procedures.length && <div className="empty-panel"><b>Sin procedimientos cargados.</b><p>Los procedimientos aparecerán cuando haya un caso asociado.</p></div>}
      </div>
    </section>
  );
}

function DepartmentView({ lang, dept, user, contextOpen = true, incidents, selected, onSelect, onDecide, onHome, onNew, onProcedures }: {
  lang: Lang; dept: Dept; user: Employee; contextOpen?: boolean; incidents: Incident[]; selected?: Incident; onSelect: (id: string) => void; onDecide: (id: string, status: Status) => void; onHome: () => void; onNew: () => void; onProcedures: () => void;
}) {
  const [supportOpen, setSupportOpen] = useState(false);
  const pendingCount = incidents.filter(item => item.status === 'pending').length;
  return (
    <div className={`dept-view ${contextOpen ? '' : 'context-collapsed'}`}>
      <div className="dept-list">
        <div className="dept-list-head"><button onClick={onHome}>← Mi Mut</button><h2>{dept.name}</h2><p>Mut de {dept.name}</p><button className="new-inline" onClick={onNew}>+ Nueva incidencia</button><button className="new-inline support-open" onClick={() => setSupportOpen(true)}>Bandeja de soporte</button></div>
        {incidents.map(item => (
          <button className="incident-item" data-active={selected?.id === item.id} key={item.id} onClick={() => onSelect(item.id)}>
            <b>{item.title}</b><span>{item.system} · {Math.round(item.confidence * 100)} % · {item.status === 'pending' ? 'pendiente' : item.status}</span>
          </button>
        ))}
        {!incidents.length && <p className="fine">Sin incidencias.</p>}
      </div>
      {selected ? (
        <article className="incident-detail">
          <p className="kicker">Incidencia enrutada</p>
          <h1>{selected.title}</h1>
          <div className="badges">
            <span className="badge blue">{dept.name} {Math.round(selected.confidence * 100)} %</span>
            {selected.alternative && <span className="badge">{DEPTS.find(d => d.id === selected.alternative)?.name} dependencia</span>}
            <span className="badge">{selected.status === 'pending' ? 'Pendiente' : selected.status}</span>
            <span className="badge">SLA {selected.sla}</span>
          </div>
          <h3>{lang === 'en' ? 'What happened' : 'Qué ha pasado'}</h3><p>{selected.description}</p>
          <h3>{lang === 'en' ? 'Applied procedure' : 'Procedimiento aplicado'}</h3>
          <div className="procedure"><b>{selected.procedure} · {selected.procedureVersion}</b><ol>{selected.steps.map(step => <li key={step}>{step}</li>)}</ol></div>
          <h3>{lang === 'en' ? 'Mut proposal' : 'Propuesta de Mut'}</h3><div className="proposal">{selected.proposal}</div>
          <div className="buttons">
            {selected.status === 'pending' ? <><button className="primary" onClick={() => onDecide(selected.id, 'approved')}>{lang === 'en' ? 'Approve and run' : 'Aprobar y ejecutar'}</button><button onClick={() => onDecide(selected.id, 'rejected')}>{lang === 'en' ? 'Reject' : 'Rechazar'}</button></> : <span className="fine">Decidido. Mut no modificará nada más.</span>}
          </div>
        </article>
      ) : (
        <div className="incident-detail mut-welcome">
          <p className="kicker">Tu Mut</p>
          <h1>{t(lang, 'mut.greeting')}, {user.name}.</h1>
          <p className="lede">Soy Mut.{dept.id}. {t(lang, 'mut.question')}</p>
          <div className="welcome-summary"><b>{t(lang, 'mut.today')}</b><span>{incidents.length} {incidents.length === 1 ? 'asignación' : 'asignaciones'} · {pendingCount} {pendingCount === 1 ? 'espera' : 'esperan'} tu OK</span></div>
          <div className="buttons"><button className="primary" onClick={() => incidents[0] && onSelect(incidents[0].id)}>{t(lang, 'mut.see')}</button><button onClick={() => setSupportOpen(true)}>Bandeja de soporte</button><button onClick={onProcedures}>{t(lang, 'mut.review')}</button></div>
        </div>
      )}
      <aside className="context">
        {selected ? (
          <>
            <h3>Por qué {dept.name}</h3><div className="side-card"><p><b>Motivo.</b> {selected.reason}</p></div>
            <h3>Normativa</h3><div className="side-card"><p>“Todo cambio de acceso requiere retirar el rol anterior antes de asignar el nuevo.”</p><small>Política de accesos · v5</small></div>
            <h3>Evidencia</h3><div className="side-card">{selected.evidence.map(item => <p key={item} className="evidence-line">· {item}</p>)}</div>
            <h3>Mut.infra</h3><div className="side-card"><p>Enrutado a {dept.name}. El triaje no ve datos personales ni la nómina completa.</p></div>
          </>
        ) : (
          <>
            <h3>Tu Mut</h3><div className="side-card"><p><b>Mut.{dept.id}</b><br/>Tu Mut de {dept.name}.</p></div>
            <h3>Tu rol</h3><div className="side-card"><p>{user.role} · {dept.name}</p></div>
            <h3>Primer día</h3><div className="side-card"><p>Despacho configurado. Tuki ya está disponible.</p></div>
          </>
        )}
      </aside>
      {supportOpen && <SupportPanel dept={dept} user={user} onClose={() => setSupportOpen(false)} />}
    </div>
  );
}

function Login({ lang, setLang, theme, setTheme, onLogin }: { lang: Lang; setLang: (lang: Lang) => void; theme: 'light' | 'dark'; setTheme: (theme: 'light' | 'dark') => void; onLogin: (user: Employee) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [googleError, setGoogleError] = useState(() => ['error', 'config'].includes(new URLSearchParams(window.location.search).get('google') || ''));
  const [error, setError] = useState('');
  const [engineOpen, setEngineOpen] = useState(false);
  function submit(event: FormEvent) {
    event.preventDefault();
    const match = USERS.find(user => user.email.toLowerCase() === email.trim().toLowerCase() && user.password === password);
    if (!match) { setError('Correo o contraseña incorrectos.'); return; }
    setError('');
    onLogin(match);
  }
  return (
    <div className="login">
      <div className="onboard-top"><span className="word">muta<span>.</span></span><span className="prefs"><button type="button" onClick={() => setEngineOpen(true)}>Motor</button><button onClick={() => setLang(lang === 'es' ? 'en' : 'es')}>{t(lang, 'lang.en')}</button><button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? t(lang, 'theme.light') : t(lang, 'theme.dark')}</button><span>{t(lang, 'app.access')} · Aurora Suministros</span></span></div>
      <div className="login-body login-solo">
        <div>
          <p className="kicker">{t(lang, 'login.kicker')}</p>
          <h1>{t(lang, 'login.title')}</h1>
          <p className="lede">{t(lang, 'login.lede')}</p>
          <form className="login-form" onSubmit={submit}>
            <label>{t(lang, 'login.email')}<input type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="username" required /></label>
            <label>{t(lang, 'login.password')}<input type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete="current-password" required /></label>
            {error && <p className="login-error">{error}</p>}
            <button className="primary" type="submit">{t(lang, 'login.enter')}</button>
            <div className="login-divider"><span>{lang === 'en' ? 'or' : 'o'}</span></div>
            <button type="button" className="google-btn" onClick={() => { setGoogleError(false); window.location.assign('/api/auth/google/start'); }}>
              <span className="google-g">G</span>{lang === 'en' ? 'Continue with Google' : 'Continuar con Google'}
            </button>
            {googleError && <p className="google-setup">{lang === 'en' ? 'Google sign-in failed. Check google-oauth.json, the OAuth client and the redirect URI.' : 'No se pudo conectar con Google. Revisa google-oauth.json, el cliente OAuth y la URI de redirección.'}</p>}
            <div className="demo-entry">
              <button type="button" className="demo-btn" onClick={() => window.location.assign('/?demo=company')}>{lang === 'en' ? 'Enter demo · fictional data' : 'Entrar en la demo · datos ficticios'}</button>
              <small>{lang === 'en' ? 'No Gmail or real account. Explore Mut and Tuki.' : 'Sin Gmail ni cuenta real. Explora Mut y Tuki.'}</small>
            </div>
            <small>{t(lang, 'login.note')}</small>
          </form>
        </div>

      </div>
      {engineOpen && <EnginePanel onClose={() => setEngineOpen(false)} />}
    </div>
  );
}

function DeskSetup({ lang, user, onDone }: { lang: Lang; user: Employee; onDone: (config: DeskConfig) => void }) {
  const [role, setRole] = useState(user.role);
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('18:00');
  const [modules, setModules] = useState<string[]>(['Asignaciones', 'KPIs', 'Agenda', 'Procedimientos']);
  const dept = DEPTS.find(item => item.id === user.deptId)!;
  function toggle(module: string) {
    setModules(prev => prev.includes(module) ? prev.filter(item => item !== module) : [...prev, module]);
  }
  return (
    <div className="onboard">
      <div className="onboard-top"><span className="word">muta<span>.</span></span><span>{user.name} · {dept.name} · Configuración del Despacho</span></div>
      <div className="onboard-body">
        <p className="kicker">Mut.{user.deptId}</p>
        <h1>{t(lang, 'desk.title')}</h1>
        <p className="lede">Soy Mut.{user.deptId}. {t(lang, 'desk.lede')}</p>
        <div className="desk-form">
          <label>{t(lang, 'desk.department')}<input value={dept.name} readOnly /></label>
          <label>{t(lang, 'desk.role')}<input value={role} onChange={event => setRole(event.target.value)} /></label>
          <div className="desk-row">
            <label>{t(lang, 'desk.start')}<input type="time" value={start} onChange={event => setStart(event.target.value)} /></label>
            <label>{t(lang, 'desk.end')}<input type="time" value={end} onChange={event => setEnd(event.target.value)} /></label>
          </div>
          <div className="desk-modules"><span>{t(lang, 'desk.modules')}</span>{['Asignaciones', 'KPIs', 'Agenda', 'Procedimientos'].map(module => <button type="button" className={modules.includes(module) ? 'on' : ''} key={module} onClick={() => toggle(module)}>{modules.includes(module) ? '✓ ' : ''}{module}</button>)}</div>
        </div>
        <button className="primary" onClick={() => onDone({ department: user.deptId, role, start, end, modules })}>{t(lang, 'desk.save')}</button>
        <p className="fine">{t(lang, 'desk.note')}</p>
      </div>
      <div className="onboard-foot">Tu Mut usará este horario para saber cuándo estás disponible.</div>
    </div>
  );
}

function TukiIntro({ lang, user, onClose }: { lang: Lang; user: Employee; onClose: () => void }) {
  return (
    <div className="tuki-intro-scrim" onClick={onClose}>
      <div className="tuki-intro" onClick={event => event.stopPropagation()}>
        <img src="/tuki.png" alt="Tuki" />
        <p className="kicker">{lang === 'en' ? 'After setting up your Desk' : 'Después de configurar tu Despacho'}</p>
        <h2>{lang === 'en' ? 'Hi' : 'Hola'}, {user.name}. {lang === 'en' ? 'I am Tuki.' : 'Soy Tuki.'}</h2>
        <p>Estoy aquí para tu día: tu agenda, tus correos y tus ideas. No veo las asignaciones de Mut.{user.deptId} ni los datos de la empresa.</p>
        <button className="primary" onClick={onClose}>{lang === 'en' ? 'Start with Tuki' : 'Empezar con Tuki'}</button>
      </div>
    </div>
  );
}

type ChatAgent = 'tuki' | 'mut';

function BottomChatBar({ lang, allowMut, onOpen }: { lang: Lang; allowMut: boolean; onOpen: (agent: ChatAgent) => void }) {
  const [agent, setAgent] = useState<ChatAgent>('tuki');
  return (
    <div className="bottom-chat-bar">
      <div className="bottom-agent-tabs">
        <button className={agent === 'tuki' ? 'active' : ''} onClick={() => setAgent('tuki')}>Tuki</button>
        <button className={agent === 'mut' ? 'active' : ''} disabled={!allowMut} title={!allowMut ? 'Mut solo en cuenta de empresa' : ''} onClick={() => setAgent('mut')}>Mut</button>
      </div>
      <button className="bottom-chat-open" onClick={() => onOpen(agent)}>{agent === 'mut' ? 'Habla con tu Mut…' : (lang === 'en' ? 'Talk to Tuki…' : 'Habla con Tuki…')}</button>
      <button className="bottom-chat-send" onClick={() => onOpen(agent)}>↑</button>
    </div>
  );
}

type MailView = { id: string; subject: string; from: string; body: string };

function EmailWorkspace({ lang, email, name, onClose }: { lang: Lang; email: MailView; name: string; onClose: () => void }) {
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  async function askTuki() {
    setBusy(true);
    setStatus('');
    try {
      const response = await fetch('/api/tuki/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userName: name, messages: [{ role: 'user', content: `Ayúdame a responder este correo. Devuelve solo el texto del borrador, sin explicaciones.\n\nDe: ${email.from}\nAsunto: ${email.subject}\n\n${email.body.slice(0, 3000)}` }] }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Tuki no disponible.');
      setDraft(data.reply);
      setStatus('Borrador preparado por Tuki. Revísalo antes de aprobar.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Tuki no disponible.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="modal-scrim email-scrim" onClick={onClose}>
      <section className="email-workspace" onClick={event => event.stopPropagation()}>
        <header><div><p className="kicker">Tuki · correo</p><h2>{email.subject}</h2><span>{email.from}</span></div><button onClick={onClose}>Cerrar</button></header>
        <div className="email-grid">
          <article className="email-original"><b>Correo recibido</b><p>{email.body}</p></article>
          <article className="email-editor"><b>{lang === 'en' ? 'Your reply' : 'Tu respuesta'}</b><textarea value={draft} onChange={event => setDraft(event.target.value)} rows={9} placeholder="Escribe o pide ayuda a Tuki…" /><div className="email-actions"><button onClick={askTuki} disabled={busy}>{busy ? 'Tuki escribiendo…' : 'Pedir ayuda a Tuki'}</button><button className="primary" onClick={() => setStatus('Borrador aprobado. No se ha enviado: falta permiso de envío.')} disabled={!draft.trim()}>Aprobar borrador</button></div>{status && <p className="email-status">{status}</p>}</article>
        </div>
      </section>
    </div>
  );
}

type SkillMeta = { id: string; name: string; description: string; source: string };

type Commitment = { id: string; followUp?: boolean; source?: string; direction: 'inbound' | 'outbound'; person: string; what: string; due: string; quote: string; status: 'pending' | 'done' | 'dismissed'; sourceSubject: string };

type PluginMeta = { id: string; name: string; version: string; description: string; source: string; mcpServers: string[] };

function PluginsPanel({ userId, onClose }: { userId: string; onClose: () => void }) {
  const [plugins, setPlugins] = useState<PluginMeta[]>([]);
  const [tools, setTools] = useState<Record<string, { name: string; description: string }[]>>({});
  const [results, setResults] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<{ plugin: string; server: string; tool: string; approvalId: string; args: Record<string, unknown> } | null>(null);
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    fetch('/api/plugins').then(response => response.ok ? response.json() : Promise.reject()).then(data => setPlugins(data.plugins || [])).catch(() => setError('No se pudieron cargar los plugins.'));
  }, []);
  async function loadTools(pluginId: string, server: string) {
    const key = `${pluginId}:${server}`;
    try {
      const response = await fetch(`/api/mcp/tools?plugin=${encodeURIComponent(pluginId)}&server=${encodeURIComponent(server)}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'MCP no disponible.');
      setTools(previous => ({ ...previous, [key]: data.tools || [] }));
    } catch (caught) {
      setTools(previous => ({ ...previous, [key]: [{ name: 'error', description: caught instanceof Error ? caught.message : 'Error MCP' }] }));
    }
  }
  async function runTool(plugin: string, server: string, tool: string, approvalId: string) {
    try {
      const response = await fetch('/api/mcp/call', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plugin, server, tool, approvalId }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'MCP no disponible.');
      setResults(previous => ({ ...previous, [`${plugin}:${server}:${tool}`]: JSON.stringify(data.result) }));
    } catch (caught) {
      setResults(previous => ({ ...previous, [`${plugin}:${server}:${tool}`]: caught instanceof Error ? caught.message : 'Error MCP' }));
    }
  }
  async function requestTool(plugin: string, server: string, tool: string) {
    try {
      const args = { text: 'Hola desde Muta' };
      const response = await fetch('/api/mcp/approve', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plugin, server, tool, args, userId }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'No se pudo preparar la aprobación.');
      if (data.policy === 'allow') { await runTool(plugin, server, tool, data.approvalId); return; }
      setPending({ plugin, server, tool, approvalId: data.approvalId, args });
    } catch (caught) {
      setResults(previous => ({ ...previous, [`${plugin}:${server}:${tool}`]: caught instanceof Error ? caught.message : 'Error MCP' }));
    }
  }
  async function executePending() {
    if (!pending) return;
    if (remember) {
      await fetch('/api/mcp/permissions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user: userId, plugin: pending.plugin, server: pending.server, tool: pending.tool, policy: 'allow' }) }).catch(() => {});
    }
    const current = pending;
    setPending(null);
    setRemember(false);
    await runTool(current.plugin, current.server, current.tool, current.approvalId);
  }
  return (
    <div className="modal-scrim skills-scrim" onClick={onClose}>
      <section className="skills-panel" onClick={event => event.stopPropagation()}>
        <header><div><p className="kicker">MUTA_HOME</p><h2>Plugins y MCP</h2></div><button onClick={onClose}>Cerrar</button></header>
        <p className="fine">Un plugin puede aportar skills y servidores MCP. Las herramientas se listan, no se ejecutan solas.</p>
        {error && <p className="login-error">{error}</p>}
        <div className="skills-list">
          {plugins.map(plugin => <article className="plugin-row" key={plugin.id}><div className="plugin-title"><b>{plugin.name}</b><span>{plugin.source} · v{plugin.version || '0.0'}</span></div><p>{plugin.description}</p>{plugin.mcpServers.map(server => { const key = `${plugin.id}:${server}`; return <div className="mcp-server" key={server}><div><b>MCP · {server}</b>{tools[key]?.map(tool => <span className="mcp-tool" key={tool.name}>{tool.name} — {tool.description}<button className="mcp-run" onClick={() => void requestTool(plugin.id, server, tool.name)}>Probar</button>{results[`${plugin.id}:${server}:${tool.name}`] && <pre className="mcp-result">{results[`${plugin.id}:${server}:${tool.name}`]}</pre>}</span>)}</div><button onClick={() => loadTools(plugin.id, server)}>Ver herramientas</button></div>; })}{pending && pending.plugin === plugin.id && <div className="mcp-confirm"><b>Confirmar {pending.tool}</b><span>Args: {JSON.stringify(pending.args)}</span><label className="mcp-remember"><input type="checkbox" checked={remember} onChange={event => setRemember(event.target.checked)} /> Recordar</label><button onClick={() => void executePending()}>Ejecutar</button><button onClick={() => setPending(null)}>Cancelar</button></div>}{!plugin.mcpServers.length && <p className="fine">Solo skills.</p>}</article>)}
          {!plugins.length && !error && <p className="fine">No hay plugins instalados.</p>}
        </div>
      </section>
    </div>
  );
}

function SkillsPanel({ activeId, onPick, onClose }: { activeId?: string | null; onPick: (skill: SkillMeta) => void; onClose: () => void }) {
  const [skills, setSkills] = useState<SkillMeta[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    fetch('/api/skills').then(response => response.ok ? response.json() : Promise.reject()).then(data => setSkills(data.skills || [])).catch(() => setError('No se pudieron cargar las skills.'));
  }, []);
  return (
    <div className="modal-scrim skills-scrim" onClick={onClose}>
      <section className="skills-panel" onClick={event => event.stopPropagation()}>
        <header><div><p className="kicker">MUTA_HOME</p><h2>Skills</h2></div><button onClick={onClose}>Cerrar</button></header>
        <p className="fine">Una skill son instrucciones que Tuki puede seguir en esta conversación.</p>
        {error && <p className="login-error">{error}</p>}
        <div className="skills-list">
          {skills.map(skill => <article className={`skill-row ${activeId === skill.id ? 'active' : ''}`} key={skill.id}><div><b>{skill.name}</b><span>{skill.source} · {skill.id}</span><p>{skill.description}</p></div><button onClick={() => onPick(skill)}>{activeId === skill.id ? 'Activa' : 'Usar'}</button></article>)}
          {!skills.length && !error && <p className="fine">No hay skills en MUTA_HOME.</p>}
        </div>
      </section>
    </div>
  );
}

function TukiOverlay({ lang, user, briefing, onSleep, onClose, useGmail = false, useCalendar = false, dock = false, inline = false, initialAgent = 'tuki', allowMut = false, department = '' }: { lang: Lang; user: { name: string; id: string }; briefing: string[]; onSleep?: () => void; onClose: () => void; useGmail?: boolean; useCalendar?: boolean; dock?: boolean; inline?: boolean; initialAgent?: ChatAgent; allowMut?: boolean; department?: string }) {
  const [agent, setAgent] = useState<ChatAgent>(initialAgent);
  const greeting = (next: ChatAgent) => next === 'mut' ? `Hola, ${user.name}. Soy Mut.${department}. Puedo ayudarte con el trabajo de tu departamento.` : (lang === 'en' ? `Good morning, ${user.name}. I am Tuki. Ask me about your day, your mail or what to prepare.` : `Buenos días, ${user.name}. Soy Tuki. Pregúntame por tu día, tu correo o qué preparar.`);
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant'; content: string; email?: { id: string; subject: string; from: string; body: string }; tools?: { name: string; ok: boolean; count?: number; error?: string }[] }[]>([
    { role: 'assistant', content: greeting(initialAgent) },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [memoryReady, setMemoryReady] = useState(false);
  const [modelMode, setModelMode] = useState<'text' | 'vision'>('text');
  const threadRef = useRef<HTMLDivElement>(null);
  const [usage, setUsage] = useState<{ engine?: string; model: string; tokens?: number; prompt_tokens?: number; completion_tokens?: number; tokens_per_second?: number | null; eval_ms?: number | null } | null>(null);
  const [attachments, setAttachments] = useState<{ name: string; type: string; text: string; kind: 'text' | 'image' | 'pdf' | 'file'; base64?: string; images?: string[]; preview?: string }[]>([]);
  const [recording, setRecording] = useState(false);
  const [dictating, setDictating] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const recognitionRef = useRef<any>(null);
  useEffect(() => {
    let active = true;
    fetch(`/api/memory?user=${encodeURIComponent(user.id)}`).then(response => response.ok ? response.json() : null).then(data => {
      if (active && data?.messages?.length) setMessages(data.messages);
      if (active) setMemoryReady(true);
    }).catch(() => setMemoryReady(true));
    return () => { active = false; };
  }, [user.id]);
  useEffect(() => {
    if (!memoryReady) return;
    void fetch('/api/memory', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user: user.id, messages }) }).catch(() => {});
  }, [messages, memoryReady, user.id]);
  const [openEmail, setOpenEmail] = useState<MailView | null>(null);
  const [skillsOpen, setSkillsOpen] = useState(false);
  const [pluginsOpen, setPluginsOpen] = useState(false);
  const [skill, setSkill] = useState<SkillMeta | null>(null);
  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    const next: { name: string; type: string; text: string; kind: 'text' | 'image' | 'pdf' | 'file'; base64?: string; images?: string[]; preview?: string }[] = [];
    for (const file of Array.from(files).slice(0, 4)) {
      if (file.type.startsWith('image/')) {
        const image = await imagePayload(file);
        next.push({ name: file.name, type: file.type, text: '', kind: 'image', ...image });
      } else if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
        try { const pdf = await pdfPayload(file); next.push({ name: file.name, type: 'application/pdf', text: pdf.text, images: pdf.images, preview: pdf.preview, kind: 'pdf' }); }
        catch (error) { console.error('PDF render failed', error); next.push({ name: file.name, type: 'application/pdf', text: '', kind: 'file' }); }
      } else {
        const readable = file.type.startsWith('text/') || /\.(txt|md|json|csv|log)$/i.test(file.name);
        next.push({ name: file.name, type: file.type || 'archivo', text: readable ? (await file.text()).slice(0, 5000) : '', kind: readable ? 'text' : 'file' });
      }
    }
    setAttachments(previous => [...previous, ...next].slice(0, 4));
  }

  function toggleDictation() {
    if (dictating) { recognitionRef.current?.stop(); setDictating(false); return; }
    const Recognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!Recognition) { setError('El dictado no está disponible en este navegador.'); return; }
    const recognition = new Recognition();
    const base = input;
    recognition.lang = lang === 'en' ? 'en-US' : 'es-ES';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = (event: any) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) transcript += event.results[i][0].transcript;
      setInput(`${base} ${transcript}`.trim());
    };
    recognition.onerror = () => { setDictating(false); setError('No se pudo iniciar el dictado.'); };
    recognition.onend = () => setDictating(false);
    recognition.start();
    recognitionRef.current = recognition;
    setDictating(true);
  }

  async function toggleRecording() {
    if (recording) { mediaRef.current?.stop(); setRecording(false); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        setAttachments(previous => [...previous, { name: `audio-${Date.now()}.webm`, type: blob.type || 'audio/webm', text: '', kind: 'file' as const }].slice(0, 4));
        stream.getTracks().forEach(track => track.stop());
        setRecording(false);
      };
      recorder.start();
      mediaRef.current = recorder;
      setRecording(true);
    } catch { setError('No se pudo acceder al micrófono.'); }
  }

  useEffect(() => {
    const thread = threadRef.current;
    if (thread) thread.scrollTop = thread.scrollHeight;
  }, [messages, busy]);

  async function send() {
    const text = input.trim();
    if ((!text && !attachments.length) || busy) return;
    const attachmentText = attachments.map(item => `[Archivo: ${item.name}]\n${item.text || (item.kind === 'image' ? '(imagen adjunta para visión)' : '(solo metadatos; audio o binario sin transcripción)')}`).join('\n\n');
    const images = attachments.flatMap(item => [...(item.images || []), ...(item.base64 ? [item.base64] : [])]);
    const content = [text, attachmentText].filter(Boolean).join('\n\n');
    const next = [...messages, { role: 'user' as const, content }];
    setMessages(next);
    setInput('');
    setAttachments([]);
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/tuki/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: next, userName: user.name, useGmail: agent === 'tuki' && useGmail, useCalendar: agent === 'tuki' && useCalendar, task: images.length ? 'vision' : modelMode, images, skillId: agent === 'tuki' ? skill?.id || null : null, agent, department }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Tuki no disponible.');
      setMessages([...next, { role: 'assistant', content: data.reply, email: data.email, tools: data.toolCalls }]);
      if (data.usage) setUsage(data.usage);
      if (data.toolError) setError(`Herramienta: ${data.toolError}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Tuki no disponible.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={`tuki-overlay ${inline ? 'inline' : ''}`} onClick={onClose}>
      <aside className={`tuki-panel ${dock ? 'dock' : ''} ${inline ? 'inline' : ''}`} onClick={event => event.stopPropagation()}>
        <div className="tuki-head"><img src="/tuki.png" alt="Tuki" /><div><b>{agent === 'mut' ? 'Mut' : 'Tuki'}</b><span>{agent === 'mut' ? `Mut.${department}` : (lang === 'en' ? 'Personal assistant' : 'Asistente personal')} · {user.name}</span></div><div className="agent-switch"><button className={agent === 'tuki' ? 'active' : ''} onClick={() => { setAgent('tuki'); setMessages([{ role: 'assistant', content: greeting('tuki') }]); }}>Tuki</button><button className={agent === 'mut' ? 'active' : ''} disabled={!allowMut} onClick={() => { setAgent('mut'); setMessages([{ role: 'assistant', content: greeting('mut') }]); }}>Mut</button></div><i>DeepSeek API</i><button className="skill-open" onClick={() => setSkillsOpen(true)}>Skills</button><button className="skill-open" onClick={() => setPluginsOpen(true)}>Plugins</button><button onClick={onClose}>{lang === 'en' ? 'Close' : 'Cerrar'}</button></div>
        <div className="tuki-body">
          {briefing.length > 0 && <div className="tuki-briefing"><b>{lang === 'en' ? 'While you were away' : 'Mientras no estabas'}</b>{briefing.map(line => <span key={line}>{line}</span>)}</div>}
          <div className="chat-thread" ref={threadRef}>
            {messages.map((message, index) => <div className={`chat-msg ${message.role}`} key={`${message.role}-${index}`}><b>{message.role === 'user' ? (lang === 'en' ? 'You' : 'Tú') : 'Tuki'}</b><p>{message.content}</p>{message.tools?.length ? <div className="tool-trace">{message.tools.map(tool => <span key={tool.name} className={tool.ok ? '' : 'bad'}>{tool.name.startsWith('gmail') ? 'Gmail' : tool.name === 'calendar_list_events' ? 'Calendar' : tool.name}{tool.ok ? ` · ${tool.count ?? 0}` : ' · error'}</span>)}</div> : null}{message.email && <div className="email-card"><b>{message.email.subject}</b><span>{message.email.from}</span><pre>{message.email.body}</pre><div className="email-buttons"><button onClick={() => setOpenEmail(message.email!)}>Abrir y responder</button><a href={`https://mail.google.com/mail/u/0/#inbox/${message.email.id}`} target="_blank" rel="noreferrer">Gmail</a></div></div>}</div>)}
            {busy && <div className="chat-msg assistant"><b>Tuki</b><p className="chat-typing">…</p></div>}
          </div>
          {error && <p className="login-error">{error}</p>}
          <div className="private"><b>Tuki no accede a la infraestructura.</b><br />Mut le pasa solo los resúmenes que tú autorizas. Nada de ERP, procedimientos completos ni datos de otros.</div>
        </div>
        {onSleep && agent === 'tuki' && <div className="tuki-actions"><button onClick={onSleep}>{lang === 'en' ? 'Sleep mode' : 'Modo sueño'}</button></div>}
        {skill && <div className="skill-active"><span>Skill: {skill.name}</span><button onClick={() => setSkill(null)}>Quitar</button></div>}
        <div className="dsh-composer">
          {attachments.length > 0 && <div className="attachment-row">{attachments.map(item => <span key={item.name}>{item.preview && <img src={item.preview} alt="" />}{item.name}<button onClick={() => setAttachments(previous => previous.filter(file => file.name !== item.name))}>×</button></span>)}</div>}
          <div className="dsh-inputrow"><input value={input} onChange={event => setInput(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send(); } }} placeholder={lang === 'en' ? 'Send a message or attach a file…' : 'Envía un mensaje o adjunta un archivo…'} disabled={busy} /><button onClick={() => void send()} disabled={busy}>↑</button></div>
          <div className="dsh-tools"><button onClick={() => fileRef.current?.click()} title="Adjuntar archivo">+</button><button className={recording ? 'recording' : ''} onClick={() => void toggleRecording()} title="Grabar audio">{recording ? '■' : '●'}</button><button className={dictating ? 'recording' : ''} onClick={toggleDictation} title="Dictar">{dictating ? '…' : '⌁'}</button><div className="model-picker" role="group" aria-label="Modelo de la conversación"><span className="model-label">Modelo</span><button aria-pressed={modelMode === 'text'} className={modelMode === 'text' ? 'active' : ''} onClick={() => setModelMode('text')}>Texto</button><button aria-pressed={modelMode === 'vision'} className={modelMode === 'vision' ? 'active' : ''} onClick={() => setModelMode('vision')}>Visión</button></div>{usage && <span className="model-usage">{usage.engine === 'deepseek' ? `DeepSeek · ${usage.tokens ?? 0} tok` : `${usage.tokens_per_second ? `${usage.tokens_per_second} tok/s` : 'local'} · ${usage.eval_ms ?? 0} ms`}</span>}</div>
          <input ref={fileRef} type="file" accept="image/*,.pdf,.txt,.md,.json,.csv,.log" multiple hidden onChange={event => { void addFiles(event.target.files); event.target.value = ''; }} />
        </div>
      </aside>
      {openEmail && <EmailWorkspace lang={lang} email={openEmail} name={user.name} onClose={() => setOpenEmail(null)} />}
      {skillsOpen && <SkillsPanel activeId={skill?.id} onPick={picked => { setSkill(picked); setSkillsOpen(false); }} onClose={() => setSkillsOpen(false)} />}
      {pluginsOpen && <PluginsPanel userId={user.id} onClose={() => setPluginsOpen(false)} />}
    </div>
  );
}

function NewIncident({ lang, onClose, onCreate }: { lang: Lang; onClose: () => void; onCreate: (title: string, description: string, remote?: RemoteClassification) => void }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/classify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: title.trim(), description: description.trim() }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'DeepSeek no disponible.');
      onCreate(title.trim(), description.trim(), data);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo clasificar.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="modal-scrim" onClick={onClose}>
      <form className="modal" onClick={event => event.stopPropagation()} onSubmit={submit}>
        <p className="kicker">Mut.infra · DeepSeek API</p><h2>{lang === 'en' ? 'New incident' : 'Nueva incidencia'}</h2><p className="fine">{lang === 'en' ? 'Mut.infra classifies it with DeepSeek and routes it to the department. It does not invent the department.' : 'Mut.infra la clasifica con DeepSeek y la enruta al departamento. No se inventa el departamento.'}</p>
        <label>{lang === 'en' ? 'Title' : 'Título'}<input value={title} onChange={event => setTitle(event.target.value)} placeholder="Ej.: no puedo acceder al ERP" required /></label>
        <label>{lang === 'en' ? 'Description' : 'Descripción'}<textarea value={description} onChange={event => setDescription(event.target.value)} rows={4} /></label>
        {error && <p className="login-error">{error}</p>}
        <div className="modal-actions"><button className="primary" type="submit" disabled={busy}>{busy ? (lang === 'en' ? 'DeepSeek classifying…' : 'DeepSeek clasificando…') : (lang === 'en' ? 'Classify and create' : 'Clasificar y crear')}</button><button type="button" onClick={onClose}>{lang === 'en' ? 'Cancel' : 'Cancelar'}</button></div>
        <small className="fine">Motor: API de DeepSeek · clave y modelo en «Motor».</small>
      </form>
    </div>
  );
}

type EngineInfo = { engine: string; configured: boolean; source: string; model: string; visionModel?: string | null; baseUrl: string; envKey?: boolean; storedKey?: boolean };

function EnginePanel({ onClose }: { onClose: () => void }) {
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState('deepseek-chat');
  const [info, setInfo] = useState<EngineInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  function applyInfo(data: EngineInfo) { setInfo(data); if (data.model) setModel(data.model); }
  useEffect(() => {
    fetch('/api/engine').then(response => response.ok ? response.json() : Promise.reject()).then(applyInfo).catch(() => setError('No se pudo leer la configuración del motor.'));
  }, []);
  async function save() {
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await fetch('/api/engine', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ apiKey, model }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'No se pudo guardar.');
      applyInfo(data);
      setApiKey('');
      setMessage(data.configured ? `Motor guardado · ${data.model}` : 'Guardado, pero falta la API key de DeepSeek.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo guardar.');
    } finally { setBusy(false); }
  }
  async function test() {
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await fetch('/api/engine/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ apiKey: apiKey || undefined, model }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'No se pudo probar la conexión.');
      const detail = data.modelAvailable === false ? ` (el modelo ${data.model} no aparece en /models)` : '';
      setMessage(`Conexión OK con DeepSeek · ${data.models?.length || 0} modelos disponibles${detail}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo probar la conexión.');
    } finally { setBusy(false); }
  }
  const sourceLabel = info?.source === 'env' ? 'variable de entorno DEEPSEEK_API_KEY' : info?.source === 'file' ? 'clave guardada cifrada en este equipo' : 'sin clave';
  return (
    <div className="modal-scrim" onClick={onClose}>
      <form className="modal" onClick={event => event.stopPropagation()} onSubmit={event => { event.preventDefault(); void save(); }}>
        <p className="kicker">Motor · DeepSeek API</p>
        <h2>Conectar DeepSeek</h2>
        <p className="fine">La clasificación, el chat de Tuki/Mut y los compromisos usan la API de DeepSeek. La clave se guarda cifrada con DPAPI en este equipo y nunca se devuelve al navegador.</p>
        <p className="fine">Estado: {info ? (info.configured ? `configurado · ${sourceLabel}` : 'sin configurar') : 'cargando…'} · Modelo: {info?.model || '—'} · URL: {info?.baseUrl || '—'}</p>
        <label>API key<input type="password" value={apiKey} onChange={event => setApiKey(event.target.value)} placeholder={info?.configured ? 'Déjala vacía para conservar la actual' : 'sk-…'} autoComplete="off" /></label>
        <label>Modelo<input value={model} onChange={event => setModel(event.target.value)} placeholder="deepseek-chat" /></label>
        {message && <p className="fine">{message}</p>}
        {error && <p className="login-error">{error}</p>}
        <div className="modal-actions">
          <button className="primary" type="submit" disabled={busy}>{busy ? '…' : 'Guardar'}</button>
          <button type="button" onClick={() => void test()} disabled={busy}>Probar conexión</button>
          <button type="button" onClick={onClose}>Cerrar</button>
        </div>
      </form>
    </div>
  );
}
