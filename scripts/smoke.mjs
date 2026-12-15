import assert from 'node:assert/strict';
import http from 'node:http';
import { URL } from 'node:url';

const BASE = process.env.MUTA_URL || 'http://127.0.0.1:4700';
const results = [];

function rawRequest(rawPath, method = 'GET') {
  const base = new URL(BASE);
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: base.hostname,
      port: base.port || 80,
      path: rawPath,
      method,
      headers: { Host: base.host, Connection: 'close' },
    }, res => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, body: data }));
    });
    req.on('error', reject);
    req.end();
  });
}

async function waitForHealth(limitMs = 30000) {
  const end = Date.now() + limitMs;
  while (Date.now() < end) {
    try {
      const response = await fetch(`${BASE}/api/health`);
      if (response.ok) return;
    } catch { /* sidecar arrancando */ }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw new Error(`El sidecar no respondió en ${limitMs} ms`);
}

async function call(path, options = {}) {
  const started = Date.now();
  const response = await fetch(`${BASE}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  const text = await response.text();
  let body;
  try { body = JSON.parse(text); } catch { body = text; }
  return { status: response.status, body, ms: Date.now() - started };
}

async function check(name, fn) {
  try {
    const detail = await fn();
    results.push({ name, ok: true, detail });
    console.log(`PASS  ${name}  ${detail}`);
  } catch (error) {
    results.push({ name, ok: false, detail: error.message });
    console.log(`FAIL  ${name}  ${error.message}`);
  }
}

await check('sidecar disponible', async () => { await waitForHealth(); return 'arrancado'; });

await check('health', async () => {
  const r = await call('/api/health');
  assert.equal(r.status, 200);
  assert.equal(r.body.ok, true);
  assert.ok(r.body.model, 'modelo ausente');
  return `${r.body.engine || '?'} · ${r.body.model} · ${r.ms} ms`;
});

await check('engine: estado público', async () => {
  const r = await call('/api/engine');
  assert.equal(r.status, 200);
  assert.equal(r.body.engine, 'deepseek');
  assert.equal(typeof r.body.configured, 'boolean');
  assert.ok(!('apiKey' in r.body), 'la API key no debe exponerse');
  return `${r.body.model} · configurado=${r.body.configured} (${r.body.source})`;
});

await check('schedule: guardar y consultar', async () => {
  const user = `smoke-${Date.now()}`;
  const save = await call('/api/desk', { method: 'POST', body: JSON.stringify({ user, start: '09:00', end: '18:00' }) });
  assert.equal(save.status, 200);
  assert.equal(save.body.configured, true);
  const status = await call(`/api/schedule/status?user=${encodeURIComponent(user)}`);
  assert.equal(status.status, 200);
  assert.equal(status.body.configured, true);
  assert.equal(typeof status.body.inside, 'boolean');
  return `inside=${status.body.inside} · ${save.ms + status.ms} ms`;
});

await check('schedule: entrada inválida devuelve 400', async () => {
  const r = await call('/api/desk', { method: 'POST', body: JSON.stringify({ user: 'x', start: '99:99', end: '18:00' }) });
  assert.equal(r.status, 400);
  assert.ok(r.body.error);
  return `400 controlado · ${r.ms} ms`;
});

await check('url malformada: 400 y servidor vivo', async () => {
  const bad = await rawRequest('//');
  assert.equal(bad.status, 400);
  const health = await call('/api/health');
  assert.equal(health.status, 200);
  return '400 · vivo';
});

await check('api: petición cross-site rechazada', async () => {
  const r = await call('/api/desk', {
    method: 'POST',
    headers: { 'Sec-Fetch-Site': 'cross-site' },
    body: JSON.stringify({ user: 'x', start: '09:00', end: '18:00' }),
  });
  assert.equal(r.status, 403);
  return '403';
});

await check('briefing: crear, leer y marcar leído', async () => {
  const user = `smoke-${Date.now()}`;
  const create = await call('/api/briefing', { method: 'POST', body: JSON.stringify({ user, items: [{ title: 'Asignación de prueba' }] }) });
  assert.equal(create.status, 200);
  assert.ok(Array.isArray(create.body.lines) && create.body.lines.length > 0);
  const get = await call(`/api/briefing?user=${encodeURIComponent(user)}`);
  assert.equal(get.status, 200);
  assert.equal(get.body.read, false);
  const read = await call('/api/briefing/read', { method: 'POST', body: JSON.stringify({ user }) });
  assert.equal(read.status, 200);
  const after = await call(`/api/briefing?user=${encodeURIComponent(user)}`);
  assert.equal(after.body.read, true);
  return `${create.body.lines.length} líneas · leído=${after.body.read}`;
});

const cases = [
  { title: 'No puedo entrar al ERP tras el cambio de puesto', expected: 'it' },
  { title: 'Faltan horas en la nómina de septiembre', expected: 'rrhh' },
  { title: 'La VPN no conecta desde casa', expected: 'it' },
  { title: 'Pedido retrasado en el almacén', expected: 'log' },
];

if (process.env.SMOKE_SKIP_MODEL === '1') {
  console.log('SKIP  classify (SMOKE_SKIP_MODEL=1)');
} else {
for (const [index, item] of cases.entries()) {
  await check(`classify ${index + 1}: ${item.title.slice(0, 42)}`, async () => {
    const r = await call('/api/classify', { method: 'POST', body: JSON.stringify({ title: item.title, description: '' }) });
    assert.equal(r.status, 200);
    assert.ok(['rrhh', 'it', 'atc', 'log'].includes(r.body.department), `departamento inválido: ${r.body.department}`);
    assert.equal(r.body.department, item.expected, `esperado ${item.expected}`);
    assert.ok(r.body.confidence >= 0 && r.body.confidence <= 1);
    assert.ok(Array.isArray(r.body.steps) && r.body.steps.length > 0, 'sin pasos');
    return `${r.body.department} ${Math.round(r.body.confidence * 100)}% · ${r.ms} ms`;
  });
}
}

const failures = results.filter(r => !r.ok);
console.log(`\n${results.length - failures.length}/${results.length} PASS`);
process.exit(failures.length ? 1 : 0);
