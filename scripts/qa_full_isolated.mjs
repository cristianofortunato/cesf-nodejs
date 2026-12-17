import fs from 'fs';
import { spawn } from 'child_process';

const ROOT = '/Users/cristianofortunato/Documents/pessoal/cesf-nodejs';
const BASE = 'http://127.0.0.1:3000';
const USER = '524';
const PASS = 'ynsusd8091';
const routesDir = `${ROOT}/routes`;

const startedAt = new Date().toISOString();
const runId = startedAt.replace(/[:.]/g, '-');

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withServer(fn) {
  const child = spawn('node', ['index.js'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
  let ready = false;
  let logs = '';

  child.stdout.on('data', (d) => {
    const s = d.toString();
    logs += s;
    if (s.includes('Server running on http://localhost:3000')) ready = true;
  });
  child.stderr.on('data', (d) => {
    logs += d.toString();
  });

  const start = Date.now();
  while (!ready && Date.now() - start < 10000) {
    if (child.exitCode !== null) break;
    await sleep(100);
  }

  let result;
  try {
    result = await fn();
  } catch (e) {
    result = { error: String(e && e.message ? e.message : e) };
  }

  try { child.kill('SIGTERM'); } catch {}
  await sleep(200);

  return { result, logs, exitCode: child.exitCode };
}

function createClient() {
  let cookieJar = '';

  async function req(path, options = {}) {
    const headers = new Headers(options.headers || {});
    if (cookieJar) headers.set('cookie', cookieJar);
    const res = await fetch(`${BASE}${path}`, { ...options, headers, redirect: 'manual' });
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) {
      const cookie = setCookie.split(';')[0];
      if (cookie.includes('=')) cookieJar = cookie;
    }
    const text = await res.text();
    return { status: res.status, headers: Object.fromEntries(res.headers.entries()), text };
  }

  async function login() {
    const body = new URLSearchParams({ username: USER, password: PASS }).toString();
    return req('/login', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body
    });
  }

  return { req, login };
}

