# CESF Node.js

Sistema web escolar em Node.js + Express + EJS, com autenticação por sessão e integração com MySQL.

## Visão geral

- Stack: Node.js, Express, EJS, MySQL (`mysql2`), sessão (`express-session`), senha com `bcryptjs`.
- Arquitetura principal:
	- `index.js`: bootstrap da aplicação, sessão, carregamento automático de rotas e dashboard.
	- `config/db.js`: pool de conexões MySQL.
	- `routes/`: endpoints HTTP.
	- `controllers/`: regras de CRUD.
	- `views/`: páginas EJS.
	- `generated/`: schema e queries geradas a partir do banco.
- Todas as páginas (exceto login) exigem usuário autenticado em sessão.

## Requisitos

- Node.js 18+ (recomendado)
- MySQL/MariaDB acessível

## Instalação

```bash
npm install
```

## Configuração

Crie um `.env` com base no `.env.example`:

```bash
cp .env.example .env
```

Variáveis usadas atualmente:

- `DB_HOST` (default no app: `192.168.3.3`)
- `DB_PORT` (default: `3306`)
- `DB_USER` (default: `root`)
- `DB_PASSWORD` (default: `root`)
- `DB_NAME` (default: `escola`)
- `SESSION_SECRET` (default: `secret`)
- `PORT` (default: `3000`)

Observação: os defaults permitem subir o sistema sem `.env`, mas não é recomendado para produção.

## Executar

Desenvolvimento:

```bash
npm run dev
```

Produção/local simples:

```bash
npm start
```

Servidor padrão: `http://localhost:3000`

## Login e autenticação

- Tela de login: `GET /login`
- Logout: `POST /logout`
- Login consulta tabela `usuario`:
	- usuário pode ser `nome` ou `cod`
	- senha é validada por `bcrypt.compare` e, se falhar, por comparação direta (fallback para legados com senha em texto)
- Sessão salva:
	- `id` (`cod`)
	- `username` (`nome`)
	- `foto`
	- `perfildousuario`

## Autorização (perfis)

Middleware de permissão (`middleware/permission.js`):

- `checkPermission('roles:1,9')`: libera apenas perfis listados.
- Sem `roles:`: comportamento padrão exige perfil `9`.

Na prática:

- Várias rotas CRUD geradas usam chaves como `usuario_view`, `usuario_edit` etc., mas hoje essas chaves não são avaliadas de forma granular: cai na regra padrão (perfil `9`).
- Rotas de `alunos` e `professores` já usam `roles:` explicitamente em pontos específicos.

## Rotas e módulos

As rotas são carregadas automaticamente a partir da pasta `routes/` (exceto `auth.js`).

Módulos existentes no projeto:

- `alunos`
- `professores`
- `usuario`
- `turma`
- `turma_ano`
- `materia`
- `materia_turma`
- `turma_materia_professor`
- `nota`
- `nota_periodo`
- `provas`
- `Bimestre`
- `conf_boletim`
- `notas` (relatório)
- `media` (entrega de fotos privadas)

## Arquivos privados e fotos

- Diretório de fotos privadas: `storage/private/fotos`
- Rota protegida: `GET /media/fotos/:fileName`
- Proteções aplicadas:
	- bloqueio de path traversal
	- acesso apenas a arquivo no diretório permitido
	- resposta 404 quando não encontrado

## Dashboard

A home (`/`) exibe dados de matrícula por ano com base em `turma_ano`, trazendo os 3 anos mais recentes e ordenando para exibição.

## Regra de matrícula anual

- Um aluno não pode pertencer a mais de uma turma no mesmo ano em `turma_ano`.
- A API de `turma_ano` valida unicidade por (`cd_aluno`, `ano`) antes de inserir.
- Existe um script de saneamento em `scripts/fix_turma_ano_duplicates.js` para remover duplicidades antigas e criar o índice único no banco.
- Execução recomendada:
	- Conferir sem alterar: `node scripts/fix_turma_ano_duplicates.js`
	- Aplicar limpeza + índice único: `node scripts/fix_turma_ano_duplicates.js --apply`

## Scripts de engenharia de schema/CRUD

Introspecção do banco:

```bash
node scripts/introspect_db.js
```

Gera:

- `generated/schema.json`
- `generated/queries/*.js`

Geração de CRUD (controllers, routes e views):

```bash
node scripts/generate_crud.js
```

Importante:

- Esse script sobrescreve arquivos gerados para as tabelas existentes.
- Revise as diferenças antes de commitar.

## Estrutura resumida

```text
config/           # conexão com banco
controllers/      # regras de CRUD
generated/        # schema e SQL gerados
middleware/       # auth e permissões
public/           # css e estáticos públicos
routes/           # endpoints
scripts/          # introspecção e gerador
storage/private/  # arquivos privados (fotos)
views/            # templates EJS
index.js          # entrada da aplicação
```

## Dependências principais

- `express`
- `ejs`
- `mysql2`
- `express-session`
- `bcryptjs`
- `dotenv`
- `nodemon` (dev)

## Testes

Atualmente não há suíte de testes automatizados configurada.

## Observações operacionais

- O layout principal está em `views/layout.ejs` e fechamento em `views/layout_end.ejs`.
- Existe compatibilidade para sessões antigas sem `foto`: o `index.js` hidrata esse campo consultando `usuario`.
- O projeto contém `node_modules/` no workspace local; se necessário, use `.gitignore` para evitar versionamento acidental.
