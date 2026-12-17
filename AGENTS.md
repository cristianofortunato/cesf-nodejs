# AGENTS.md

## Stack
- Runtime: Node.js 18+
- Framework: Express.js
- Template Engine: EJS
- Database: MySQL (mysql2 driver)
- Auth: express-session com bcryptjs
- Observability: Winston + Loki

## Comandos
- `npm install`: Instala dependências.
- `npm run dev`: Inicia em modo de desenvolvimento.
- `npm start`: Inicia em modo de produção/padrão.

## Variáveis de Ambiente
- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`: Conexão MySQL.
- `SESSION_SECRET`: Chave de criptografia de sessão.
- `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`: Configurações de IA.
- `LOKI_URL`: Endpoint para logs centralizados.

## Regras para Agentes
1. **Arquitetura**: Mantenha a separação entre `controllers` (lógica) e `routes` (endpoints).
2. **Segurança**: Toda nova rota que manipule dados de alunos ou notas deve aplicar o middleware de `permissão`.
3. **Logs**: Utilize `require('./config/logger')` para todo registro de erro ou auditoria; nunca use `console.log` em produção.
4. **Database**: Utilize o pool definido em `config/db.js`. Ao criar novas tabelas, certifique-se de atualizar o esquema e as queries em `generated/queries/`.