import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DEMO_EVENTS, demoMail, demoSession } from './demo-data.mjs';
import { DEMO_ASSIGNMENTS } from './demo-assignments.mjs';
import os from 'node:os';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const CURRENT_DIR = typeof __filename !== 'undefined' ? path.dirname(__filename) : path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.MUTA_ROOT || path.resolve(CURRENT_DIR, '..');
const DIST = path.join(ROOT, 'dist');
const PORT = Number(process.env.PORT || 4700);
const HOST = process.env.HOST || '127.0.0.1';
const OLLAMA = process.env.OLLAMA_URL || 'http://127.0.0.1:11434';
const TEXT_MODEL = process.env.LOCAL_MODEL || 'qwen3.5:9b-unsloth-q4_k_m';
const FALLBACK_MODEL = process.env.LOCAL_FALLBACK || 'qwen3.5:4b';
const VISION_MODEL = process.env.LOCAL_VISION || 'qwen2.5vl:7b';
const MODEL = TEXT_MODEL;
let lastRun = null;
const DATA_DIR = process.env.MUTA_DATA || path.join(os.homedir(), '.muta-v2');
const SCHEDULES_FILE = path.join(DATA_DIR, 'schedules.json');
const BRIEFINGS_FILE = path.join(DATA_DIR, 'briefings.json');
const MUTA_HOME = process.env.MUTA_HOME || path.join(os.homedir(), '.muta');
const DEEPSEEK_FILE = path.join(MUTA_HOME, 'deepseek.json');
const DEEPSEEK_DEFAULT_BASE = 'https://api.deepseek.com';
const DEEPSEEK_DEFAULT_MODEL = 'deepseek-chat';
let deepseekStoredCache = null;
const HOME_SKILLS = path.join(MUTA_HOME, 'skills');
const PROJECT_SKILLS = path.join(ROOT, '.agents', 'skills');
const HOME_PLUGINS = path.join(MUTA_HOME, 'plugins');
const PROJECT_PLUGINS = path.join(ROOT, 'plugins');
const mcpApprovals = new Map();
const PERMISSIONS_FILE = path.join(MUTA_HOME, 'permissions.json');
const MEMORY_DIR = path.join(MUTA_HOME, 'memory');
const ASSIGNMENTS_FILE = path.join(MUTA_HOME, 'assignments.json');
const SUPPORT_QUERY = process.env.SUPPORT_QUERY || 'label:soporte';
let supportLastScan = null;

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


const GOOGLE_FILE = process.env.GOOGLE_OAUTH_FILE || [path.join(MUTA_HOME, 'google-oauth.json'), path.join(ROOT, 'google-oauth.json')].find(file => fs.existsSync(file)) || path.join(MUTA_HOME, 'google-oauth.json');
const GOOGLE_SCOPES = ['openid', 'email', 'profile', 'https://www.googleapis.com/auth/gmail.readonly', 'https://www.googleapis.com/auth/gmail.compose', 'https://www.googleapis.com/auth/calendar.readonly'];
const states = new Map();
const sessions = new Map();
const SESSIONS_FILE = path.join(MUTA_HOME, 'google-sessions.json');
const SESSION_ENVELOPE = 'muta-dpapi-currentuser-v1';
let sessionsLoaded = false;

function dpapiTransform(operation, inputBase64) {
  const script = `Add-Type -AssemblyName System.Security; $raw=[Convert]::FromBase64String($env:MUTA_DPAPI_INPUT); $out=[System.Security.Cryptography.ProtectedData]::${operation}($raw,$null,[System.Security.Cryptography.DataProtectionScope]::CurrentUser); [Console]::Out.Write([Convert]::ToBase64String($out))`;
  return execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
    env: { ...process.env, MUTA_DPAPI_INPUT: inputBase64 },
    encoding: 'utf8',
    timeout: 15000,
    windowsHide: true,
  }).trim();
}

function protectSecret(text) {
  return dpapiTransform('Protect', Buffer.from(text, 'utf8').toString('base64'));
}

function unprotectSecret(cipherBase64) {
  return Buffer.from(dpapiTransform('Unprotect', cipherBase64), 'base64').toString('utf8');
}

function activeEngine() {
  return String(process.env.MUTA_ENGINE || 'deepseek').trim().toLowerCase() === 'ollama' ? 'ollama' : 'deepseek';
}

function readDeepSeekStored() {
  if (deepseekStoredCache) return deepseekStoredCache;
  let data = {};
  try {
    const raw = fs.readFileSync(DEEPSEEK_FILE, 'utf8');
    data = JSON.parse(raw.replace(/^\uFEFF/, ''));
    if (data && data.format === SESSION_ENVELOPE) {
      if (process.platform !== 'win32') throw new Error('configuración de DeepSeek cifrada fuera de Windows');
      data = JSON.parse(unprotectSecret(data.data));
    }
  } catch { data = {}; }
  deepseekStoredCache = data && typeof data === 'object' ? data : {};
  return deepseekStoredCache;
}

function writeDeepSeekStored(data) {
  fs.mkdirSync(MUTA_HOME, { recursive: true });
  const payload = JSON.stringify(data, null, 2);
  if (process.platform === 'win32') {
    fs.writeFileSync(DEEPSEEK_FILE, JSON.stringify({ format: SESSION_ENVELOPE, data: protectSecret(payload) }, null, 2), { mode: 0o600 });
  } else {
    fs.writeFileSync(DEEPSEEK_FILE, payload, { mode: 0o600 });
  }
  try { fs.chmodSync(DEEPSEEK_FILE, 0o600); } catch { /* Windows usa DPAPI */ }
  deepseekStoredCache = null;
}

function getEngineConfig() {
  const stored = readDeepSeekStored();
  const envKey = String(process.env.DEEPSEEK_API_KEY || '').trim();
  const storedKey = typeof stored.apiKey === 'string' ? stored.apiKey.trim() : '';
  const apiKey = envKey || storedKey;
  const source = envKey ? 'env' : storedKey ? 'file' : 'none';
  const model = String(process.env.DEEPSEEK_MODEL || stored.model || DEEPSEEK_DEFAULT_MODEL).trim() || DEEPSEEK_DEFAULT_MODEL;
  const visionModel = String(process.env.DEEPSEEK_VISION_MODEL || stored.visionModel || '').trim();
  const baseUrl = String(process.env.DEEPSEEK_BASE_URL || stored.baseUrl || DEEPSEEK_DEFAULT_BASE).trim().replace(/\/+$/, '');
  return { apiKey, source, model, visionModel, baseUrl };
}

function enginePublicInfo() {
  const cfg = getEngineConfig();
  return {
    engine: activeEngine(),
    configured: Boolean(cfg.apiKey),
    source: cfg.source,
    model: cfg.model,
    visionModel: cfg.visionModel || null,
    baseUrl: cfg.baseUrl,
    envKey: Boolean(String(process.env.DEEPSEEK_API_KEY || '').trim()),
    storedKey: Boolean(typeof readDeepSeekStored().apiKey === 'string' && readDeepSeekStored().apiKey.trim()),
  };
}

function deepseekMessageContent(messages, images = []) {
  const list = messages.map(message => ({
    role: ['system', 'user', 'assistant'].includes(message.role) ? message.role : 'user',
    content: String(message.content ?? '').slice(0, 12000),
  }));
  if (!images.length) return list;
  for (let index = list.length - 1; index >= 0; index--) {
    if (list[index].role !== 'user') continue;
    list[index].content = [
      ...(list[index].content ? [{ type: 'text', text: list[index].content }] : []),
      ...images.slice(0, 4).map(image => ({ type: 'image_url', image_url: { url: String(image).startsWith('data:') ? image : `data:image/jpeg;base64,${image}` } })),
    ];
    break;
  }
  return list;
}

