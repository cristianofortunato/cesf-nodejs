const fs = require('fs').promises;
const path = require('path');
const schema = require('../generated/schema.json');

const ensureDir = async (p) => await fs.mkdir(p, { recursive: true });

function camelCase(name){
  return name.replace(/_([a-z])/g, g => g[1].toUpperCase());
}

function permKey(table, action){
  return `${table.toLowerCase()}_${action}`;
}

async function writeController(table, info){
  const file = path.join('controllers', `${table}.js`);
  const pk = info.primaryKey || info.columns[0].COLUMN_NAME;
  const cols = info.columns.map(c => c.COLUMN_NAME);
  const insertCols = info.columns
    .filter(c => !String(c.EXTRA || '').includes('auto_increment'))
    .map(c => c.COLUMN_NAME);
  const updateCols = info.columns
    .filter(c => c.COLUMN_NAME !== pk && !String(c.EXTRA || '').includes('auto_increment'))
    .map(c => c.COLUMN_NAME);

  const content = `const pool = require('../config/db');
const queries = require('../generated/queries/${table}');

module.exports = {
  list: async (req, res) => {
    const [rows] = await pool.query('SELECT * FROM ?? LIMIT 200', [queries.table]);
    res.render('${table}/index', { ${table.toLowerCase()}: rows, user: req.session.user });
  },
  newForm: (req, res) => {
    res.render('${table}/form', { item: {}, user: req.session.user });
  },
  create: async (req, res) => {
    // montar valores na ordem das colunas (exceto auto_increment)
    const vals = [${insertCols.map(c=>`req.body['${c}']`).join(', ')}];
    await pool.query(queries.insert, vals);
    res.redirect('/${table}');
  },
  view: async (req, res) => {
    const [rows] = await pool.query(queries.selectById, [req.params.id]);
    res.render('${table}/view', { item: rows[0], user: req.session.user });
  },
  editForm: async (req, res) => {
    const [rows] = await pool.query(queries.selectById, [req.params.id]);
    res.render('${table}/form', { item: rows[0], user: req.session.user });
  },
  update: async (req, res) => {
    const vals = [${updateCols.map(c=>`req.body['${c}']`).join(', ')} , req.params.id];
    await pool.query(queries.update, vals);
    res.redirect('/${table}');
  },
  remove: async (req, res) => {
    await pool.query(queries.delete, [req.params.id]);
    res.redirect('/${table}');
  }
};
`;
  await fs.writeFile(file, content, 'utf8');
}

async function writeRoute(table, info){
  const file = path.join('routes', `${table}.js`);
  const content = `const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/${table}');
const ensureAuth = require('../middleware/auth');
const checkPermission = require('../middleware/permission');

router.get('/', ensureAuth, checkPermission('${permKey(table, 'view')}'), ctrl.list);
router.get('/novo', ensureAuth, checkPermission('${permKey(table, 'create')}'), ctrl.newForm);
router.post('/novo', ensureAuth, checkPermission('${permKey(table, 'create')}'), ctrl.create);
router.get('/:id', ensureAuth, checkPermission('${permKey(table, 'view')}'), ctrl.view);
router.get('/:id/editar', ensureAuth, checkPermission('${permKey(table, 'edit')}'), ctrl.editForm);
router.post('/:id/editar', ensureAuth, checkPermission('${permKey(table, 'edit')}'), ctrl.update);
router.post('/:id/excluir', ensureAuth, checkPermission('${permKey(table, 'delete')}'), ctrl.remove);

module.exports = router;
`;
  await fs.writeFile(file, content, 'utf8');
}

