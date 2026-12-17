import fs from 'fs';

const BASE = 'http://127.0.0.1:3000';
const USER = '524';
const PASS = 'ynsusd8091';
const routesDir = '/Users/cristianofortunato/Documents/pessoal/cesf-nodejs/routes';

const nowIso = new Date().toISOString();
const runId = nowIso.replace(/[:.]/g, '-');

let cookieJar = '';
function updateCookies(res) {
  const setCookie = res.headers.get('set-cookie');
  if (!setCookie) return;
  const parts = setCookie.split(',').map((p) => p.trim());
  const cookies = [];
  for (const p of parts) {
    const kv = p.split(';')[0];
    if (kv.includes('=')) cookies.push(kv);
  }
  if (cookies.length) cookieJar = cookies.join('; ');
}

async function req(url, options = {}) {
  const headers = new Headers(options.headers || {});
  if (cookieJar) headers.set('cookie', cookieJar);
  if (!headers.has('user-agent')) headers.set('user-agent', 'QA-Auto/1.0');
  const res = await fetch(url, { ...options, headers, redirect: 'manual' });
  updateCookies(res);
  const text = await res.text();
  return { status: res.status, headers: res.headers, text };
}

function extractEditId(moduleName, html) {
  const re = new RegExp(`/${moduleName}/(\\d+)/editar`, 'g');
  const m = re.exec(html);
  return m ? m[1] : null;
}

function parseFormFields(html) {
  const fields = [];
  const inputRe = /<(input|select|textarea)\b[^>]*name=["']([^"']+)["'][^>]*>/gi;
  let m;
  while ((m = inputRe.exec(html)) !== null) {
    const tag = m[1].toLowerCase();
    const name = m[2];
    const chunk = m[0].toLowerCase();
    const typeMatch = /type=["']([^"']+)["']/.exec(chunk);
    const type = typeMatch ? typeMatch[1] : (tag === 'textarea' ? 'textarea' : 'text');
    if (['submit', 'button', 'file'].includes(type)) continue;
    fields.push({ name, type, tag });
  }
  return fields;
}

function valueForField(name, type, seed = 'A') {
  const n = name.toLowerCase();
  if (n.includes('email')) return `qa.${seed}@example.com`;
  if (n.includes('senha') || n.includes('password')) return 'Qa123456!';
  if (n.includes('ano')) return '2026';
  if (n.includes('data')) return '2026-03-24';
  if (n.startsWith('cd_') || n.endsWith('_id') || n === 'id' || n.includes('bimestre')) return '1';
  if (type === 'number') return '1';
  if (type === 'checkbox') return 'on';
  return `qa_${seed}`;
}

const files = fs.readdirSync(routesDir).filter((f) => f.endsWith('.js'));
const modules = files.map((f) => f.replace('.js', '')).filter((m) => m !== 'auth');

const report = {
  startedAt: nowIso,
  baseUrl: BASE,
  credentialsUser: USER,
  modules,
  unauthAccess: [],
  login: null,
  authenticatedPages: [],
  searchTests: [],
  crudTests: [],
  uploadPhotoTest: null,
  notes: []
};

for (const mod of [''].concat(modules)) {
  const p = mod ? `/${mod}` : '/';
  const r = await req(`${BASE}${p}`);
  report.unauthAccess.push({
    path: p,
    status: r.status,
    location: r.headers.get('location') || null,
    blocked: r.status === 302 && (r.headers.get('location') || '').includes('/login')
  });
}

