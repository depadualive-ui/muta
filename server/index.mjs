import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const CURRENT_DIR = typeof __filename !== 'undefined' ? path.dirname(__filename) : path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.MUTA_ROOT || path.resolve(CURRENT_DIR, '..');
const DIST = path.join(ROOT, 'dist');
const PORT = Number(process.env.PORT || 4700);
const OLLAMA = process.env.OLLAMA_URL || 'http://127.0.0.1:11434';
const MODEL = process.env.LOCAL_MODEL || 'qwen3.5:9b-unsloth-q4_k_m';
const DATA_DIR = process.env.MUTA_DATA || path.join(os.homedir(), '.muta-v2');
const SCHEDULES_FILE = path.join(DATA_DIR, 'schedules.json');
const BRIEFINGS_FILE = path.join(DATA_DIR, 'briefings.json');

function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

function readSchedules() {
  try { return JSON.parse(fs.readFileSync(SCHEDULES_FILE, 'utf8')); } catch { return {}; }
}

function writeSchedules(data) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(SCHEDULES_FILE, JSON.stringify(data, null, 2));
}

function statusFor(schedule) {
  if (!schedule) return { inside: false, configured: false };
  const [sh, sm] = schedule.start.split(':').map(Number);
  const [eh, em] = schedule.end.split(':').map(Number);
  const now = new Date();
  const minutes = now.getHours() * 60 + now.getMinutes();
  const inside = minutes >= sh * 60 + sm && minutes < eh * 60 + em;
  return { inside, configured: true, start: schedule.start, end: schedule.end, checkedAt: now.toISOString() };
}

function readBriefings() {
  try { return JSON.parse(fs.readFileSync(BRIEFINGS_FILE, 'utf8')); } catch { return {}; }
}

function makeBriefing(items) {
  if (!Array.isArray(items) || !items.length) return ['No ha habido nada urgente. Mut ha revisado los procedimientos de tu departamento.'];
  const lines = [`Mut ha preparado ${items.length} ${items.length === 1 ? 'asignación' : 'asignaciones'}; ${items.length === 1 ? 'una espera' : 'varias esperan'} tu OK.`];
  const titles = items.slice(0, 3).map(item => item.title).filter(Boolean);
  if (titles.length) lines.push(`Puedes revisarlas al volver: ${titles.join(' · ')}`);
  return lines;
}

async function body(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {};
}

const SYSTEM = `Eres Mut.infra, el agente de infraestructura de Muta.
Clasificas una incidencia en uno de estos departamentos: rrhh, it, atc, log.
El departamento es quien ejecuta la acción principal, no quien origina el cambio.
Si la incidencia trata de acceso, credenciales, rol, ERP, VPN, equipo o software, el departamento es IT, aunque mencione un cambio de puesto o una persona de RRHH.
Si no puedes clasificarla, department=null.
Devuelve SOLO este JSON, sin markdown:
{"department":"rrhh|it|atc|log|null","procedure":"nombre_corto","confidence":0.0,"reason":"por qué","steps":["paso 1","paso 2"]}
No inventes datos, empleados ni importes. No ejecutes nada.`;

async function classify(title, description) {
  const response = await fetch(`${OLLAMA}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODEL,
      stream: false,
      think: false,
      format: 'json',
      messages: [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: `Título: ${title}\nDescripción: ${description || '(sin descripción)'}` },
      ],
      options: { temperature: 0, num_ctx: 4096, num_predict: 220 },
    }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || `Ollama ${response.status}`);
  const text = data.message?.content?.trim();
  if (!text) throw new Error('Qwen no devolvió texto.');
  let parsed;
  try { parsed = JSON.parse(text); } catch { throw new Error('Qwen no devolvió JSON válido.'); }
  const allowed = ['rrhh', 'it', 'atc', 'log'];
  let department = allowed.includes(parsed.department) ? parsed.department : null;
  const inputText = `${title} ${description || ''}`.toLowerCase();
  if (/erp|vpn|acceso|login|credencial|equipo|software|licencia|ticketing/.test(inputText) && department !== 'it') {
    department = 'it';
    parsed.reason = `Regla de sistema: es una incidencia de acceso/equipo. ${parsed.reason || ''}`.trim();
    parsed.confidence = Math.max(Number(parsed.confidence) || 0, 0.88);
  }
  return {
    department,
    procedure: typeof parsed.procedure === 'string' ? parsed.procedure : 'sin_clasificar',
    confidence: Math.max(0, Math.min(1, Number(parsed.confidence) || 0)),
    reason: typeof parsed.reason === 'string' ? parsed.reason : '',
    steps: Array.isArray(parsed.steps) ? parsed.steps.filter(step => typeof step === 'string').slice(0, 6) : [],
    model: MODEL,
  };
}

function serve(req, res, url) {
  let file = path.join(DIST, decodeURIComponent(url.pathname));
  if (url.pathname === '/' || !path.extname(file)) file = path.join(DIST, 'index.html');
  if (!file.startsWith(DIST) || !fs.existsSync(file)) { res.writeHead(404); res.end('Not found'); return; }
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  try {
    if (url.pathname === '/api/health') return json(res, 200, { ok: true, model: MODEL });
    if (url.pathname === '/api/desk' && req.method === 'POST') {
      const input = await body(req);
      const validTime = value => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
      if (!input.user || !validTime(input.start) || !validTime(input.end)) return json(res, 400, { error: 'Horario inválido.' });
      const schedules = readSchedules();
      schedules[input.user] = { start: input.start, end: input.end, updatedAt: new Date().toISOString() };
      writeSchedules(schedules);
      return json(res, 200, statusFor(schedules[input.user]));
    }
    if (url.pathname === '/api/schedule/status') {
      const user = url.searchParams.get('user');
      if (!user) return json(res, 400, { error: 'Falta user.' });
      return json(res, 200, statusFor(readSchedules()[user]));
    }
    if (url.pathname === '/api/briefing' && req.method === 'POST') {
      const input = await body(req);
      if (!input.user) return json(res, 400, { error: 'Falta user.' });
      const briefings = readBriefings();
      const lines = makeBriefing(input.items || []);
      briefings[input.user] = { lines, createdAt: new Date().toISOString(), read: false };
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(BRIEFINGS_FILE, JSON.stringify(briefings, null, 2));
      return json(res, 200, briefings[input.user]);
    }
    if (url.pathname === '/api/briefing' && req.method === 'GET') {
      const user = url.searchParams.get('user');
      if (!user) return json(res, 400, { error: 'Falta user.' });
      return json(res, 200, readBriefings()[user] || { lines: [], read: true });
    }
    if (url.pathname === '/api/briefing/read' && req.method === 'POST') {
      const input = await body(req);
      const briefings = readBriefings();
      if (input.user && briefings[input.user]) {
        briefings[input.user].read = true;
        fs.writeFileSync(BRIEFINGS_FILE, JSON.stringify(briefings, null, 2));
      }
      return json(res, 200, { ok: true });
    }
    if (url.pathname === '/api/classify' && req.method === 'POST') {
      const input = await body(req);
      if (!input.title) return json(res, 400, { error: 'Falta el título.' });
      try {
        return json(res, 200, await classify(input.title, input.description));
      } catch (error) {
        return json(res, 503, { error: `Qwen 9B no disponible: ${error.message}` });
      }
    }
    serve(req, res, url);
  } catch (error) {
    json(res, 500, { error: error.message });
  }
});

server.listen(PORT, '127.0.0.1', () => console.log(`Muta v2 en http://127.0.0.1:${PORT} · ${MODEL}`));
