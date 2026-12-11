export const DEMO_ASSIGNMENTS = [
  {
    id: 'demo-support-1',
    title: 'No puedo entrar al ERP tras el cambio de puesto',
    description: 'Marta cambió de puesto y el ERP mantiene el rol anterior. Necesitamos revisar el acceso.',
    dept: 'it', system: 'ERP', procedure: 'Acceso', confidence: 92,
    reason: 'Solicitud de soporte: acceso al ERP.',
    steps: ['Comprobar el rol anterior', 'Retirar el permiso heredado', 'Asignar el rol nuevo', 'Confirmar acceso'],
    customer: 'Marta Ruiz', customerEmail: 'marta@aurora.demo',
    source: 'gmail', sourceThreadId: 'demo-thread-1', emailId: 'demo-mail-1',
    evidence: ['El rol anterior sigue activo', 'El cambio de puesto está registrado'],
    status: 'assigned', slaHours: 8, dueAt: '2026-12-11T17:15:00.000Z',
    createdAt: '2026-12-11T09:15:00.000Z', updatedAt: '2026-12-11T09:15:00.000Z',
    audit: [{ at: '2026-12-11T09:15:00.000Z', actor: 'Mut.infra', action: 'assigned', note: 'Solicitud de soporte recibida' }]
  },
  {
    id: 'demo-support-2',
    title: 'Devolución pendiente del pedido 4821',
    description: 'El cliente solicita devolución de dos unidades. Falta confirmar stock.',
    dept: 'atc', system: 'Pedidos', procedure: 'Devolución', confidence: 88,
    reason: 'Devolución pendiente de revisión.',
    steps: ['Comprobar stock', 'Confirmar transportista', 'Responder al cliente'],
    customer: 'Lucía Torres', customerEmail: 'lucia@aurora.demo',
    source: 'gmail', sourceThreadId: 'demo-thread-2', emailId: 'demo-mail-2',
    evidence: ['Pedido 4821', 'Dos unidades'], status: 'assigned', slaHours: 4,
    dueAt: '2026-12-11T13:20:00.000Z', createdAt: '2026-12-11T08:20:00.000Z',
    updatedAt: '2026-12-11T08:20:00.000Z',
    audit: [{ at: '2026-12-11T08:20:00.000Z', actor: 'Mut.infra', action: 'assigned', note: 'Solicitud de soporte recibida' }]
  }
];
