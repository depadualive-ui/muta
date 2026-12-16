const DEMO_USER = { id: 'google:demo', name: 'Antonio de Padua', email: 'demo@muta.local', personal: true };

const MAIL = [
  { id: 'demo-mail-1', threadId: 'demo-thread-1', subject: 'No puedo entrar al ERP tras el cambio de puesto', from: 'Marta Ruiz <marta@aurora.demo>', to: 'soporte@aurora.demo', date: '2026-12-11T09:15:00.000Z', snippet: 'Marta cambió de puesto y el ERP mantiene el rol anterior. Necesitamos revisar el acceso.', bucket: 'action', reason: 'Solicitud de soporte: acceso al ERP.' },
  { id: 'demo-mail-2', threadId: 'demo-thread-2', subject: 'Pedido de devolución · cliente 4821', from: 'Lucía Torres <lucia@aurora.demo>', to: 'soporte@aurora.demo', date: '2026-12-11T08:20:00.000Z', snippet: 'El cliente solicita devolución de dos unidades del pedido 4821. Falta confirmación de stock.', bucket: 'action', reason: 'Devolución pendiente de revisión.' },
  { id: 'demo-mail-3', threadId: 'demo-thread-3', subject: 'Cierre de nómina de diciembre', from: 'Equipo de nómina <nomina@aurora.demo>', to: 'soporte@aurora.demo', date: '2026-12-10T17:40:00.000Z', snippet: 'El cierre de diciembre está preparado. Revisar las horas extra antes de aprobar.', bucket: 'info', reason: 'Información de nómina.' }
];

const ASSIGNMENTS = [
  { id: 'demo-support-1', title: 'No puedo entrar al ERP tras el cambio de puesto', description: 'Marta cambió de puesto y el ERP mantiene el rol anterior. Necesitamos revisar el acceso.', dept: 'it', system: 'ERP', procedure: 'Acceso', confidence: 92, reason: 'Solicitud de soporte: acceso al ERP.', steps: ['Comprobar el rol anterior', 'Retirar el permiso heredado', 'Asignar el rol nuevo', 'Confirmar acceso'], customer: 'Marta Ruiz', customerEmail: 'marta@aurora.demo', source: 'gmail', sourceThreadId: 'demo-thread-1', emailId: 'demo-mail-1', evidence: ['El rol anterior sigue activo', 'El cambio de puesto está registrado'], status: 'assigned', slaHours: 8, dueAt: '2026-12-11T17:15:00.000Z', createdAt: '2026-12-11T09:15:00.000Z', updatedAt: '2026-12-11T09:15:00.000Z', audit: [{ at: '2026-12-11T09:15:00.000Z', actor: 'Mut.infra', action: 'assigned', note: 'Solicitud de soporte recibida' }] },
  { id: 'demo-support-2', title: 'Devolución pendiente del pedido 4821', description: 'El cliente solicita devolución de dos unidades. Falta confirmar stock.', dept: 'atc', system: 'Pedidos', procedure: 'Devolución', confidence: 88, reason: 'Devolución pendiente de revisión.', steps: ['Comprobar stock', 'Confirmar transportista', 'Responder al cliente'], customer: 'Lucía Torres', customerEmail: 'lucia@aurora.demo', source: 'gmail', sourceThreadId: 'demo-thread-2', emailId: 'demo-mail-2', evidence: ['Pedido 4821', 'Dos unidades'], status: 'assigned', slaHours: 4, dueAt: '2026-12-11T13:20:00.000Z', createdAt: '2026-12-11T08:20:00.000Z', updatedAt: '2026-12-11T08:20:00.000Z', audit: [{ at: '2026-12-11T08:20:00.000Z', actor: 'Mut.infra', action: 'assigned', note: 'Solicitud de soporte recibida' }] }
];

function json(data, headers = {}) {
  return new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers } });
}

function isDemo(request) {
  return (request.headers.get('cookie') || '').includes('muta_explore=1');
}

