export const DEMO_USER = { id: 'demo', name: 'Antonio de Padua', email: 'demo@muta.local', personal: true };

export const DEMO_MAIL = [
  {
    id: 'demo-mail-1', threadId: 'demo-thread-1', subject: 'No puedo entrar al ERP tras el cambio de puesto',
    from: 'Marta Ruiz <marta@aurora.demo>', to: 'soporte@aurora.demo', date: '2026-12-11T09:15:00.000Z',
    snippet: 'Marta cambiÃ³ de puesto y el ERP mantiene el rol anterior. Necesitamos revisar el acceso.',
    bucket: 'action', reason: 'Solicitud de soporte: acceso al ERP.'
  },
  {
    id: 'demo-mail-2', threadId: 'demo-thread-2', subject: 'Pedido de devoluciÃ³n Â· cliente 4821',
    from: 'LucÃ­a Torres <lucia@aurora.demo>', to: 'soporte@aurora.demo', date: '2026-12-11T08:20:00.000Z',
    snippet: 'El cliente solicita devoluciÃ³n de dos unidades del pedido 4821. Falta confirmaciÃ³n de stock.',
    bucket: 'action', reason: 'DevoluciÃ³n pendiente de revisiÃ³n.'
  },
  {
    id: 'demo-mail-3', threadId: 'demo-thread-3', subject: 'Cierre de nÃ³mina de diciembre',
    from: 'Equipo de nÃ³mina <nomina@aurora.demo>', to: 'soporte@aurora.demo', date: '2026-12-10T17:40:00.000Z',
    snippet: 'El cierre de diciembre estÃ¡ preparado. Revisar las horas extra antes de aprobar.',
    bucket: 'info', reason: 'InformaciÃ³n de nÃ³mina.'
  }
];

export const DEMO_EVENTS = [
  { id: 'demo-event-1', summary: 'RevisiÃ³n de soporte', start: new Date().toISOString().slice(0, 10) + 'T10:00:00+01:00', end: new Date().toISOString().slice(0, 10) + 'T10:30:00+01:00', location: 'Videollamada', attendees: [] },
  { id: 'demo-event-2', summary: 'Cierre de nÃ³mina', start: new Date(Date.now() + 86400000).toISOString().slice(0, 10) + 'T09:00:00+01:00', end: new Date(Date.now() + 86400000).toISOString().slice(0, 10) + 'T10:00:00+01:00', location: '', attendees: [] }
];

export function demoMail(query = '', max = 10) {
  let items = DEMO_MAIL;
  if (query.includes('label:soporte')) items = DEMO_MAIL.filter(item => item.bucket === 'action');
  if (query.includes('from:linkedin.com')) items = [];
  return items.slice(0, max);
}

export function demoSession() {
  return { demo: true, tokens: {}, user: DEMO_USER };
}

