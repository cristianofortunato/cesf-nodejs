-- Database schema SQL generated from schema.json
-- Auto-generated on: 2026-03-25T02:46:44.902Z
-- Use: mysql -h HOST -u USER -p DATABASE < create_tables.sql

CREATE TABLE IF NOT EXISTS `Bimestre` (
  `cod` INT NOT NULL,
  `descricao` VARCHAR(50),
  `flg_final` INT,
  `ordem` INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `conf_boletim` (
  `cod` INT NOT NULL,
  `ano` INT,
  `cod_controle_nota` INT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `financeiro_config` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `ano` INT NOT NULL,
  `cd_turma` INT NOT NULL,
  `valor_base` DECIMAL(10,2) NOT NULL,
  `ativo` TINYINT(1) NOT NULL DEFAULT 1,
  `observacao` TEXT,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_financeiro_config_ano_turma` (`ano`, `cd_turma`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `financeiro_config_desconto` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `cd_financeiro_config` INT NOT NULL,
  `dia_vencimento` INT NOT NULL,
  `percentual_desconto` DECIMAL(5,2) NOT NULL DEFAULT 0,
  `ativo` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_financeiro_config_dia` (`cd_financeiro_config`, `dia_vencimento`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `financeiro_aluno` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `cd_aluno` INT NOT NULL,
  `ano` INT NOT NULL,
  `desconto_percentual` DECIMAL(5,2) NOT NULL DEFAULT 0,
  `desconto_valor` DECIMAL(10,2) NOT NULL DEFAULT 0,
  `ativo` TINYINT(1) NOT NULL DEFAULT 1,
  `observacao` TEXT,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_financeiro_aluno_ano` (`cd_aluno`, `ano`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `financeiro_cobranca` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `cd_aluno` INT NOT NULL,
  `cd_turma` INT NOT NULL,
  `cd_financeiro_config` INT NOT NULL,
  `ano` INT NOT NULL,
  `mes` INT NOT NULL,
  `valor_base` DECIMAL(10,2) NOT NULL,
  `desconto_percentual_aluno` DECIMAL(5,2) NOT NULL DEFAULT 0,
  `desconto_valor_aluno` DECIMAL(10,2) NOT NULL DEFAULT 0,
  `data_vencimento` DATE NOT NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'aberta',
  `data_pagamento` DATE,
  `valor_pago` DECIMAL(10,2),
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_financeiro_cobranca_competencia` (`cd_aluno`, `ano`, `mes`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `financeiro_pagamento` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `cd_financeiro_cobranca` INT NOT NULL,
  `data_pagamento` DATE NOT NULL,
  `valor_pago` DECIMAL(10,2) NOT NULL,
  `forma_pagamento` VARCHAR(30) NOT NULL,
  `observacao` TEXT,
  `usuario_baixa` INT,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_financeiro_pagamento_cobranca` (`cd_financeiro_cobranca`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `materia` (
  `cd_materia` INT NOT NULL,
  `dsc_materia` VARCHAR(50),
  `ordem` INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `materia_turma` (
  `cod` INT NOT NULL AUTO_INCREMENT,
  `cd_turma` INT,
  `ano` INT,
  `cod_materia` INT,
  `qtd_aula` INT,
  `ordem` INT,
  PRIMARY KEY (`cod`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `nota` (
  `cd_nota` INT NOT NULL AUTO_INCREMENT,
  `cd_aluno` INT,
  `cd_turma` INT,
  `cd_materia` INT,
  `nota` VARCHAR(4),
  `falta` INT,
  `flg_bi` INT,
  `flg_aprovada` INT,
  `ano_nota` INT,
  PRIMARY KEY (`cd_nota`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `nota_periodo` (
  `cd_nota_periodo` INT NOT NULL,
  `ano` INT,
  `flg_bi` INT,
  `dt_inicio` DATETIME,
  `dt_termino` DATETIME
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `provas` (
  `cod` INT NOT NULL,
  `materia` INT,
  `bimestre` INT,
  `descricao` TEXT,
  `cod_professor` INT,
  `ano` INT,
  `caminho` TEXT,
  `turma` INT,
  `data` DATETIME
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `turma` (
  `cd_turma` INT NOT NULL,
  `numero` INT,
  `serie` VARCHAR(30),
  `curso` VARCHAR(50),
  `turno` VARCHAR(10)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `turma_ano` (
  `cod` INT NOT NULL AUTO_INCREMENT,
  `cd_turma` INT,
  `cd_aluno` INT,
  `ano` INT,
  `nr_diario` INT,
  PRIMARY KEY (`cod`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `turma_materia_professor` (
  `cod` INT NOT NULL,
  `cd_turma` INT,
  `cd_usuario` INT,
  `ano` INT,
  `cd_materia` INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `usuario` (
  `cod` INT NOT NULL,
  `nr_matricula` INT,
  `dt_nascimento` DATETIME,
  `nome` VARCHAR(50),
  `senha` VARCHAR(10),
  `perfildousuario` INT,
  `foto` TEXT,
  `sexo` VARCHAR(9),
  `transferido` INT,
  `data_transferencia` DATETIME,
  `nome_pai` VARCHAR(50),
  `cpf_pai` VARCHAR(14),
  `ci_pai` VARCHAR(12),
  `nome_mae` VARCHAR(50),
  `cpf_mae` VARCHAR(14),
  `ci_mae` VARCHAR(12),
  `endereco` VARCHAR(50),
  `bairro` VARCHAR(50),
  `cidade` VARCHAR(50),
  `telefone1` VARCHAR(50),
  `telefone2` VARCHAR(50),
  `email` VARCHAR(50),
  `cep` VARCHAR(8),
  `nascimento` VARCHAR(50),
  `estado_civil` VARCHAR(50),
  `nacionalidade` VARCHAR(50),
  `naturalidade` VARCHAR(50),
  `ctps` VARCHAR(255),
  `ci` VARCHAR(20),
  `formacao` VARCHAR(50),
  `grau_instrucao` VARCHAR(50),
  `cargo` VARCHAR(50),
  `saida` VARCHAR(10),
  `admissao` VARCHAR(10),
  `cpf_responsavel` VARCHAR(14),
  `responsavel` VARCHAR(50),
  `ci_responsavel` VARCHAR(12),
  `prof_responsavel` VARCHAR(50),
  `numero` VARCHAR(10),
  `complemento` VARCHAR(255),
  `raca` VARCHAR(20)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