function routeTemplatesFromFile(content) {
  const out = [];
  const re = /router\.get\(\s*['\"]([^'\"]+)['\"]/g;
  let m;
  while ((m = re.exec(content)) !== null) out.push(m[1]);
  return out;
}

function normalizePath(moduleName, tpl) {
  let p = moduleName === 'auth' ? tpl : `/${moduleName}${tpl === '/' ? '' : tpl}`;
  p = p.replace(/:id/g, '1').replace(/:fileName/g, 'qa-test.jpg');
  if (p.includes('/buscar') && !p.includes('?')) p += '?nome=a';
  return p;
}

function parseFormFields(html) {
  const fields = [];
  const re = /<(input|select|textarea)\b[^>]*name=["']([^"']+)["'][^>]*>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const chunk = m[0].toLowerCase();
    const typeMatch = /type=["']([^"']+)["']/.exec(chunk);
    const type = typeMatch ? typeMatch[1] : 'text';
    if (['submit', 'button', 'file'].includes(type)) continue;
    fields.push({ name: m[2], type });
  }
  return fields;
}

function fieldVal(name, type, seed) {
  const n = name.toLowerCase();
  if (n.includes('email')) return `qa.${seed}@example.com`;
  if (n.includes('senha')) return 'Qa123456!';
  if (n.includes('ano')) return '2026';
  if (n.includes('data')) return '2026-03-24';
  if (n.startsWith('cd_') || n.endsWith('_id') || n === 'id' || type === 'number') return '1';
  return `qa_${seed}`;
}

function findFirstIdForEdit(moduleName, html) {
  const re = new RegExp(`/${moduleName}/(\\d+)/editar`);
  const m = html.match(re);
  return m ? m[1] : null;
}

const routeFiles = fs.readdirSync(routesDir).filter((f) => f.endsWith('.js'));
const getRoutes = [];
for (const file of routeFiles) {
  const moduleName = file.replace('.js', '');
  const content = fs.readFileSync(`${routesDir}/${file}`, 'utf8');
  const templates = routeTemplatesFromFile(content);
  for (const tpl of templates) {
    getRoutes.push({ moduleName, template: tpl, path: normalizePath(moduleName, tpl) });
  }
}

const report = {
  startedAt,
  finishedAt: null,
  credentials: { username: USER },
  coverage: {
    getPagesDiscovered: getRoutes.map((r) => r.path),
    totalPages: getRoutes.length
  },
  unauthChecks: [],
  loginCheck: null,
  authPageChecks: [],
  crudChecks: [],
  uploadChecks: null,
  criticalFindings: []
};

// unauth checks in one run
{
  const srv = await withServer(async () => {
    const c = createClient();
    const arr = [];
    for (const r of getRoutes) {
      const res = await c.req(r.path);
      arr.push({ path: r.path, status: res.status, location: res.headers.location || null, blocked: r.path === '/login' ? res.status === 200 : (res.status === 302 && (res.headers.location || '').includes('/login')) });
    }
    return arr;
  });
  report.unauthChecks = srv.result;
  if (srv.exitCode !== null && srv.exitCode !== 0) {
    report.criticalFindings.push({ type: 'server_exit_during_unauth', exitCode: srv.exitCode });
  }
}

// login check isolated
{
  const srv = await withServer(async () => {
    const c = createClient();
    const loginRes = await c.login();
    return { status: loginRes.status, location: loginRes.headers.location || null, success: loginRes.status === 302 && (loginRes.headers.location || '').includes('/') };
  });
  report.loginCheck = srv.result;
}

// auth pages isolated per path (to survive crashes)
for (const r of getRoutes) {
  if (r.path === '/login') continue;
  const srv = await withServer(async () => {
    const c = createClient();
    await c.login();
    const res = await c.req(r.path);
    return { path: r.path, status: res.status, ok: res.status >= 200 && res.status < 400 };
  });

  const row = srv.result;
  row.serverExitCode = srv.exitCode;
  if (srv.exitCode !== null && srv.exitCode !== 0) {
    row.serverCrashed = true;
    report.criticalFindings.push({ type: 'server_crash_on_page', path: r.path, exitCode: srv.exitCode, logTail: String(srv.logs).slice(-600) });
  }
  report.authPageChecks.push(row);
}

// CRUD checks by module (best effort)
const crudModules = routeFiles.map((f) => f.replace('.js', '')).filter((m) => !['auth', 'media', 'historico_escolar', 'impressao_boletim', 'notas', 'professores'].includes(m));
for (const mod of crudModules) {
  const srv = await withServer(async () => {
    const c = createClient();
    await c.login();

    const novo = await c.req(`/${mod}/novo`);
    if (!(novo.status >= 200 && novo.status < 300) || !novo.text.includes('<form')) {
      return { module: mod, skipped: true, reason: 'form /novo indisponivel', novoStatus: novo.status };
    }

    const fieldsCreate = parseFormFields(novo.text);
    const payloadCreate = {};
    for (const f of fieldsCreate) payloadCreate[f.name] = fieldVal(f.name, f.type, 'create');

    const createRes = await c.req(`/${mod}/novo`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(payloadCreate).toString()
    });

    const listRes = await c.req(`/${mod}`);
    const id = findFirstIdForEdit(mod, listRes.text);

    let editGet = null;
    let editPost = null;
    let del = null;

    if (id) {
      const editForm = await c.req(`/${mod}/${id}/editar`);
      editGet = editForm.status;
      if (editForm.status >= 200 && editForm.status < 300 && editForm.text.includes('<form')) {
        const fieldsEdit = parseFormFields(editForm.text);
        const payloadEdit = {};
        for (const f of fieldsEdit) payloadEdit[f.name] = fieldVal(f.name, f.type, 'edit');
        const editRes = await c.req(`/${mod}/${id}/editar`, {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams(payloadEdit).toString()
        });
        editPost = editRes.status;
      }
      const delRes = await c.req(`/${mod}/${id}/excluir`, { method: 'POST' });
      del = delRes.status;
    }

    return {
      module: mod,
      createStatus: createRes.status,
      editGetStatus: editGet,
      editPostStatus: editPost,
      deleteStatus: del,
      targetId: id
    };
  });

  const row = srv.result;
  row.serverExitCode = srv.exitCode;
  if (srv.exitCode !== null && srv.exitCode !== 0) {
    row.serverCrashed = true;
    report.criticalFindings.push({ type: 'server_crash_on_crud', module: mod, exitCode: srv.exitCode, logTail: String(srv.logs).slice(-600) });
  }
  report.crudChecks.push(row);
}

// upload checks for alunos create/edit
{
  const srv = await withServer(async () => {
    const c = createClient();
    await c.login();
    const novo = await c.req('/alunos/novo');
    const hasCreateFile = /type=["']file["']/i.test(novo.text);
    const list = await c.req('/alunos');
    const id = findFirstIdForEdit('alunos', list.text);
    let hasEditFile = false;
    if (id) {
      const edit = await c.req(`/alunos/${id}/editar`);
      hasEditFile = /type=["']file["']/i.test(edit.text);
    }
    return {
      createHasFileInput: hasCreateFile,
      editHasFileInput: hasEditFile,
      pass: hasCreateFile && hasEditFile,
      detail: hasCreateFile && hasEditFile ? 'OK' : 'Sem campo file no form de alunos (cadastro/edicao).'
    };
  });
  report.uploadChecks = srv.result;
}

report.finishedAt = new Date().toISOString();
const reportPath = `/tmp/qa-full-report-${runId}.json`;
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
console.log(reportPath);