const loginBody = new URLSearchParams({ username: USER, password: PASS }).toString();
const loginRes = await req(`${BASE}/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: loginBody
});
report.login = {
  status: loginRes.status,
  location: loginRes.headers.get('location') || null,
  success: loginRes.status === 302 && (loginRes.headers.get('location') || '').includes('/')
};

for (const mod of [''].concat(modules)) {
  const p = mod ? `/${mod}` : '/';
  const r = await req(`${BASE}${p}`);
  report.authenticatedPages.push({ path: p, status: r.status, ok: r.status >= 200 && r.status < 400 });
}

const searchCandidates = ['/alunos/buscar?nome=a', '/professores?nome=a', '/materia?nome=a', '/turma?nome=a'];
for (const p of searchCandidates) {
  const r = await req(`${BASE}${p}`);
  report.searchTests.push({ path: p, status: r.status, ok: r.status >= 200 && r.status < 500, sample: r.text.slice(0, 120) });
}

for (const mod of modules) {
  if (['media', 'historico_escolar', 'impressao_boletim', 'notas', 'professores'].includes(mod)) {
    report.crudTests.push({ module: mod, skipped: true, reason: 'Modulo sem fluxo CRUD completo por formulario /novo' });
    continue;
  }

  const newForm = await req(`${BASE}/${mod}/novo`);
  if (!(newForm.status >= 200 && newForm.status < 300) || !newForm.text.includes('<form')) {
    report.crudTests.push({
      module: mod,
      create: { attempted: false, status: newForm.status },
      skipped: true,
      reason: 'Formulario de criacao indisponivel ou sem permissao'
    });
    continue;
  }

  const fields = parseFormFields(newForm.text);
  const payloadObj = {};
  for (const f of fields) payloadObj[f.name] = valueForField(f.name, f.type, 'create');

  const createBody = new URLSearchParams(payloadObj).toString();
  const createRes = await req(`${BASE}/${mod}/novo`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: createBody
  });

  let candidateId = null;
  let editGetStatus = null;
  let editPostStatus = null;
  let deleteStatus = null;

  const listing = await req(`${BASE}/${mod}`);
  candidateId = extractEditId(mod, listing.text);

  if (candidateId) {
    const editForm = await req(`${BASE}/${mod}/${candidateId}/editar`);
    editGetStatus = editForm.status;

    if (editForm.status >= 200 && editForm.status < 300 && editForm.text.includes('<form')) {
      const editFields = parseFormFields(editForm.text);
      const editPayload = {};
      for (const f of editFields) editPayload[f.name] = valueForField(f.name, f.type, 'edit');

      const editBody = new URLSearchParams(editPayload).toString();
      const editRes = await req(`${BASE}/${mod}/${candidateId}/editar`, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: editBody
      });
      editPostStatus = editRes.status;
    }

    const delRes = await req(`${BASE}/${mod}/${candidateId}/excluir`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: ''
    });
    deleteStatus = delRes.status;
  }

  report.crudTests.push({
    module: mod,
    create: { attempted: true, status: createRes.status, location: createRes.headers.get('location') || null },
    edit: { id: candidateId, getStatus: editGetStatus, postStatus: editPostStatus },
    delete: { id: candidateId, status: deleteStatus }
  });
}

const alunosNew = await req(`${BASE}/alunos/novo`);
const hasFileCreate = /type=["']file["']/i.test(alunosNew.text);
let hasFileEdit = false;
const alunosList = await req(`${BASE}/alunos`);
const alunoId = extractEditId('alunos', alunosList.text);
if (alunoId) {
  const alunosEdit = await req(`${BASE}/alunos/${alunoId}/editar`);
  hasFileEdit = /type=["']file["']/i.test(alunosEdit.text);
}

report.uploadPhotoTest = {
  createScreenHasFileInput: hasFileCreate,
  editScreenHasFileInput: hasFileEdit,
  status: hasFileCreate && hasFileEdit ? 'pass' : 'fail',
  detail: hasFileCreate && hasFileEdit
    ? 'Campos de upload encontrados em cadastro e edicao.'
    : 'Campos de upload NAO encontrados em cadastro/edicao de alunos.'
};

report.finishedAt = new Date().toISOString();
const outputPath = `/tmp/qa-report-${runId}.json`;
fs.writeFileSync(outputPath, JSON.stringify(report, null, 2));
console.log(outputPath);