async function deepseekChat({ messages, images = [], json = false, temperature = 0.3, maxTokens = 500, model = '', timeoutMs = 60000 }) {
  const cfg = getEngineConfig();
  if (!cfg.apiKey) throw new Error('Falta la clave de DeepSeek. Configúrala en Motor o con DEEPSEEK_API_KEY.');
  const chosen = String(model || cfg.model).trim() || cfg.model;
  const payload = {
    model: chosen,
    messages: deepseekMessageContent(messages, images),
    stream: false,
    temperature,
    max_tokens: maxTokens,
  };
  if (json) payload.response_format = { type: 'json_object' };
  const request = async body => {
    let response;
    try {
      response = await fetch(`${cfg.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      throw new Error(`DeepSeek no responde: ${error?.name === 'TimeoutError' ? 'tiempo agotado' : (error?.message || 'error de red')}`);
    }
    let data = {};
    try { data = await response.json(); } catch { data = {}; }
    return { response, data };
  };
  let { response, data } = await request(payload);
  if (json && response.status === 400) {
    const retryBody = { ...payload };
    delete retryBody.response_format;
    const retried = await request(retryBody);
    response = retried.response; data = retried.data;
  }
  if (!response.ok) throw new Error(`DeepSeek ${response.status}: ${data?.error?.message || data?.message || 'error de API'}`);
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) throw new Error('DeepSeek no devolvió texto.');
  const usage = data.usage || {};
  const promptTokens = Number(usage.prompt_tokens || 0);
  const completionTokens = Number(usage.completion_tokens || 0);
  const totalTokens = Number(usage.total_tokens || promptTokens + completionTokens);
  lastRun = {
    engine: 'deepseek',
    model: data.model || chosen,
    tokens: totalTokens,
    prompt_tokens: promptTokens,
    completion_tokens: completionTokens,
    eval_ms: null,
    tokens_per_second: null,
    at: new Date().toISOString(),
  };
  return { content: content.trim(), model: data.model || chosen, usage: lastRun };
}

function googleConfig() {
  const raw = JSON.parse(fs.readFileSync(GOOGLE_FILE, 'utf8'));
  const c = raw.installed || raw.web;
  return { clientId: c.client_id, clientSecret: c.client_secret, redirectUri: process.env.GOOGLE_REDIRECT_URI || c.redirect_uris?.[0] || `http://127.0.0.1:${PORT}/api/auth/google/callback` };
}

function b64url(buffer) {
  return Buffer.from(buffer).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function cookies(req) {
  return Object.fromEntries((req.headers.cookie || '').split(';').map(part => part.trim().split('=')).filter(pair => pair.length === 2));
}

function currentSession(req) {
  const jar = cookies(req);
  if (jar.muta_demo === '1') return demoSession();
  const sid = jar.muta_session;
  if (!sid) return null;
  if (!sessionsLoaded) loadSessions();
  return sessions.get(sid) || null;
}
function loadSessions() {
  if (sessionsLoaded) return;
  sessionsLoaded = true;
  try {
    const raw = fs.readFileSync(SESSIONS_FILE, 'utf8');
    let data = JSON.parse(raw.replace(/^\uFEFF/, ''));
    let legacy = true;
    if (data && data.format === SESSION_ENVELOPE) {
      legacy = false;
      if (process.platform !== 'win32') return;
      data = JSON.parse(unprotectSecret(data.data));
    }
    if (!data || typeof data !== 'object') return;
    for (const [sid, session] of Object.entries(data)) if (session?.tokens && session?.user) sessions.set(sid, session);
    if (legacy && process.platform === 'win32' && sessions.size) saveSessions();
  } catch { /* sin sesiones guardadas o ilegibles */ }
}

function saveSessions() {
  try {
    fs.mkdirSync(MUTA_HOME, { recursive: true });
    const payload = Object.fromEntries(sessions);
    if (process.platform === 'win32') {
      const envelope = JSON.stringify({ format: SESSION_ENVELOPE, data: protectSecret(JSON.stringify(payload)) }, null, 2);
      fs.writeFileSync(SESSIONS_FILE, envelope, { mode: 0o600 });
    } else {
      fs.writeFileSync(SESSIONS_FILE, JSON.stringify(payload, null, 2), { mode: 0o600 });
    }
    try { fs.chmodSync(SESSIONS_FILE, 0o600); } catch { /* Windows usa DPAPI */ }
  } catch (error) { console.error('No se pudieron guardar las sesiones de Google:', error.message); }
}

async function refreshSession(session) {
  if (session.demo) return;
  if (!session?.tokens?.refresh_token) return;
  if (session.tokens.expires_at && Date.now() < session.tokens.expires_at - 60000) return;
  const config = googleConfig();
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret, refresh_token: session.tokens.refresh_token, grant_type: 'refresh_token' }),
  });
  const tokens = await response.json();
  if (!response.ok) throw new Error(`Google token ${response.status}: ${tokens.error_description || tokens.error || 'no se pudo renovar'}`);
  session.tokens = { ...session.tokens, ...tokens, refresh_token: tokens.refresh_token || session.tokens.refresh_token, expires_at: Date.now() + Number(tokens.expires_in || 3600) * 1000 };
  saveSessions();
}

function decodeIdToken(token) {
  const payload = token.split('.')[1];
  return JSON.parse(Buffer.from(payload.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
}

async function gmailMessages(session, query = 'is:unread', max = 6) {
  if (session.demo) return demoMail(query, max);
  await refreshSession(session);
  const listResponse = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${max}&q=${encodeURIComponent(query)}`, {
    headers: { Authorization: `Bearer ${session.tokens.access_token}` },
  });
  if (!listResponse.ok) throw new Error(`Gmail ${listResponse.status}`);
  const list = await listResponse.json();
  const ids = (list.messages || []).map(item => item.id);
  return Promise.all(ids.map(async id => {
    const response = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Date`, {
      headers: { Authorization: `Bearer ${session.tokens.access_token}` },
    });
    if (!response.ok) return { id, subject: 'Sin asunto', from: '', date: '' };
    const item = await response.json();
    const headers = Object.fromEntries((item.payload?.headers || []).map(h => [h.name.toLowerCase(), h.value]));
    const subject = headers.subject || 'Sin asunto';
    const snippet = item.snippet || '';
    return { id, threadId: item.threadId || id, subject, from: headers.from || '', to: headers.to || '', date: headers.date || '', snippet, ...classifyMail(subject, snippet, headers.from || '') };
  }));
}

function classifyMail(subject, snippet, from) {
  const text = `${subject} ${snippet} ${from}`.toLowerCase();
  if (/no-?reply|newsletter|notificaci[oó]n|promoci[oó]n|oferta|linkedin|github|facturaci[oó]n autom[aá]tica/.test(text)) {
    return { bucket: 'noise', reason: 'Remitente automático o boletín.' };
  }
  if (/pendiente|esperando|te confirmo|te env[ií]o|quedo a la espera|en cuanto/.test(text)) {
    return { bucket: 'waiting', reason: 'Hay algo pendiente o en espera.' };
  }
  if (/\?|necesito|puedes|podr[ií]as|confirmar|responder|urgente|plazo|fecha l[ií]mite|aprobaci[oó]n/.test(text)) {
    return { bucket: 'action', reason: 'Pide una respuesta, confirmación o decisión.' };
  }
  return { bucket: 'info', reason: 'Información sin acción inmediata.' };
}

function createReminder(text, now = new Date()) {
  if (!/(recordatorio|recu[eé]rdame|recordar)/i.test(text)) return null;
  const marker = text.search(/recordatorio|recu[eé]rdame|recordar/i);
  const reminderText = marker >= 0 ? text.slice(marker) : text;
  const time = reminderText.match(/(\d{1,2}):(\d{2})/) || text.match(/(\d{1,2}):(\d{2})/);
  if (!time) return null;
  const due = new Date(now);
  if (/mañana/i.test(text)) due.setDate(due.getDate() + 1);
  due.setHours(Number(time[1]), Number(time[2]), 0, 0);
  if (due <= now) due.setDate(due.getDate() + 1);
  return { id: `rem_${Date.now()}`, text: text.slice(0, 240), due: due.toISOString(), createdAt: now.toISOString(), done: false };
}

function calendarContext(events) {
  return events.slice(0, 8).map(event => `- ${event.summary}${event.start ? ` · ${new Date(event.start).toLocaleString('es-ES')}` : ''}`).join('\n');
}

const TUKI_TOOL_NAMES = ['gmail_list_recent', 'gmail_search', 'calendar_list_events'];

function planTukiTools(text) {
  const lower = String(text).toLowerCase();
  const plan = [];
  if (/linkedin/i.test(lower)) {
    plan.push({ name: 'gmail_search', args: { query: 'from:linkedin.com', max: 50 } });
  } else if (/(correo|email|gmail|bandeja|mensaje|mail)/i.test(lower)) {
    const sender = lower.match(/(?:de|from)\s+([a-z0-9._-]{3,})/i);
    if (sender && !['mi', 'los', 'las', 'un', 'una', 'correo', 'gmail', 'linkedin'].includes(sender[1])) plan.push({ name: 'gmail_search', args: { query: `from:${sender[1]}`, max: 30 } });
    else plan.push({ name: 'gmail_list_recent', args: { max: 10 } });
  }
  if (/(calendario|agenda|reuni[oó]n|evento|mañana|hoy)/i.test(lower)) plan.push({ name: 'calendar_list_events', args: { days: 2 } });
  return plan;
}

async function executeTukiTool(name, args, session) {
  if (name === 'gmail_list_recent') {
    const messages = await gmailMessages(session, 'in:inbox', Math.min(12, Math.max(1, Number(args.max) || 10)));
    return { tool: name, count: messages.length, messages: messages.map(item => ({ id: item.id, from: item.from, subject: item.subject, date: item.date, snippet: item.snippet })) };
  }
  if (name === 'gmail_search') {
    const query = String(args.query || '').slice(0, 200);
    if (!query) throw new Error('Falta la consulta de búsqueda.');
    const messages = await gmailMessages(session, query, Math.min(50, Math.max(1, Number(args.max) || 30)));
    return { tool: name, query, count: messages.length, messages: messages.map(item => ({ id: item.id, from: item.from, subject: item.subject, date: item.date, snippet: item.snippet })) };
  }
  if (name === 'calendar_list_events') {
    const days = Math.min(7, Math.max(1, Number(args.days) || 2));
    const events = await calendarEvents(session);
    const limit = Date.now() + days * 86400000;
    return { tool: name, count: events.length, events: events.filter(event => !event.start || new Date(event.start).getTime() <= limit).slice(0, 20) };
  }
  throw new Error(`Herramienta desconocida: ${name}`);
}