async function writeViews(table, info){
  const dir = path.join('views', table);
  await ensureDir(dir);
  const cols = info.columns.map(c => c.COLUMN_NAME);
  const pk = info.primaryKey || info.columns[0].COLUMN_NAME;
  const formCols = info.columns
    .filter(c => !String(c.EXTRA || '').includes('auto_increment'))
    .map(c => c.COLUMN_NAME);

  const tCamel = camelCase(table);
  const tPascal = tCamel.charAt(0).toUpperCase() + tCamel.slice(1);
  const tKebab = table.replace(/_/g, '-');

  const index = `<%- include('../layout', { title: '${table}', user: user, body: '' }) %>
<section>
  <h2>${table}</h2>
  <a class="btn primary" href="/${table}/novo"><i class="fa-solid fa-plus"></i> Novo</a>
  <div class="table-wrap">
    <table class="table">
      <thead><tr>${cols.map(c=>`<th>${c}</th>`).join('')}<th>Ações</th></tr></thead>
      <tbody>
        <% ${table.toLowerCase()}.forEach(r => { %>
          <tr>
            ${cols.map(c=>`<td><%= r['${c}'] %></td>`).join('\n            ')}
            <td>
              <div class="action-group">
                <a class="btn action-btn" href="/${table}/<%= r['${pk}'] %>"><i class="fa-solid fa-eye"></i> Visualizar</a>
                <a class="btn action-btn" href="/${table}/<%= r['${pk}'] %>/editar"><i class="fa-solid fa-pen-to-square"></i> Editar</a>
                <button class="btn danger action-btn btn-excluir-${tKebab}" type="button" data-id="<%= r['${pk}'] %>"><i class="fa-solid fa-trash"></i> Excluir</button>
              </div>
            </td>
          </tr>
        <% }) %>
      </tbody>
    </table>
  </div>
</section>

<div id="${tCamel}DeleteModal" class="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="${tCamel}DeleteModalTitle" hidden>
  <div class="modal-card" style="max-width:520px;">
    <button id="btnFechar${tPascal}DeleteModal" class="modal-close" type="button" aria-label="Fechar confirmação de exclusão">
      <i class="fa-solid fa-xmark"></i>
    </button>
    <h3 id="${tCamel}DeleteModalTitle">Confirmar exclusão</h3>
    <p>Tem certeza que deseja excluir este registro?</p>
    <form id="${tCamel}DeleteForm" method="post" action="/${table}/0/excluir" class="action-group" style="margin-top:14px;">
      <button class="btn danger action-btn" type="submit"><i class="fa-solid fa-trash"></i> Excluir</button>
      <button id="btnCancelar${tPascal}DeleteModal" class="btn action-btn" type="button">Cancelar</button>
    </form>
  </div>
</div>

<script>
  const ${tCamel}DeleteModal = document.getElementById('${tCamel}DeleteModal');
  const ${tCamel}DeleteForm = document.getElementById('${tCamel}DeleteForm');
  const btnFechar${tPascal}DeleteModal = document.getElementById('btnFechar${tPascal}DeleteModal');
  const btnCancelar${tPascal}DeleteModal = document.getElementById('btnCancelar${tPascal}DeleteModal');

  function open${tPascal}DeleteModal(id) {
    ${tCamel}DeleteForm.action = \`/${table}/\${id}/excluir\`;
    ${tCamel}DeleteModal.hidden = false;
  }

  function close${tPascal}DeleteModal() {
    ${tCamel}DeleteModal.hidden = true;
  }

  document.addEventListener('click', (event) => {
    const btn = event.target.closest('.btn-excluir-${tKebab}');
    if (btn && btn.dataset.id) open${tPascal}DeleteModal(btn.dataset.id);
  });

  btnFechar${tPascal}DeleteModal.addEventListener('click', close${tPascal}DeleteModal);
  btnCancelar${tPascal}DeleteModal.addEventListener('click', close${tPascal}DeleteModal);

  ${tCamel}DeleteModal.addEventListener('click', (event) => {
    if (event.target === ${tCamel}DeleteModal) close${tPascal}DeleteModal();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !${tCamel}DeleteModal.hidden) close${tPascal}DeleteModal();
  });
</script>

<%- include('../layout_end') %>
`;

  const form = `<%- include('../layout', { title: item && item['${pk}'] ? 'Editar ${table}' : 'Novo ${table}', user: user, body: '' }) %>
<section class="card">
  <h2><%= item && item['${pk}'] ? 'Editar' : 'Novo' %> ${table}</h2>
  <form method="post" action="<%= item && item['${pk}'] ? '/${table}/' + item['${pk}'] + '/editar' : '/${table}/novo' %>">
    ${formCols.map(c=>`<label>${c}<input name="${c}" value="<%= item ? item['${c}'] : '' %>" /></label>`).join('\n    ')}
    <button class="btn primary" type="submit"><i class="fa-solid fa-floppy-disk"></i> Salvar</button>
    <a class="btn" href="/${table}">Cancelar</a>
  </form>
</section>
`;

  const view = `<%- include('../layout', { title: 'Visualizar ${table}', user: user, body: '' }) %>
<section class="card">
  <h2>${table}</h2>
  <% if (item) { %>
    ${cols.map(c=>`<p><strong>${c}:</strong> <%= item['${c}'] %></p>`).join('\n    ')}
  <% } else { %>
    <p>Registro não encontrado.</p>
  <% } %>
  <a class="btn" href="/${table}">Voltar</a>
</section>
`;

  await fs.writeFile(path.join(dir, 'index.ejs'), index, 'utf8');
  await fs.writeFile(path.join(dir, 'form.ejs'), form, 'utf8');
  await fs.writeFile(path.join(dir, 'view.ejs'), view, 'utf8');
}

async function run(){
  await ensureDir('controllers');
  await ensureDir('routes');
  await ensureDir('views');

  for(const table of Object.keys(schema)){
    const info = schema[table];
    await writeController(table, info);
    await writeRoute(table, info);
    await writeViews(table, info);
    console.log('Gerado CRUD para', table);
  }

  // atualizar index.js para carregar rotas dinamicamente (se ainda não estiver)
  const indexPath = path.join(process.cwd(),'index.js');
  let index = await fs.readFile(indexPath, 'utf8');
  if(!index.includes("readdirSync(path.join(__dirname, 'routes')")){
    index = index.replace("// Rotas\nconst authRoutes = require('./routes/auth');\nconst alunosRoutes = require('./routes/alunos');\nconst professoresRoutes = require('./routes/professores');\nconst notasRoutes = require('./routes/notas');\n\napp.use('/', authRoutes);\napp.use('/alunos', alunosRoutes);\napp.use('/professores', professoresRoutes);\napp.use('/notas', notasRoutes);",
`// Rotas\nconst authRoutes = require('./routes/auth');\napp.use('/', authRoutes);\n\n// Carrega rotas automaticamente\nconst fs = require('fs');\nconst path = require('path');\nfs.readdirSync(path.join(__dirname, 'routes')).forEach(file => {\n  if(file === 'auth.js') return;\n  const routePath = './routes/' + file;\n  const route = require(routePath);\n  const mount = '/' + file.replace('.js','');\n  app.use(mount, route);\n});`);
    await fs.writeFile(indexPath, index, 'utf8');
    console.log('index.js atualizado para carregar rotas dinamicamente');
  }

  console.log('Geração concluída. Verifique as pastas controllers/, routes/ e views/.');
}

run().catch(err => { console.error(err); process.exit(1); });
