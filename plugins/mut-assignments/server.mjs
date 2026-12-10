import readline from 'node:readline';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const DATA = path.join(process.env.MUTA_HOME || path.join(os.homedir(), '.muta'), 'assignments.json');
const send = message => process.stdout.write(`${JSON.stringify(message)}\n`);

function read() {
  try { const data = JSON.parse(fs.readFileSync(DATA, 'utf8')); return Array.isArray(data) ? data : []; } catch { return []; }
}

function write(items) {
  fs.mkdirSync(path.dirname(DATA), { recursive: true });
  fs.writeFileSync(DATA, JSON.stringify(items, null, 2));
}

function audit(assignment, actor, action, note = '') {
  assignment.audit ||= [];
  assignment.audit.push({ at: new Date().toISOString(), actor, action, status: assignment.status, note });
  assignment.updatedAt = new Date().toISOString();
}

function run(tool, args = {}) {
  const items = read();
  if (tool === 'list_assignments') {
    return items.filter(item => !args.dept || item.dept === args.dept).slice(0, 50);
  }
  const assignment = items.find(item => item.id === args.id);
  if (!assignment) throw new Error('Asignación no encontrada.');
  if (tool === 'get_assignment') return assignment;
  if (tool === 'add_note') {
    if (!args.note) throw new Error('Falta la nota.');
    audit(assignment, args.actor || 'Mut', 'note', String(args.note).slice(0, 1000));
    write(items);
    return assignment;
  }
  if (tool === 'escalate') {
    assignment.status = 'waiting';
    audit(assignment, args.actor || 'Mut', 'escalated', 'Escalada a revisión humana');
    write(items);
    return assignment;
  }
  throw new Error('Herramienta desconocida.');
}

const tools = [
  { name: 'list_assignments', description: 'Lista asignaciones; opcionalmente por departamento.', inputSchema: { type: 'object', properties: { dept: { type: 'string' } } } },
  { name: 'get_assignment', description: 'Obtiene una asignación por id.', inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } },
  { name: 'add_note', description: 'Añade una nota auditada a una asignación.', inputSchema: { type: 'object', properties: { id: { type: 'string' }, note: { type: 'string' }, actor: { type: 'string' } }, required: ['id', 'note'] } },
  { name: 'escalate', description: 'Marca una asignación como esperando revisión humana.', inputSchema: { type: 'object', properties: { id: { type: 'string' }, actor: { type: 'string' } }, required: ['id'] } },
];

const rl = readline.createInterface({ input: process.stdin });
rl.on('line', line => {
  let message;
  try { message = JSON.parse(line); } catch { return; }
  if (message.method === 'initialize') {
    send({ jsonrpc: '2.0', id: message.id, result: { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'mut-assignments', version: '1.0.0' } } });
  } else if (message.method === 'tools/list') {
    send({ jsonrpc: '2.0', id: message.id, result: { tools } });
  } else if (message.method === 'tools/call') {
    try {
      const result = run(message.params?.name, message.params?.arguments || {});
      send({ jsonrpc: '2.0', id: message.id, result: { content: [{ type: 'text', text: JSON.stringify(result) }] } });
    } catch (error) {
      send({ jsonrpc: '2.0', id: message.id, result: { content: [{ type: 'text', text: error.message }], isError: true } });
    }
  }
});