async function tukiChat(messages, userName = '', mailContext = '', skill = null, agentName = 'Tuki', calendarContext = '', task = 'text', images = [], toolContext = '') {
  const systemPrompt = `${agentName === 'Tuki' ? 'Eres Tuki, el asistente personal de Muta.' : `Eres ${agentName}, el agente del departamento en Muta.`} El usuario se llama ${userName || 'el usuario'}. Hablas en español claro y breve. No tienes acceso a la infraestructura de la empresa.${calendarContext ? ' Sí tienes la agenda que se te proporciona abajo.' : ' No tienes calendario conectado en este chat.'}${mailContext || toolContext ? '' : ' No tienes Gmail en este chat.'} No inventes datos, importes, fechas ni personas. Si no sabes algo, dilo. No envíes correos ni ejecutes acciones. No uses Markdown, asteriscos, almohadillas ni tablas; responde en texto plano con guiones si necesitas una lista.${skill ? `\n\nSkill activa: ${skill.name}. Sigue estas instrucciones:\n${skill.body.slice(0, 3500)}` : ''}${mailContext ? `\n\nContexto de correo no leído (solo lectura):\n${mailContext}\n\nUsa solo este contexto si el usuario pregunta por su correo. No inventes correos. Cita el asunto cuando resumas.` : ''}${calendarContext ? `\n\nAgenda (solo lectura):\n${calendarContext}\n\nUsa esta agenda cuando pregunte por reuniones. No inventes eventos.` : ''}${toolContext ? `\n\nTienes acceso de solo lectura a la bandeja de correo. Los resultados de abajo son la fuente de verdad. No digas que no tienes acceso: responde con los correos que aparecen.\n\nResultados de herramientas reales:\n${toolContext}\n\nResponde usando estos resultados. No digas que no tienes acceso cuando una herramienta devolvió datos.` : ''}`;
  const history = messages.slice(-10).filter(message => ['user', 'assistant'].includes(message.role)).map(message => ({ role: message.role, content: String(message.content).slice(0, 4000) }));
  if (activeEngine() === 'deepseek') {
    const cfg = getEngineConfig();
    const model = images.length && cfg.visionModel ? cfg.visionModel : cfg.model;
    const result = await deepseekChat({ model, messages: [{ role: 'system', content: systemPrompt }, ...history], images, temperature: 0.3, maxTokens: 300 });
    return result.content || 'No he podido responder.';
  }
  const { model } = await ensureModel(images.length ? 'vision' : 'text');
  const response = await fetch(`${OLLAMA}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      keep_alive: '5m',
      stream: false,
      think: false,
      messages: [
        { role: 'system', content: systemPrompt },
        ...history.map((message, index, list) => index === list.length - 1 && images.length ? { ...message, images: images.slice(0, 4) } : message),
      ],
      options: { temperature: 0.3, num_ctx: 4096, num_predict: 300 },
    }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || data.error || 'Modelo local no disponible');
  lastRun = usageOf(model, data);
  return data.message?.content?.trim() || 'No he podido responder.';
}

function decodeBase64Url(value) {
  return Buffer.from(value.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
}

function plainEmail(payload) {
  if (!payload) return '';
  if (payload.mimeType === 'text/plain' && payload.body?.data) return decodeBase64Url(payload.body.data);
  if (payload.mimeType === 'text/html' && payload.body?.data) return decodeBase64Url(payload.body.data).replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
  for (const part of payload.parts || []) {
    const found = plainEmail(part);
    if (found) return found;
  }
  return '';
}

async function gmailMessage(session, id) {
  if (session.demo) return { ...(demoMail('in:inbox', 20).find(item => item.id === id) || {}), body: 'Correo de demostración. No contiene datos reales.' };
  await refreshSession(session);
  const response = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=full`, {
    headers: { Authorization: `Bearer ${session.tokens.access_token}` },
  });
  if (!response.ok) throw new Error(`Gmail ${response.status}`);
  const item = await response.json();
  const headers = Object.fromEntries((item.payload?.headers || []).map(h => [h.name.toLowerCase(), h.value]));
  return { id, subject: headers.subject || 'Sin asunto', from: headers.from || '', date: headers.date || '', body: plainEmail(item.payload).slice(0, 6000) };
}

function ensureMutaHome() {
  fs.mkdirSync(MUTA_HOME, { recursive: true });
  fs.mkdirSync(HOME_SKILLS, { recursive: true });
  fs.mkdirSync(path.join(MUTA_HOME, 'plugins'), { recursive: true });
  fs.mkdirSync(path.join(MUTA_HOME, 'sessions'), { recursive: true });
  fs.mkdirSync(path.join(MUTA_HOME, 'logs'), { recursive: true });
  const config = path.join(MUTA_HOME, 'config.toml');
  if (!fs.existsSync(config)) {
    fs.writeFileSync(config, `[muta]\nname = "Muta"\nversion = "0.1"\n\n[models]\ntext = "qwen3.5:9b-unsloth-q4_k_m"\nvision = "qwen2.5vl:7b"\n\n[skills]\ndirectories = ["${HOME_SKILLS.replace(/\\/g, '/')}", "${PROJECT_SKILLS.replace(/\\/g, '/')}"]\n`);
  }
}

function parseFrontmatter(text) {
  if (!text.startsWith('---')) return { data: {}, body: text };
  const end = text.indexOf('\n---', 3);
  if (end === -1) return { data: {}, body: text };
  const raw = text.slice(3, end).trim();
  const data = {};
  let key = null;
  for (const line of raw.split(/\r?\n/)) {
    const match = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (match) {
      key = match[1];
      data[key] = match[2] === '|' ? '' : match[2].replace(/^["']|["']$/g, '');
    } else if (key && /^\s+/.test(line)) {
      data[key] = `${data[key] || ''}${data[key] ? ' ' : ''}${line.trim()}`;
    }
  }
  return { data, body: text.slice(end + 4).trim() };
}

function discoverSkills() {
  ensureMutaHome();
  const found = new Map();
  for (const [source, directory] of [['project', PROJECT_SKILLS], ['home', HOME_SKILLS]]) {
    if (!fs.existsSync(directory)) continue;
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const file = path.join(directory, entry.name, 'SKILL.md');
      if (!fs.existsSync(file)) continue;
      const parsed = parseFrontmatter(fs.readFileSync(file, 'utf8'));
      const skill = { id: entry.name, name: parsed.data.name || entry.name, description: parsed.data.description || '', source, path: file, body: parsed.body };
      if (!found.has(skill.id) || source === 'home') found.set(skill.id, skill);
    }
  }
  return [...found.values()];
}

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}

function discoverPlugins() {
  ensureMutaHome();
  const found = new Map();
  for (const [source, root] of [['project', PROJECT_PLUGINS], ['home', HOME_PLUGINS]]) {
    if (!fs.existsSync(root)) continue;
    for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const dir = path.join(root, entry.name);
      const manifest = readJson(path.join(dir, 'plugin.json')) || readJson(path.join(dir, '.muta-plugin', 'plugin.json')) || readJson(path.join(dir, '.codex-plugin', 'plugin.json'));
      if (!manifest?.name) continue;
      const mcpFile = readJson(path.join(dir, '.mcp.json'));
      const mcpServers = { ...(manifest.mcpServers || {}), ...(mcpFile?.mcpServers || {}) };
      const plugin = { id: manifest.name, name: manifest.name, version: manifest.version || '', description: manifest.description || '', source, dir, mcpServers, skills: manifest.skills || '', permissions: manifest.permissions || {} };
      if (!found.has(plugin.id) || source === 'home') found.set(plugin.id, plugin);
    }
  }
  return [...found.values()];
}

function mcpServerConfig(pluginId, serverId) {
  const plugin = discoverPlugins().find(item => item.id === pluginId);
  const server = plugin?.mcpServers?.[serverId];
  if (!plugin || !server) throw new Error('Servidor MCP no encontrado.');
  return { plugin, server };
}

function killMcpTree(child) {
  if (!child?.pid) return;
  if (process.platform === 'win32') {
    spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }).unref();
  } else {
    child.kill('SIGKILL');
  }
}

function spawnMcp(plugin, server) {
  const pluginRoot = path.resolve(plugin.dir);
  const cwd = path.resolve(pluginRoot, server.cwd || '.');
  const relativeCwd = path.relative(pluginRoot, cwd);
  if (relativeCwd.startsWith('..') || path.isAbsolute(relativeCwd)) throw new Error('MCP cwd fuera del plugin.');
  const command = server.command === 'node' ? process.execPath : server.command;
  const base = path.basename(command).toLowerCase().replace(/\.exe$/, '');
  const allowed = new Set((process.env.MCP_ALLOWED_COMMANDS || 'node,python,python3,npx,uvx').split(',').map(item => item.trim().toLowerCase()));
  if (!allowed.has(base)) throw new Error(`Comando MCP no permitido: ${base}`);
  const memoryMb = Math.max(64, Number(server.memoryMb) || 256);
  const env = {
    PATH: process.env.PATH,
    SystemRoot: process.env.SystemRoot,
    TEMP: process.env.TEMP,
    TMP: process.env.TMP,
    USERPROFILE: process.env.USERPROFILE,
    LOCALAPPDATA: process.env.LOCALAPPDATA,
    APPDATA: process.env.APPDATA,
    ...(base === 'node' ? { NODE_OPTIONS: `--max-old-space-size=${memoryMb}` } : {}),
    ...(server.env || {}),
  };
  const child = spawn(command, server.args || [], { cwd, env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true, detached: false });
  return { child, memoryMb, cwd };
}

async function mcpListTools(pluginId, serverId) {
  const { plugin, server } = mcpServerConfig(pluginId, serverId);
  const { child } = spawnMcp(plugin, server);
  let buffer = '';
  let nextId = 1;
  const pending = new Map();
  const send = (message) => child.stdin.write(`${JSON.stringify(message)}\n`);
  const waitFor = (id, timeout = 12000) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timeout MCP')), timeout);
    pending.set(id, { resolve: value => { clearTimeout(timer); resolve(value); }, reject });
  });
  child.stdout.on('data', chunk => {
    buffer += chunk.toString();
    let index;
    while ((index = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, index).trim();
      buffer = buffer.slice(index + 1);
      if (!line) continue;
      try {
        const message = JSON.parse(line);
        if (message.id && pending.has(message.id)) { pending.get(message.id).resolve(message); pending.delete(message.id); }
      } catch { /* línea no JSON */ }
    }
  });
  child.stderr.on('data', () => {});
  try {
    const init = waitFor(nextId);
    send({ jsonrpc: '2.0', id: nextId++, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'muta', version: '0.1' } } });
    await init;
    send({ jsonrpc: '2.0', method: 'notifications/initialized' });
    const toolsId = nextId++;
    const toolsPromise = waitFor(toolsId);
    send({ jsonrpc: '2.0', id: toolsId, method: 'tools/list', params: {} });
    const tools = await toolsPromise;
    return (tools.result?.tools || []).map(tool => ({ name: tool.name, description: tool.description || '', inputSchema: tool.inputSchema || {} }));
  } finally {
    killMcpTree(child);
  }
}

