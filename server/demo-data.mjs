export const DEMO_USER = { id: 'demo', name: 'Antonio de Padua', email: 'demo@muta.local', personal: true };

export const DEMO_MAIL = [
  {
    id: 'demo-mail-1', threadId: 'demo-thread-1', subject: 'No puedo entrar al ERP tras el cambio de puesto',
    from: 'Marta Ruiz <marta@aurora.demo>', to: 'soporte@aurora.demo', date: '2026-12-11T09:15:00.000Z',
    snippet: 'Marta cambió de puesto y el ERP mantiene el rol anterior. Necesitamos revisar el acceso.',
    bucket: 'action', reason: 'Solicitud de soporte: acceso al ERP.'
  },
  {
    id: 'demo-mail-2', threadId: 'demo-thread-2', subject: 'Pedido de devolución · cliente 4821',
    from: 'Lucía Torres <lucia@aurora.demo>', to: 'soporte@aurora.demo', date: '2026-12-11T08:20:00.000Z',
    snippet: 'El cliente solicita devolución de dos unidades del pedido 4821. Falta confirmación de stock.',
    bucket: 'action', reason: 'Devolución pendiente de revisión.'
  },
  {
    id: 'demo-mail-3', threadId: 'demo-thread-3', subject: 'Cierre de nómina de diciembre',
    from: 'Equipo de nómina <nomina@aurora.demo>', to: 'soporte@aurora.demo', date: '2026-12-10T17:40:00.000Z',
    snippet: 'El cierre de diciembre está preparado. Revisar las horas extra antes de aprobar.',
    bucket: 'info', reason: 'Información de nómina.'
  }
];

export const DEMO_EVENTS = [
  { id: 'demo-event-1', summary: 'Revisión de soporte', start: new Date().toISOString().slice(0, 10) + 'T10:00:00+01:00', end: new Date().toISOString().slice(0, 10) + 'T10:30:00+01:00', location: 'Videollamada', attendees: [] },
  { id: 'demo-event-2', summary: 'Cierre de nómina', start: new Date(Date.now() + 86400000).toISOString().slice(0, 10) + 'T09:00:00+01:00', end: new Date(Date.now() + 86400000).toISOString().slice(0, 10) + 'T10:00:00+01:00', location: '', attendees: [] }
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