export async function onRequest(context) {
  const { request } = context;
  const url = new URL(request.url);
  const path = url.pathname;
  

  if (path === '/api/demo/start') {
    return json({ user: DEMO_USER, demo: true }, { 'Set-Cookie': 'muta_explore=1; Path=/; SameSite=Lax; Max-Age=86400' });
  }
  if (path === '/api/auth/google/logout') {
    return json({ ok: true }, { 'Set-Cookie': 'muta_explore=; Path=/; SameSite=Lax; Max-Age=0' });
  }
  if (path === '/api/auth/google/me'||path === '/api/auth/google/restore') return json(isDemo(request)?{user:DEMO_USER,demo:true}:{demo:true});
  if (path === '/api/health') return json({ ok: true, model: 'Muta demo · API simulada' });

  if (path === '/api/mut/assignments' && request.method === 'GET') {
    const dept = url.searchParams.get('dept');
    return json({ assignments: ASSIGNMENTS.filter(item => !dept || item.dept === dept), demo: true });
  }
  if (path === '/api/mut/assignments' && request.method === 'POST') {
    const input = await request.json().catch(() => ({}));
    return json({ assignment: { ...ASSIGNMENTS[0], ...input, id: 'demo-new-' + Date.now(), status: 'assigned', demo: true }, demo: true });
  }
  const statusMatch = path.match(/^\/api\/mut\/assignments\/([^/]+)\/status$/);
  if (statusMatch) {
    const item = ASSIGNMENTS.find(a => a.id === statusMatch[1]) || ASSIGNMENTS[0];
    const input=await request.json().catch(()=>({})); return json({ assignment: { ...item, status: input.status==='rejected'?'rejected':'approved', demo: true }, demo: true });
  }
  const draftMatch = path.match(/^\/api\/mut\/assignments\/([^/]+)\/draft$/);
  if (draftMatch) return json({ demo: true, draft: 'Hola Marta,\n\nHemos revisado el acceso al ERP. Retiramos el rol anterior y asignamos el nuevo antes de confirmar.\n\nGracias.' });

  if (path === '/api/support/status') return json({ query: 'label:soporte', linked: true, demo: true, assignments: 2 });
  if (path === '/api/support/scan') return json({ demo: true, found: 2, created: 0, skipped: 0 });

  if (path === '/api/tuki/connections') return json({ google: 'demo@muta.local', gmail: true, calendar: true, demo: true });
  if (path === '/api/tuki/briefing') return json({ lines: ['Revisión de soporte a las 10:00.', 'Marta necesita ayuda con el ERP. Lucía espera la confirmación de una devolución.'] });
  if (path === '/api/tuki/commitments') return json({ commitments: [{id:'demo-check',what:'Confirmar la devolución del pedido 4821',direction:'outbound',person:'Lucía Torres',due:'Hoy',status:'pending',quote:'Te confirmo la disponibilidad esta tarde.'}] });
  if (path === '/api/tuki/weekly') return json({lines:['Revisa el cierre de nómina y los accesos pendientes con el equipo de IT.']});
  if (path === '/api/tuki/meeting-prep') return json({lines:['Revisión de soporte con IT. Lleva el registro del cambio de puesto y confirma los permisos que necesita Marta.']});
  if (path === '/api/tuki/close-day') return json({lines:['Confirma la devolución del pedido 4821 antes de cerrar el día.']});
  if (path === '/api/tuki/reminders') return json({ reminders: [] });
  if (path === '/api/tuki/calendar') {
    const stamp=(day,hour,minute=0) => {
      const dt=new Date();
      dt.setUTCDate(dt.getUTCDate()+day); dt.setUTCHours(hour,minute,0,0);
      if (new Intl.DateTimeFormat('es-ES',{timeZone:'Europe/Madrid',hour:'2-digit',hourCycle:'h23'}).format(dt)===String(hour+2).padStart(2,'0')) dt.setUTCHours(hour-2);
      else dt.setUTCHours(hour-1);
      return dt.toISOString();
    };
    return json({ events: [
    { id: 'demo-event-1', summary: 'Revisión de soporte', start: stamp(0,10), end: stamp(0,10,30), location: 'Videollamada', attendees: [] },
    { id: 'demo-event-2', summary: 'Cierre de nómina', start: stamp(1,9), end: stamp(1,10), location: '', attendees: [] }
  ], demo: true }); }

  if (path === '/api/gmail/messages') return json({ messages: MAIL, demo: true });
  if (path === '/api/gmail/message') {
    const id = url.searchParams.get('id');
    return json({ message: { ...(MAIL.find(m => m.id === id) || MAIL[0]), body: 'Correo de demostración. No contiene datos reales.' }, demo: true });
  }

  if (path === '/api/tuki/chat') {
    const input = await request.json().catch(() => ({}));
    const last = [...(input.messages || [])].reverse().find(m => m.role === 'user')?.content || '';
    const text = String(last).toLowerCase();
    let reply;
    if(text.includes('devuelve solo el texto del borrador'))return json({reply:'Hola, Marta. Estamos revisando los permisos de tu nuevo puesto. Te avisaré en cuanto hayamos comprobado el acceso al ERP. Gracias por tu paciencia.'});
    let toolCalls;
    if (/correo|email|gmail|bandeja|mail/.test(text) && input.agent!=='mut') {
      reply = 'En la bandeja de demostración tienes tres correos. El más reciente es de Marta Ruiz: “No puedo entrar al ERP tras el cambio de puesto”, a las 09:15. El ERP mantiene el rol anterior; hay que revisar el acceso.';
      toolCalls = [{ name: 'gmail_list_recent', ok: true, count: 3 }];
    } else if (/agenda|calendario|reunión|reunion|calendar/.test(text)) {
      reply = 'En la agenda de demostración tienes una revisión de soporte hoy a las 10:00 y el cierre de nómina mañana a las 09:00.';
      toolCalls = [{ name: 'calendar_list_events', ok: true, count: 2 }];
    } else if (/incidencia|asignación|asignacion|mut|caso|erp|case/.test(text)) {
      reply = 'En el caso de Marta, comprueba el cambio de puesto y el rol anterior del ERP. Revisa las evidencias del expediente antes de decidir.';
      toolCalls = [{ name: 'mut_assignments', ok: true, count: 3 }];
    } else {
      reply = 'Hola Antonio. Estás en la demo ficticia de Muta. Puedo enseñarte la bandeja de soporte, las asignaciones de Mut o la agenda de Tuki.';
      toolCalls = [];
    }
    return json({ reply, toolCalls, email:toolCalls?.[0]?.name==='gmail_list_recent'?{ ...MAIL[0], body:MAIL[0].snippet }:undefined, usage: { model: 'demo', tokens_per_second: 0, eval_ms: 0 }, demo: true });
  }

  if (path === '/api/classify') return json({ department: 'it', dept: 'it', model:'demo', system: 'ERP', procedure: 'Acceso', confidence: .92, reason: 'Incidencia de acceso al ERP.', steps: ['Comprobar el rol anterior', 'Retirar el permiso heredado', 'Asignar el rol nuevo', 'Confirmar acceso'], demo: true });
  if(path==='/api/schedule/status')return json({configured:true,inside:true});
  if (path === '/api/desk') return json({ ok: true, demo: true });
  if (path === '/api/memory') return request.method === 'GET' ? json({ messages: [] }) : json({ ok: true, demo: true });
  if (path === '/api/briefing') return json({ lines: ['Puedes consultar el correo de Marta o revisar los casos de IT.'] });
  if (path === '/api/briefing/read') return json({ ok: true });
  if (path === '/api/skills') return json({ skills: [{id:'demo',name:'Resumen diario',description:'Ejemplo de organización del día por prioridades.',source:'Demo'}] });
  if (path === '/api/plugins') return json({ plugins: [] });
  if (path === '/api/reminders') return json({ reminders: [] });
  if (path === '/api/mcp/permissions') return json({ ok: true });
  return json({ ok: true, demo: true });
}


export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) return onRequest({ request });
    return env.ASSETS.fetch(request);
  }
};