async function mcpCallTool(pluginId, serverId, toolName, args = {}) {
  const { plugin, server } = mcpServerConfig(pluginId, serverId);
  const { child } = spawnMcp(plugin, server);
  let buffer = '';
  let nextId = 1;
  const pending = new Map();
  const send = message => child.stdin.write(`${JSON.stringify(message)}\n`);
  const waitFor = (id, timeout = 12000) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error('Timeout MCP')); }, timeout);
    pending.set(id, { resolve: value => { clearTimeout(timer); resolve(value); } });
  });
  child.stdout.on('data', chunk => {
    buffer += chunk.toString();
    let index;
    while ((index = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, index).trim();
      buffer = buffer.slice(index + 1);
      if (!line) continue;
      try { const message = JSON.parse(line); if (message.id && pending.has(message.id)) { pending.get(message.id).resolve(message); pending.delete(message.id); } } catch { }
    }
  });
  child.stderr.on('data', () => {});
  try {
    const init = waitFor(nextId);
    send({ jsonrpc: '2.0', id: nextId++, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'muta', version: '0.1' } } });
    await init;
    send({ jsonrpc: '2.0', method: 'notifications/initialized' });
    const callId = nextId++;
    const resultPromise = waitFor(callId);
    send({ jsonrpc: '2.0', id: callId, method: 'tools/call', params: { name: toolName, arguments: args } });
    const result = await resultPromise;
    return result.result || result.error || { content: [] };
  } finally { killMcpTree(child); }
}

function readPermissions() {
  try { return JSON.parse(fs.readFileSync(PERMISSIONS_FILE, 'utf8')); } catch { return {}; }
}

function writePermissions(data) {
  fs.mkdirSync(MUTA_HOME, { recursive: true });
  fs.writeFileSync(PERMISSIONS_FILE, JSON.stringify(data, null, 2));
}

function mcpPolicy(userId, plugin, server, tool) {
  const permissions = readPermissions();
  return permissions?.[userId]?.[plugin]?.[server]?.[tool] || 'prompt';
}

function mcpIdentity(req) {
  const session = currentSession(req);
  return session?.user?.id || 'local';
}

function memoryFile(userId) {
  const safe = String(userId || 'local').replace(/[^a-zA-Z0-9._-]/g, '_');
  return path.join(MEMORY_DIR, `${safe}.json`);
}

function readMemory(userId) {
  try { return JSON.parse(fs.readFileSync(memoryFile(userId), 'utf8')); } catch { return { user: userId, messages: [], briefing: null }; }
}

function writeMemory(userId, memory) {
  fs.mkdirSync(MEMORY_DIR, { recursive: true });
  fs.writeFileSync(memoryFile(userId), JSON.stringify({ ...memory, user: userId, updatedAt: new Date().toISOString() }, null, 2));
}

function briefingFor(mail) {
  const buckets = { action: [], waiting: [], info: [], noise: [] };
  for (const item of mail) (buckets[item.bucket] || buckets.info).push(item);
  const lines = [];
  if (!mail.length) return ['No tienes correos sin leer ahora mismo.'];
  lines.push(`${buckets.action.length} requieren respuesta, ${buckets.waiting.length} esperando y ${buckets.info.length} solo informan.`);
  for (const item of buckets.action.slice(0, 3)) lines.push(`Responder: ${item.subject}`);
  for (const item of buckets.waiting.slice(0, 2)) lines.push(`Pendiente: ${item.subject}`);
  return lines;
}

function extractCommitments(messages, selfEmail) {
  const day = /\b(hoy|mañana|lunes|martes|miércoles|jueves|viernes|sábado|domingo|\d{1,2}\/\d{1,2})\b/i;
  const promise = /(te (lo |la )?(env[ií]o|mando|paso|confirmo)|quedo pendiente|te aviso|lo reviso|reviso|te digo|pendiente)/i;
  const found = [];
  for (const mail of messages) {
    if (!promise.test(mail.snippet) && !promise.test(mail.subject)) continue;
    const outbound = (mail.from || '').toLowerCase().includes(String(selfEmail).toLowerCase());
    const person = outbound ? (mail.to || '') : (mail.from || '');
    const dueMatch = `${mail.subject} ${mail.snippet}`.match(day);
    found.push({
      id: `${mail.id}:${outbound ? 'out' : 'in'}`,
      direction: outbound ? 'outbound' : 'inbound',
      person: person.replace(/<.*?>/g, '').trim(),
      what: mail.subject,
      due: dueMatch ? dueMatch[0] : 'sin fecha',
      sourceId: mail.id,
      sourceSubject: mail.subject,
      quote: mail.snippet.slice(0, 220),
      status: 'pending',
      followUp: false,
      source: 'rules',
      createdAt: new Date().toISOString(),
    });
  }
  return found;
}

