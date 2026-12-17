# SPEC.md

## Módulos Principais
- **Autenticação**: Gestão de sessão baseada na tabela `usuario`.
- **Acadêmico**: CRUDs para Turmas, Alunos, Matérias e Professores.
- **Notas**: Sistema complexo de lançamento de notas por turma/bimestre/matéria, com validação de período vigente.
- **Financeiro**: Gestão de cobranças, pagamentos e descontos individuais.
- **IA**: Integração OpenRouter para análise consolidada do perfil do aluno.
- **Relatórios**: Impressão de boletins e mapão escolar.

## Fluxos
- **Login**: `POST /login` -> Sessão validada via `bcrypt`.
- **Lançamento de Notas**: Filtro encadeado (Ano -> Bimestre -> Turma -> Matéria) -> Listagem de alunos -> `POST /nota`.
- **Matrícula**: CRUD de `turma_ano` com validação de unicidade por ano.
- **Logs**: Qualquer erro na aplicação é capturado pelo logger customizado e enviado ao Loki (se configurado).