async function qwenCommitments(messages, selfEmail) {
  if (!messages.length) return [];
  const input = messages.slice(0, 12).map((mail, index) => ({ index, from: mail.from, to: mail.to, subject: mail.subject, snippet: mail.snippet.slice(0, 500) }));
  const system = 'Extrae compromisos de correo. Devuelve SOLO JSON {"items":[{"index":0,"promise":"...","person":"...","due":"...","confidence":0.0,"quote":"..."}]}. Solo si hay una promesa o algo pendiente. due solo si aparece una fecha o día explícito; si no, "sin fecha". No inventes.';
  let content = '';
  if (activeEngine() === 'deepseek') {
    try {
      const result = await deepseekChat({ messages: [{ role: 'system', content: system }, { role: 'user', content: JSON.stringify(input) }], json: true, temperature: 0, maxTokens: 500 });
      content = result.content;
    } catch { return []; }
  } else {
    const { model } = await ensureModel('text');
    const response = await fetch(`${OLLAMA}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        keep_alive: '5m',
        stream: false,
        think: false,
        format: 'json',
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: JSON.stringify(input) },
        ],
        options: { temperature: 0, num_ctx: 4096, num_predict: 500 },
      }),
    });
    if (!response.ok) return [];
    const data = await response.json();
    content = data.message?.content || '{}';
  }
  let parsed;
  try { parsed = JSON.parse(content || '{}'); } catch { return []; }
  return (parsed.items || []).flatMap(item => {
    const mail = messages[Number(item.index)];
    if (!mail || !item.promise) return [];
    const outbound = (mail.from || '').toLowerCase().includes(String(selfEmail).toLowerCase());
    return [{ id: `${mail.id}:${outbound ? 'out' : 'in'}:qwen`, direction: outbound ? 'outbound' : 'inbound', person: String(item.person || (outbound ? mail.to : mail.from) || '').replace(/<.*?>/g, '').trim(), what: String(item.promise).slice(0, 160), due: String(item.due || 'sin fecha').slice(0, 40), sourceId: mail.id, sourceSubject: mail.subject, quote: String(item.quote || mail.snippet).slice(0, 220), status: 'pending', followUp: false, source: 'qwen', createdAt: new Date().toISOString() }];
  });
}

function closeDayLines(mail, memory) {
  const pending = (memory.commitments || []).filter(item => item.status === 'pending');
  const followUps = pending.filter(item => item.followUp);
  const waiting = mail.filter(item => item.bucket === 'waiting');
  const lines = [];
  lines.push(pending.length ? `${pending.length} compromisos pendientes.` : 'Sin compromisos pendientes.');
  if (waiting.length) lines.push(`${waiting.length} correos esperando respuesta.`);
  for (const item of pending.slice(0, 3)) lines.push(`Mañana: ${item.what}${item.due !== 'sin fecha' ? ` (${item.due})` : ''}.`);
  if (followUps.length) lines.push(`${followUps.length} con seguimiento activo.`);
  return lines;
}

function weeklyLines(memory) {
  const items = memory.commitments || [];
  const pending = items.filter(item => item.status === 'pending').length;
  const done = items.filter(item => item.status === 'done').length;
  const dismissed = items.filter(item => item.status === 'dismissed').length;
  const lines = [`Compromisos: ${pending} pendientes, ${done} hechos, ${dismissed} descartados.`];
  const people = [...new Set(items.filter(item => item.status === 'pending' && item.person).map(item => item.person))].slice(0, 5);
  if (people.length) lines.push(`Pendiente con: ${people.join(', ')}.`);
  const followed = items.filter(item => item.followUp).length;
  if (followed) lines.push(`${followed} con seguimiento activo.`);
  if (!items.length) lines.push('Todavía no hay compromisos registrados.');
  return lines;
}

function meetingLines(mail) {
  const meetings = mail.filter(item => /(reuni[oó]n|meeting|llamada|videollamada|call)/i.test(`${item.subject} ${item.snippet}`));
  if (!meetings.length) return ['No hay reuniones o llamadas en los correos no leídos.'];
  return meetings.slice(0, 5).map(item => `Preparar: ${item.subject} (${item.from.replace(/<.*?>/g, '').trim()})`);
}

async function calendarEvents(session) {
  if (session.demo) return DEMO_EVENTS;
  await refreshSession(session);
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 2);
  const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&timeMin=${encodeURIComponent(start.toISOString())}&timeMax=${encodeURIComponent(end.toISOString())}&maxResults=10`;
  const response = await fetch(url, { headers: { Authorization: `Bearer ${session.tokens.access_token}` } });
  if (!response.ok) throw new Error(`Calendar ${response.status}`);
  const data = await response.json();
  return (data.items || []).map(item => ({ id: item.id, summary: item.summary || 'Evento', start: item.start?.dateTime || item.start?.date || '', end: item.end?.dateTime || item.end?.date || '', location: item.location || '', attendees: (item.attendees || []).map(person => person.email).filter(Boolean).slice(0, 5) }));
}

function markConflicts(events) {
  const timed = events.filter(event => event.start && event.end && event.start.includes('T') && event.end.includes('T'));
  const conflicts = [];
  for (let i = 0; i < timed.length; i++) {
    for (let j = i + 1; j < timed.length; j++) {
      const a = timed[i];
      const b = timed[j];
      if (new Date(a.start) < new Date(b.end) && new Date(a.end) > new Date(b.start)) {
        a.conflict = true;
        b.conflict = true;
        conflicts.push({ a: a.summary, b: b.summary, start: a.start });
      }
    }
  }
  return conflicts;
}

async function ollamaJson(path, options) {
  const response = await fetch(`${OLLAMA}${path}`, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || `Ollama ${response.status}`);
  return data;
}

async function installedModels() {
  const data = await ollamaJson('/api/tags');
  return new Set((data.models || []).map(item => item.name));
}

async function loadedModels() {
  try { const data = await ollamaJson('/api/ps'); return (data.models || []).map(item => item.name); } catch { return []; }
}

async function unloadModel(name) {
  try { await fetch(`${OLLAMA}/api/generate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: name, prompt: '', keep_alive: 0, stream: false }) }); } catch { }
}

async function ensureModel(kind = 'text') {
  const wanted = kind === 'vision' ? VISION_MODEL : TEXT_MODEL;
  const available = await installedModels();
  let model = wanted;
  if (!available.has(model)) model = kind === 'text' ? FALLBACK_MODEL : '';
  if (!model || !available.has(model)) throw new Error(`No hay modelo local para ${kind}.`);
  const loaded = await loadedModels();
  for (const item of loaded) if (item !== model) await unloadModel(item);
  return { model, fallback: model !== wanted };
}

function usageOf(model, data) {
  const seconds = Number(data.eval_duration || 0) / 1e9;
  const tokens = Number(data.eval_count || 0);
  return { engine: 'ollama', model, tokens, eval_ms: Math.round(seconds * 1000), tokens_per_second: seconds > 0 ? Math.round((tokens / seconds) * 10) / 10 : null, load_ms: Math.round(Number(data.load_duration || 0) / 1e6), at: new Date().toISOString() };
}

const ASSIGNMENT_STATUSES = ['received', 'classified', 'assigned', 'in_progress', 'waiting', 'approved', 'rejected', 'closed'];
const TRANSITIONS = {
  received: ['classified', 'closed'],
  classified: ['assigned', 'closed'],
  assigned: ['in_progress', 'waiting', 'approved', 'rejected', 'closed'],
  in_progress: ['waiting', 'approved', 'rejected', 'closed'],
  waiting: ['in_progress', 'approved', 'rejected', 'closed'],
  approved: ['closed'],
  rejected: ['closed'],
  closed: [],
};

function readAssignments() {
  try { const data = JSON.parse(fs.readFileSync(ASSIGNMENTS_FILE, 'utf8')); return Array.isArray(data) ? data : []; } catch { return []; }
}

function writeAssignments(items) {
  fs.mkdirSync(MUTA_HOME, { recursive: true });
  fs.writeFileSync(ASSIGNMENTS_FILE, JSON.stringify(items, null, 2));
}

function audit(assignment, actor, action, note = '') {
  assignment.audit ||= [];
  assignment.audit.push({ at: new Date().toISOString(), actor, action, status: assignment.status, note });
}

function createAssignment(input) {
  const items = readAssignments();
  const duplicate = items.find(item => item.sourceThreadId && item.sourceThreadId === input.sourceThreadId) || items.find(item => item.title.toLowerCase() === String(input.title).trim().toLowerCase() && item.dept === input.dept && !['closed', 'rejected'].includes(item.status));
  if (duplicate) return { assignment: duplicate, duplicate: true };
  const slaHours = ({ it: 8, rrhh: 24, atc: 4, log: 12 })[input.dept];
  const assignment = {
    id: `mut_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    title: input.title, description: input.description || '', dept: input.dept,
    system: input.system || 'Manual', procedure: input.procedure || 'pendiente',
    confidence: input.confidence || 0, reason: input.reason || '', steps: input.steps || [],
    customer: input.customer || '', customerEmail: input.customerEmail || '',
    source: input.source || 'manual', sourceThreadId: input.sourceThreadId || '', emailId: input.emailId || '',
    evidence: input.evidence || [],
    status: 'assigned', slaHours, dueAt: new Date(Date.now() + slaHours * 3600000).toISOString(),
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), audit: [],
  };
  audit(assignment, input.actor || 'Mut.infra', 'assigned', input.source === 'gmail' ? 'Solicitud de soporte recibida' : 'Asignación creada');
  items.unshift(assignment);
  writeAssignments(items);
  return { assignment, duplicate: false };
}

async function ingestSupport(session) {
  const messages = await gmailMessages(session, SUPPORT_QUERY, 8);
  const items = readAssignments();
  const known = new Set(items.map(item => item.sourceThreadId).filter(Boolean));
  const created = [];
  const skipped = [];
  for (const message of messages.slice(0, 5)) {
    if (known.has(message.threadId)) { skipped.push(message.threadId); continue; }
    let result;
    try { result = await classify(message.subject, message.snippet); } catch { result = null; }
    if (!result?.department) { skipped.push(message.threadId); continue; }
    const from = message.from || '';
    const customerEmail = (from.match(/<([^>]+)>/)?.[1] || from).trim();
    const customer = from.replace(/<.*?>/g, '').replace(/"/g, '').trim() || customerEmail;
    const assignment = createAssignment({ title: message.subject, description: message.snippet, dept: result.department, system: 'Gmail · soporte', procedure: result.procedure, confidence: result.confidence, reason: result.reason, steps: result.steps, customer, customerEmail, source: 'gmail', sourceThreadId: message.threadId, emailId: message.id, evidence: [`Correo: ${message.id}`, `Remitente: ${from}`, `Asunto: ${message.subject}`], actor: 'Mut.infra' });
    if (!assignment.duplicate) created.push(assignment.assignment);
    known.add(message.threadId);
  }
  supportLastScan = { at: new Date().toISOString(), query: SUPPORT_QUERY, found: messages.length, created: created.length, skipped: skipped.length };
  return supportLastScan;
}

function supportMime(assignment, body) {
  const to = String(assignment.customerEmail || '').replace(/[\r\n]/g, '').trim();
  const subject = `Re: ${assignment.title}`.replace(/[\r\n]/g, ' ');
  const raw = [`To: ${to}`, `Subject: ${subject}`, 'Content-Type: text/plain; charset=UTF-8', 'MIME-Version: 1.0', '', body].join('\r\n');
  return Buffer.from(raw).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}


const MAX_BODY_BYTES = 8 * 1024 * 1024;

async function body(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      const error = new Error('Cuerpo de solicitud demasiado grande.');
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    const error = new Error('JSON inválido.');
    error.statusCode = 400;
    throw error;
  }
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
  const messages = [
    { role: 'system', content: SYSTEM },
    { role: 'user', content: `Título: ${title}\nDescripción: ${description || '(sin descripción)'}` },
  ];
  let model = '';
  let fallback = false;
  let text = '';
  if (activeEngine() === 'deepseek') {
    const cfg = getEngineConfig();
    const result = await deepseekChat({ model: cfg.model, messages, json: true, temperature: 0, maxTokens: 220 });
    model = result.model;
    text = result.content;
  } else {
    const ensured = await ensureModel('text');
    model = ensured.model;
    fallback = ensured.fallback;
    const response = await fetch(`${OLLAMA}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        keep_alive: '5m',
        stream: false,
        think: false,
        format: 'json',
        messages,
        options: { temperature: 0, num_ctx: 4096, num_predict: 220 },
      }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message || data.error || `Ollama ${response.status}`);
    text = data.message?.content?.trim() || '';
    if (!text) throw new Error('El modelo local no devolvió texto.');
  }
  let parsed;
  try { parsed = JSON.parse(text); } catch { throw new Error('El modelo no devolvió JSON válido.'); }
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
    model,
    fallback,
    engine: activeEngine(),
    usage: lastRun,
  };
}

function serve(req, res, url) {
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Bad request');
  }

  const root = path.resolve(DIST);
  let file = path.resolve(root, '.' + pathname);
  if (pathname === '/' || !path.extname(file)) file = path.join(root, 'index.html');

  let inside = false;
  try {
    const relative = path.relative(root, file);
    const realRoot = fs.realpathSync(root);
    const realFile = fs.realpathSync(file);
    const realRelative = path.relative(realRoot, realFile);
    inside = !relative.startsWith('..') && !path.isAbsolute(relative) &&
      !realRelative.startsWith('..') && !path.isAbsolute(realRelative);
  } catch {
    inside = false;
  }
  if (!inside) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Not found');
  }

  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
  res.writeHead(200, {
    'Content-Type': types[path.extname(file)] || 'application/octet-stream',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  });
  fs.createReadStream(file).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
    if (req.headers['sec-fetch-site'] === 'cross-site' && url.pathname.startsWith('/api/') && url.pathname !== '/api/auth/google/callback') {
      return json(res, 403, { error: 'Origen no permitido.' });
    }
    const origin = req.headers.origin;
    const allowedOrigins = new Set([`http://127.0.0.1:${PORT}`, `http://localhost:${PORT}`, 'tauri://localhost']);
    if (req.method !== 'GET' && req.method !== 'HEAD' && origin && !allowedOrigins.has(origin)) {
      return json(res, 403, { error: 'Origen no permitido.' });
    }
    if (url.pathname === '/api/mut/assignments' && req.method === 'GET') {
      const dept = url.searchParams.get('dept');
      if (cookies(req).muta_demo === '1') return json(res, 200, { assignments: DEMO_ASSIGNMENTS.filter(item => !dept || item.dept === dept) });
      return json(res, 200, { assignments: readAssignments().filter(item => !dept || item.dept === dept) });
    }
    if (url.pathname === '/api/mut/assignments' && req.method === 'POST') {
      const input = await body(req);
      if (!input.title || !input.dept || !['rrhh', 'it', 'atc', 'log'].includes(input.dept)) return json(res, 400, { error: 'Datos de asignación inválidos.' });
      const result = createAssignment({ ...input, source: input.source || 'manual' });
      return json(res, result.duplicate ? 200 : 201, result);
    }
    if (url.pathname.startsWith('/api/mut/assignments/') && url.pathname.endsWith('/status') && req.method === 'POST') {
      const id = decodeURIComponent(url.pathname.split('/')[4] || '');
      const input = await body(req);
      if (cookies(req).muta_demo === '1') {
        const assignment = DEMO_ASSIGNMENTS.find(item => item.id === id);
        if (!assignment) return json(res, 404, { error: 'Asignación no encontrada.' });
        assignment.status = input.status;
        assignment.updatedAt = new Date().toISOString();
        return json(res, 200, { assignment, demo: true });
      }
      const items = readAssignments();
      const assignment = items.find(item => item.id === id);
      if (!assignment) return json(res, 404, { error: 'Asignación no encontrada.' });
      if (!ASSIGNMENT_STATUSES.includes(input.status)) return json(res, 400, { error: 'Estado inválido.' });
      if (!TRANSITIONS[assignment.status]?.includes(input.status)) return json(res, 409, { error: `Transición no permitida: ${assignment.status} → ${input.status}` });
      const previous = assignment.status;
      assignment.status = input.status;
      assignment.updatedAt = new Date().toISOString();
      audit(assignment, input.actor || 'Mut', 'status_changed', `${previous} → ${input.status}`);
      writeAssignments(items);
      return json(res, 200, { assignment });
    }
    if (url.pathname === '/api/support/status') {
      const session = currentSession(req);
      if (session?.demo) return json(res, 200, { query: SUPPORT_QUERY, linked: true, lastScan: supportLastScan, demo: true, assignments: DEMO_ASSIGNMENTS.filter(item => item.source === 'gmail').length });
      return json(res, 200, { query: SUPPORT_QUERY, linked: Boolean(session), lastScan: supportLastScan, assignments: readAssignments().filter(item => item.source === 'gmail').length });
    }
    if (url.pathname === '/api/support/scan' && req.method === 'POST') {
      const session = currentSession(req);
      if (!session) return json(res, 401, { error: 'Vincula Google para leer la bandeja de soporte.' });
      if (session.demo) return json(res, 200, { demo: true, found: 2, created: 0, skipped: 0 });
      try { return json(res, 200, await ingestSupport(session)); }
      catch (error) { return json(res, 502, { error: `Soporte Gmail: ${error.message}` }); }
    }
    if (url.pathname.match(/^\/api\/mut\/assignments\/[^/]+\/draft$/) && req.method === 'POST') {
      const id = decodeURIComponent(url.pathname.split('/')[4] || '');
      const session = currentSession(req);
      if (!session) return json(res, 401, { error: 'Vincula Google para crear el borrador.' });
      if (session.demo) return json(res, 200, { demo: true, draft: 'Hola Marta,\n\nHemos revisado el acceso al ERP. El rol anterior se retira y se asigna el nuevo antes de confirmar.\n\nGracias.' });
      const items = readAssignments();
      const assignment = items.find(item => item.id === id);
      if (!assignment) return json(res, 404, { error: 'Asignación no encontrada.' });
      if (assignment.status !== 'approved') return json(res, 409, { error: 'La asignación debe estar aprobada.' });
      const customer = assignment.customer || 'cliente';
      let body = `Hola ${customer},\n\nHemos recibido tu solicitud y el equipo de ${assignment.dept.toUpperCase()} la está revisando. Te responderemos en breve con la solución concreta.\n\nGracias por tu paciencia.`;
      try {
        const generated = await tukiChat([{ role: 'user', content: `Redacta una respuesta breve, profesional y concreta para este cliente. No inventes datos. Asunto: ${assignment.title}. Contexto: ${assignment.description}` }], 'Equipo Muta', '', null, 'Mut.infra');
        if (generated && generated.length > 40) body = generated;
      } catch { /* plantilla si Qwen no está */ }
      await refreshSession(session);
      const raw = supportMime(assignment, body);
      const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/drafts', { method: 'POST', headers: { Authorization: `Bearer ${session.tokens.access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ message: { raw } }) });
      const draft = await response.json();
      if (!response.ok) return json(res, response.status === 403 ? 403 : 502, { error: `Gmail draft ${response.status}: ${draft.error?.message || 'sin permiso gmail.compose'}` });
      assignment.draftId = draft.id;
      assignment.draftAt = new Date().toISOString();
      assignment.draftTo = assignment.customerEmail || '';
      audit(assignment, 'Mut', 'draft_created', `Borrador Gmail ${draft.id}`);
      writeAssignments(items);
      return json(res, 201, { assignment, draftId: draft.id, gmailDrafts: 'https://mail.google.com/mail/u/0/#drafts' });
    }
    if (url.pathname === '/api/demo/start' && req.method === 'POST') {
      res.writeHead(200, {
        'Set-Cookie': 'muta_demo=1; HttpOnly; SameSite=Lax; Path=/; Max-Age=86400',
        'Content-Type': 'application/json',
      });
      return res.end(JSON.stringify({ user: { ...demoSession().user, id: 'google:demo' }, demo: true }));
    }
    if (url.pathname === '/api/auth/google/start') {
      try {
        const config = googleConfig();
        const state = b64url(crypto.randomBytes(24));
        const verifier = b64url(crypto.randomBytes(48));
        const challenge = b64url(crypto.createHash('sha256').update(verifier).digest());
        for (const [key, value] of states) {
          if (Date.now() - value.createdAt > 10 * 60 * 1000) states.delete(key);
        }
        if (states.size > 200) states.delete(states.keys().next().value);
        states.set(state, { verifier, createdAt: Date.now() });
        const params = new URLSearchParams({
          client_id: config.clientId,
          redirect_uri: config.redirectUri,
          response_type: 'code',
          scope: GOOGLE_SCOPES.join(' '),
          access_type: 'offline',
          prompt: 'consent',
          state,
          code_challenge: challenge,
          code_challenge_method: 'S256',
        });
        res.writeHead(302, { Location: `https://accounts.google.com/o/oauth2/v2/auth?${params}` });
        return res.end();
      } catch (error) {
        if (!fs.existsSync(GOOGLE_FILE)) {
          res.writeHead(302, { Location: '/?google=config' });
          return res.end();
        }
        return json(res, 503, { error: `Google OAuth no configurado: ${error.message}` });
      }
    }
    if (url.pathname === '/api/auth/google/callback') {
      const state = url.searchParams.get('state');
      const code = url.searchParams.get('code');
      const entry = state && states.get(state);
      states.delete(state);
      if (!entry || !code || Date.now() - entry.createdAt > 10 * 60 * 1000) {
        res.writeHead(302, { Location: '/?google=error' });
        return res.end();
      }
      try {
        const config = googleConfig();
        const response = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            client_id: config.clientId,
            client_secret: config.clientSecret,
            code,
            code_verifier: entry.verifier,
            grant_type: 'authorization_code',
            redirect_uri: config.redirectUri,
          }),
        });
        const tokens = await response.json();
        if (!response.ok || !tokens.id_token) throw new Error(tokens.error_description || 'Sin id_token');
        const profile = decodeIdToken(tokens.id_token);
        const sid = b64url(crypto.randomBytes(32));
        const session = { tokens: { ...tokens, expires_at: Date.now() + Number(tokens.expires_in || 3600) * 1000 }, user: { id: `google:${profile.sub}`, name: profile.name || profile.email, email: profile.email, picture: profile.picture || '', personal: true } };
        loadSessions();
        sessions.set(sid, session);
        saveSessions();
        res.writeHead(302, { 'Set-Cookie': `muta_session=${sid}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000`, Location: '/?google=ok' });
        return res.end();
      } catch {
        res.writeHead(302, { Location: '/?google=error' });
        return res.end();
      }
    }
    if (url.pathname === '/api/auth/google/restore' && req.method === 'POST') {
      const existing = currentSession(req);
      if (existing) return json(res, 200, { user: existing.user });
      loadSessions();
      const entries = [...sessions.entries()].filter(([, session]) => session?.tokens && session?.user);
      if (!entries.length) return json(res, 401, { error: 'No hay sesión guardada.' });
      const [sid, session] = entries[entries.length - 1];
      res.writeHead(200, { 'Set-Cookie': `muta_session=${sid}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000`, 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ user: session.user, restored: true }));
    }
    if (url.pathname === '/api/auth/google/me') {
      const session = currentSession(req);
      return session ? json(res, 200, { user: session.user }) : json(res, 401, { error: 'No session' });
    }
    if (url.pathname === '/api/auth/google/logout' && req.method === 'POST') {
      const sid = cookies(req).muta_session;
      if (sid) { loadSessions(); sessions.delete(sid); saveSessions(); }
      res.writeHead(200, { 'Set-Cookie': ['muta_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0', 'muta_demo=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0'], 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ ok: true }));
    }
    if (url.pathname === '/api/gmail/message') {
      const session = currentSession(req);
      const id = url.searchParams.get('id');
      if (!session) return json(res, 401, { error: 'No session' });
      if (!id) return json(res, 400, { error: 'Falta id.' });
      try { return json(res, 200, await gmailMessage(session, id)); }
      catch (error) { return json(res, 502, { error: `Gmail no disponible: ${error.message}` }); }
    }
    if (url.pathname === '/api/gmail/messages') {
      const session = currentSession(req);
      if (!session) return json(res, 401, { error: 'No session' });
      try {
        return json(res, 200, { messages: await gmailMessages(session) });
      } catch (error) {
        return json(res, 502, { error: `Gmail no disponible: ${error.message}` });
      }
    }
    if (url.pathname === '/api/tuki/chat' && req.method === 'POST') {
      const input = await body(req);
      if (!Array.isArray(input.messages) || !input.messages.length) return json(res, 400, { error: 'Faltan mensajes.' });
      try {
        const session = currentSession(req);
        const last = String(input.messages?.at?.(-1)?.content || '');
        let toolContext = '';
        const toolCalls = [];
        let toolError = '';
        if (session && input.agent !== 'mut' && input.useGmail === true) {
          const plan = planTukiTools(last).filter(call => call.name !== 'calendar_list_events' || input.useCalendar === true);
          for (const call of plan) {
            try {
              const result = await executeTukiTool(call.name, call.args, session);
              toolCalls.push({ name: call.name, ok: true, count: result.count });
              toolContext += `\n[${call.name}]\n${JSON.stringify(result).slice(0, 6000)}\n`;
            } catch (error) {
              toolCalls.push({ name: call.name, ok: false, error: error.message });
              toolError = error.message;
            }
          }
        }
        if (session && input.useCalendar) {
          const reminder = createReminder(last);
          if (reminder) {
            const memory = readMemory(session.user.id);
            memory.reminders = [...(memory.reminders || []), reminder];
            writeMemory(session.user.id, memory);
            return json(res, 200, { reply: `Recordatorio creado para ${new Date(reminder.due).toLocaleString('es-ES')}.`, reminder, toolCalls });
          }
        }
        if (input.agent === 'mut' && !input.department) return json(res, 400, { error: 'Mut necesita departamento.' });
        const skill = input.skillId ? discoverSkills().find(item => item.id === input.skillId) : null;
        const reply = await tukiChat(input.messages, input.userName, '', skill, input.agent === 'mut' ? `Mut.${input.department}` : 'Tuki', '', input.task === 'vision' ? 'vision' : 'text', Array.isArray(input.images) ? input.images.filter(image => typeof image === 'string' && image.length > 100).slice(0, 4) : [], toolContext);
        return json(res, 200, { reply, usage: lastRun, toolCalls, toolError: toolError || undefined, skill: skill?.id || null });
      }
      catch (error) { return json(res, 503, { error: `Tuki no disponible: ${error.message}` }); }
    }
    if (url.pathname === '/api/home') {
      ensureMutaHome();
      return json(res, 200, { home: MUTA_HOME, skills: discoverSkills().length, config: path.join(MUTA_HOME, 'config.toml') });
    }
    if (url.pathname === '/api/plugins') {
      return json(res, 200, { plugins: discoverPlugins().map(({ mcpServers, ...plugin }) => ({ ...plugin, mcpServers: Object.keys(mcpServers) })) });
    }
    if (url.pathname === '/api/tuki/connections') {
      const session = currentSession(req);
      if (!session) return json(res, 401, { error: 'No session' });
      let calendar = true;
      let calendarError = '';
      try { await calendarEvents(session); } catch (error) { calendar = false; calendarError = error.message; }
      return json(res, 200, { google: session.user.email, gmail: true, calendar, calendarError });
    }
    if (url.pathname === '/api/tuki/calendar') {
      const session = currentSession(req);
      if (!session) return json(res, 401, { error: 'No session' });
      try { const events = await calendarEvents(session); const conflicts = markConflicts(events); return json(res, 200, { events, conflicts }); }
      catch (error) { return json(res, 502, { error: `Calendar no disponible: ${error.message}` }); }
    }
    if (url.pathname === '/api/tuki/reminders') {
      const session = currentSession(req);
      if (!session) return json(res, 401, { error: 'No session' });
      const memory = readMemory(session.user.id);
      return json(res, 200, { reminders: (memory.reminders || []).filter(item => !item.done) });
    }
    if (url.pathname === '/api/tuki/meeting-prep') {
      const session = currentSession(req);
      if (!session) return json(res, 401, { error: 'No session' });
      try {
        const mail = await gmailMessages(session);
        const lines = meetingLines(mail);
        try {
          const events = await calendarEvents(session);
          const conflicts = markConflicts(events);
          for (const event of events.slice(0, 4)) lines.push(`Agenda: ${event.summary}${event.start ? ` · ${new Date(event.start).toLocaleString('es-ES')}` : ''}`);
          for (const conflict of conflicts.slice(0, 2)) lines.push(`Conflicto: ${conflict.a} y ${conflict.b}`);
        } catch { /* Calendar opcional */ }
        return json(res, 200, { lines });
      } catch (error) { return json(res, 502, { error: error.message }); }
    }
    if (url.pathname === '/api/tuki/close-day') {
      const session = currentSession(req);
      if (!session) return json(res, 401, { error: 'No session' });
      try {
        const mail = await gmailMessages(session);
        const memory = readMemory(session.user.id);
        const lines = closeDayLines(mail, memory);
        memory.closeDay = { date: new Date().toISOString().slice(0, 10), lines };
        writeMemory(session.user.id, memory);
        return json(res, 200, { lines, date: memory.closeDay.date });
      } catch (error) { return json(res, 502, { error: error.message }); }
    }
    if (url.pathname === '/api/tuki/weekly') {
      const session = currentSession(req);
      if (!session) return json(res, 401, { error: 'No session' });
      const memory = readMemory(session.user.id);
      const lines = weeklyLines(memory);
      memory.weekly = { date: new Date().toISOString().slice(0, 10), lines };
      writeMemory(session.user.id, memory);
      return json(res, 200, { lines, date: memory.weekly.date });
    }
    if (url.pathname === '/api/tuki/commitments' && req.method === 'GET') {
      const session = currentSession(req);
      if (!session) return json(res, 401, { error: 'No session' });
      try {
        const [inbox, sent] = await Promise.all([gmailMessages(session, 'is:unread', 8), gmailMessages(session, 'in:sent newer_than:30d', 8)]);
        const incoming = extractCommitments(inbox, session.user.email);
        const outgoing = extractCommitments(sent, session.user.email);
        const ruleIds = new Set([...incoming, ...outgoing].map(item => item.sourceId));
        const ambiguous = [...inbox, ...sent].filter(mail => !ruleIds.has(mail.id));
        let aiItems = [];
        try { aiItems = await qwenCommitments(ambiguous, session.user.email); } catch { /* reglas suficientes */ }
        const memory = readMemory(session.user.id);
        const previous = new Map((memory.commitments || []).map(item => [item.id, item]));
        const merged = [...incoming, ...outgoing, ...aiItems].map(item => ({ ...item, status: previous.get(item.id)?.status || item.status, followUp: previous.get(item.id)?.followUp || item.followUp }));
        for (const item of previous.values()) if (!merged.some(next => next.id === item.id)) merged.push(item);
        memory.commitments = merged.slice(0, 80);
        writeMemory(session.user.id, memory);
        return json(res, 200, { commitments: memory.commitments });
      } catch (error) { return json(res, 502, { error: `Compromisos no disponibles: ${error.message}` }); }
    }
    if (url.pathname === '/api/tuki/commitments/status' && req.method === 'POST') {
      const session = currentSession(req);
      if (!session) return json(res, 401, { error: 'No session' });
      const input = await body(req);
      if (!input.id || !['pending', 'done', 'dismissed'].includes(input.status)) return json(res, 400, { error: 'Estado inválido.' });
      const memory = readMemory(session.user.id);
      const item = (memory.commitments || []).find(entry => entry.id === input.id);
      if (!item) return json(res, 404, { error: 'Compromiso no encontrado.' });
      item.status = input.status;
      writeMemory(session.user.id, memory);
      return json(res, 200, { ok: true, commitment: item });
    }
    if (url.pathname === '/api/tuki/commitments/followup' && req.method === 'POST') {
      const session = currentSession(req);
      if (!session) return json(res, 401, { error: 'No session' });
      const input = await body(req);
      const memory = readMemory(session.user.id);
      const item = (memory.commitments || []).find(entry => entry.id === input.id);
      if (!item) return json(res, 404, { error: 'Compromiso no encontrado.' });
      item.followUp = Boolean(input.enabled);
      writeMemory(session.user.id, memory);
      return json(res, 200, { ok: true, commitment: item });
    }
    if (url.pathname === '/api/memory' && req.method === 'GET') {
      const user = url.searchParams.get('user');
      if (!user) return json(res, 400, { error: 'Falta user.' });
      if (cookies(req).muta_demo === '1') return json(res, 200, { messages: [] });
      return json(res, 200, readMemory(user));
    }
    if (url.pathname === '/api/memory' && req.method === 'POST') {
      const input = await body(req);
      if (!input.user) return json(res, 400, { error: 'Falta user.' });
      if (cookies(req).muta_demo === '1') return json(res, 200, { ok: true, demo: true });
      const memory = readMemory(input.user);
      memory.messages = Array.isArray(input.messages) ? input.messages.slice(-60) : memory.messages;
      if (input.briefing !== undefined) memory.briefing = input.briefing;
      writeMemory(input.user, memory);
      return json(res, 200, { ok: true });
    }
    if (url.pathname === '/api/tuki/briefing') {
      const session = currentSession(req);
      if (!session) return json(res, 401, { error: 'No session' });
      try {
        const mail = await gmailMessages(session);
        const lines = briefingFor(mail);
        const user = session.user.id;
        const memory = readMemory(user);
        const pendingCommitments = (memory.commitments || []).filter(item => item.status === 'pending');
        if (pendingCommitments.length) lines.push(`${pendingCommitments.length} compromisos pendientes en tu lista.`);
        lines.push(...meetingLines(mail).slice(0, 2));
        try {
          const events = await calendarEvents(session);
          const conflicts = markConflicts(events);
          if (conflicts.length) lines.push(`${conflicts.length} conflictos de agenda hoy.`);
        } catch { /* Calendar opcional */ }
        memory.briefing = { date: new Date().toISOString().slice(0, 10), lines };
        writeMemory(user, memory);
        return json(res, 200, { lines, date: memory.briefing.date });
      } catch (error) { return json(res, 502, { error: `Briefing no disponible: ${error.message}` }); }
    }
    if (url.pathname === '/api/mcp/permissions' && req.method === 'GET') {
      const user = mcpIdentity(req);
      return json(res, 200, { user, permissions: readPermissions()[user] || {} });
    }
    if (url.pathname === '/api/mcp/permissions' && req.method === 'POST') {
      const input = await body(req);
      if (!input.plugin || !input.server || !input.tool || !['allow', 'prompt', 'deny'].includes(input.policy)) return json(res, 400, { error: 'Permiso inválido.' });
      const user = mcpIdentity(req);
      const permissions = readPermissions();
      permissions[user] ||= {};
      permissions[user][input.plugin] ||= {};
      permissions[user][input.plugin][input.server] ||= {};
      permissions[user][input.plugin][input.server][input.tool] = input.policy;
      writePermissions(permissions);
      return json(res, 200, { ok: true, user, policy: input.policy });
    }
    if (url.pathname === '/api/mcp/approve' && req.method === 'POST') {
      const input = await body(req);
      if (!input.plugin || !input.server || !input.tool) return json(res, 400, { error: 'Faltan plugin, server o tool.' });
      const plugin = discoverPlugins().find(item => item.id === input.plugin);
      if (!plugin) return json(res, 404, { error: 'Plugin no encontrado.' });
      if (!plugin.mcpServers[input.server]) return json(res, 404, { error: 'Servidor MCP no encontrado.' });
      const userId = mcpIdentity(req);
      const policy = mcpPolicy(userId, input.plugin, input.server, input.tool);
      if (policy === 'deny') return json(res, 403, { error: 'Herramienta bloqueada por permisos.' });
      const approvalId = b64url(crypto.randomBytes(24));
      mcpApprovals.set(approvalId, { plugin: input.plugin, server: input.server, tool: input.tool, userId, args: input.args || {}, expiresAt: Date.now() + 120000 });
      return json(res, 200, { approvalId, plugin: input.plugin, server: input.server, tool: input.tool, args: input.args || {}, policy, expiresIn: 120 });
    }
    if (url.pathname === '/api/mcp/call' && req.method === 'POST') {
      const input = await body(req);
      if (!input.approvalId) return json(res, 403, { error: 'Falta aprobación explícita.' });
      const approval = mcpApprovals.get(input.approvalId);
      mcpApprovals.delete(input.approvalId);
      if (!approval || approval.expiresAt < Date.now()) return json(res, 403, { error: 'Aprobación caducada o ya usada.' });
      if (approval.userId !== mcpIdentity(req)) return json(res, 403, { error: 'La aprobación no corresponde a este usuario.' });
      if (mcpPolicy(approval.userId, approval.plugin, approval.server, approval.tool) === 'deny') return json(res, 403, { error: 'Herramienta bloqueada por permisos.' });
      if (approval.plugin !== input.plugin || approval.server !== input.server || approval.tool !== input.tool) return json(res, 403, { error: 'La aprobación no coincide con la herramienta.' });
      try { return json(res, 200, { result: await mcpCallTool(approval.plugin, approval.server, approval.tool, approval.args) }); }
      catch (error) { return json(res, 502, { error: error.message }); }
    }
    if (url.pathname === '/api/mcp/tools') {
      const plugin = url.searchParams.get('plugin');
      const server = url.searchParams.get('server');
      if (!plugin || !server) return json(res, 400, { error: 'Faltan plugin y server.' });
      try { return json(res, 200, { tools: await mcpListTools(plugin, server) }); }
      catch (error) { return json(res, 502, { error: error.message }); }
    }
    if (url.pathname === '/api/skills') {
      return json(res, 200, { home: MUTA_HOME, skills: discoverSkills().map(({ body, ...skill }) => skill) });
    }
    if (url.pathname === '/api/skills/reload' && req.method === 'POST') {
      return json(res, 200, { skills: discoverSkills().length });
    }
    if (url.pathname.startsWith('/api/skills/')) {
      const id = decodeURIComponent(url.pathname.slice('/api/skills/'.length));
      const skill = discoverSkills().find(item => item.id === id);
      return skill ? json(res, 200, skill) : json(res, 404, { error: 'Skill no encontrada.' });
    }
    if (url.pathname === '/api/engine' && req.method === 'GET') {
      return json(res, 200, enginePublicInfo());
    }
    if (url.pathname === '/api/engine' && req.method === 'POST') {
      const input = await body(req);
      const stored = { ...readDeepSeekStored() };
      if (typeof input.apiKey === 'string' && input.apiKey.trim()) stored.apiKey = input.apiKey.trim().slice(0, 400);
      if (input.clearKey === true) delete stored.apiKey;
      if (typeof input.model === 'string') {
        const model = input.model.trim().slice(0, 120);
        if (model) stored.model = model; else delete stored.model;
      }
      if (typeof input.visionModel === 'string') {
        const visionModel = input.visionModel.trim().slice(0, 120);
        if (visionModel) stored.visionModel = visionModel; else delete stored.visionModel;
      }
      if (typeof input.baseUrl === 'string') {
        const baseUrl = input.baseUrl.trim().replace(/\/+$/, '').slice(0, 300);
        if (baseUrl) stored.baseUrl = baseUrl; else delete stored.baseUrl;
      }
      if (input.clearBaseUrl === true) delete stored.baseUrl;
      try { writeDeepSeekStored(stored); }
      catch (error) { return json(res, 500, { error: `No se pudo guardar el motor: ${error.message}` }); }
      return json(res, 200, { ...enginePublicInfo(), saved: true });
    }
    if (url.pathname === '/api/engine/test' && req.method === 'POST') {
      const input = await body(req);
      const cfg = getEngineConfig();
      const apiKey = typeof input.apiKey === 'string' && input.apiKey.trim() ? input.apiKey.trim() : cfg.apiKey;
      const baseUrl = String(typeof input.baseUrl === 'string' && input.baseUrl.trim() ? input.baseUrl.trim() : cfg.baseUrl).replace(/\/+$/, '');
      const wanted = String(typeof input.model === 'string' && input.model.trim() ? input.model.trim() : cfg.model);
      if (!apiKey) return json(res, 400, { error: 'Falta la clave de DeepSeek.' });
      try {
        const response = await fetch(`${baseUrl}/models`, {
          headers: { Authorization: `Bearer ${apiKey}` },
          signal: AbortSignal.timeout(20000),
        });
        let data = {};
        try { data = await response.json(); } catch { data = {}; }
        if (!response.ok) return json(res, 502, { error: `DeepSeek ${response.status}: ${data?.error?.message || data?.message || 'clave o URL no válida'}` });
        const rawModels = Array.isArray(data.data) ? data.data : Array.isArray(data.models) ? data.models : [];
        const models = rawModels.map(item => typeof item === 'string' ? item : item?.id || item?.name).filter(Boolean).slice(0, 60);
        return json(res, 200, { ok: true, models, model: wanted, modelAvailable: models.length ? models.includes(wanted) : null });
      } catch (error) {
        return json(res, 502, { error: `No se pudo conectar con DeepSeek: ${error.message}` });
      }
    }
    if (url.pathname === '/api/models/status') {
      if (activeEngine() === 'deepseek') {
        const cfg = getEngineConfig();
        return json(res, 200, { engine: 'deepseek', text: cfg.model, vision: cfg.visionModel || null, fallback: null, installed: cfg.model ? [cfg.model] : [], loaded: [], configured: Boolean(cfg.apiKey), baseUrl: cfg.baseUrl, lastRun });
      }
      try {
        const installed = [...(await installedModels())];
        const loaded = await loadedModels();
        return json(res, 200, { engine: 'ollama', text: TEXT_MODEL, fallback: FALLBACK_MODEL, vision: VISION_MODEL, installed, loaded, lastRun });
      } catch (error) { console.error('models/status', error); return json(res, 503, { error: error.message }); }
    }
    if (url.pathname === '/api/models/router' && req.method === 'POST') {
      const input = await body(req);
      if (activeEngine() === 'deepseek') {
        const cfg = getEngineConfig();
        const model = input.task === 'vision' && cfg.visionModel ? cfg.visionModel : cfg.model;
        return json(res, 200, { engine: 'deepseek', model, fallback: false, configured: Boolean(cfg.apiKey) });
      }
      try { return json(res, 200, await ensureModel(input.task === 'vision' ? 'vision' : 'text')); }
      catch (error) { return json(res, 503, { error: error.message }); }
    }
    if (url.pathname === '/api/models/unload' && req.method === 'POST') {
      if (activeEngine() === 'deepseek') return json(res, 200, { unloaded: [], engine: 'deepseek' });
      const loaded = await loadedModels();
      for (const model of loaded) await unloadModel(model);
      return json(res, 200, { unloaded: loaded });
    }
    if (url.pathname === '/api/health') {
      if (activeEngine() === 'deepseek') {
        const cfg = getEngineConfig();
        return json(res, 200, { ok: true, engine: 'deepseek', model: cfg.model, configured: Boolean(cfg.apiKey) });
      }
      return json(res, 200, { ok: true, engine: 'ollama', model: MODEL });
    }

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
        return json(res, 503, { error: `Motor no disponible: ${error.message}` });
      }
    }
    serve(req, res, url);
  } catch (error) {
    if (res.headersSent) { res.end(); return; }
    const status = error.statusCode || (error.code === 'ERR_INVALID_URL' ? 400 : 500);
    json(res, status, { error: error.code === 'ERR_INVALID_URL' ? 'URL inválida.' : error.message });
  }
});

const PARENT_PID = Number(process.env.MUTA_PARENT_PID || 0);
if (Number.isInteger(PARENT_PID) && PARENT_PID > 0) {
  const watchdog = setInterval(() => {
    try { process.kill(PARENT_PID, 0); }
    catch {
      clearInterval(watchdog);
      server.close();
      process.exit(0);
    }
  }, 5000);
  watchdog.unref?.();
}

server.listen(PORT, HOST, () => console.log(`Muta v2 en http://${HOST}:${PORT} · ${activeEngine() === 'deepseek' ? getEngineConfig().model + ' (DeepSeek API)' : TEXT_MODEL}`));
