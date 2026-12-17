// Migration inicial: cria todas as tabelas do sistema.
// Gerada pelo TypeORM (npm run migration:gerar) a partir das entidades.
// Em produção a API roda as migrations sozinha quando sobe (migrationsRun).
// No SQLite o TypeORM cria a tabela e depois recria com as chaves
// estrangeiras, por isso aparecem as tabelas "temporary_".

import { MigrationInterface, QueryRunner } from 'typeorm';

export class Inicial1797441729921 implements MigrationInterface {
  name = 'Inicial1797441729921';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "centros_distribuicao" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "nome" varchar(100) NOT NULL, "cidade" varchar(100) NOT NULL, "uf" varchar(2) NOT NULL, "endereco" varchar(200), "latitude" real NOT NULL, "longitude" real NOT NULL, "criado_em" datetime NOT NULL DEFAULT (datetime('now')), CONSTRAINT "UQ_bfe5ee6a3c141d35e51e101fab0" UNIQUE ("nome"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "veiculos" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "placa" varchar(7) NOT NULL, "marca" varchar(60) NOT NULL, "modelo" varchar(60) NOT NULL, "ano" integer NOT NULL, "tipo" varchar CHECK( "tipo" IN ('MOTO','CARRO','VAN','CAMINHAO','CARRETA') ) NOT NULL, "categoria_exigida" varchar(1) NOT NULL, "capacidade_kg" integer, "km_atual" integer NOT NULL DEFAULT (0), "situacao" varchar CHECK( "situacao" IN ('DISPONIVEL','EM_ROTA','EM_MANUTENCAO') ) NOT NULL DEFAULT ('DISPONIVEL'), "seguro_validade" date, "licenciamento_validade" date, "ativo" boolean NOT NULL DEFAULT (1), "centro_id" integer NOT NULL, "criado_em" datetime NOT NULL DEFAULT (datetime('now')), "atualizado_em" datetime NOT NULL DEFAULT (datetime('now')), CONSTRAINT "UQ_3c7f2de70c4765a04c070a9f745" UNIQUE ("placa"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "usuarios" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "nome" varchar(120) NOT NULL, "email" varchar(160) NOT NULL, "senha_hash" varchar NOT NULL, "papel" varchar CHECK( "papel" IN ('MOTORISTA','OPERADOR','GESTOR','MECANICO','ADMIN') ) NOT NULL, "ativo" boolean NOT NULL DEFAULT (1), "criado_em" datetime NOT NULL DEFAULT (datetime('now')), "atualizado_em" datetime NOT NULL DEFAULT (datetime('now')), CONSTRAINT "UQ_446adfc18b35418aac32ae0b7b5" UNIQUE ("email"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "posicoes" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "veiculo_id" integer NOT NULL, "rota_id" integer, "latitude" real NOT NULL, "longitude" real NOT NULL, "velocidade" real, "registrada_em" datetime NOT NULL DEFAULT (datetime('now')))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_f0bc30ef84076d6076c70ee723" ON "posicoes" ("veiculo_id", "registrada_em") `,
    );
    await queryRunner.query(
      `CREATE TABLE "motoristas" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "usuario_id" integer NOT NULL, "cnh_numero" varchar(11) NOT NULL, "cnh_categoria" varchar(2) NOT NULL, "cnh_validade" date NOT NULL, "telefone" varchar(20), "criado_em" datetime NOT NULL DEFAULT (datetime('now')), "atualizado_em" datetime NOT NULL DEFAULT (datetime('now')), CONSTRAINT "UQ_4e25424d42c91b118a97357ccc9" UNIQUE ("cnh_numero"), CONSTRAINT "REL_3ae139f963788a2d4df1245f23" UNIQUE ("usuario_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "manutencoes" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "veiculo_id" integer NOT NULL, "tipo" varchar CHECK( "tipo" IN ('PREVENTIVA','CORRETIVA') ) NOT NULL, "descricao" varchar(200) NOT NULL, "status" varchar CHECK( "status" IN ('AGENDADA','EM_ANDAMENTO','CONCLUIDA','CANCELADA') ) NOT NULL DEFAULT ('AGENDADA'), "data_prevista" date, "km_previsto" integer, "mecanico_id" integer, "iniciada_em" datetime, "concluida_em" datetime, "custo_total" decimal(10,2) NOT NULL DEFAULT (0), "observacao" varchar(300), "criado_em" datetime NOT NULL DEFAULT (datetime('now')))`,
    );
    await queryRunner.query(
      `CREATE TABLE "servicos" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "manutencao_id" integer NOT NULL, "mecanico_id" integer NOT NULL, "descricao" varchar(200) NOT NULL, "pecas" varchar(300), "custo_pecas" decimal(10,2) NOT NULL DEFAULT (0), "custo_mao_obra" decimal(10,2) NOT NULL DEFAULT (0), "realizado_em" datetime NOT NULL DEFAULT (datetime('now')))`,
    );
    await queryRunner.query(
      `CREATE TABLE "entregas" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "codigo_externo" varchar(40), "destinatario" varchar(120) NOT NULL, "endereco" varchar(200) NOT NULL, "cidade" varchar(100) NOT NULL, "latitude" real NOT NULL, "longitude" real NOT NULL, "peso_kg" integer, "prazo" datetime NOT NULL, "status" varchar CHECK( "status" IN ('PENDENTE','CONCLUIDA','ATRASADA','CANCELADA') ) NOT NULL DEFAULT ('PENDENTE'), "ordem" integer, "rota_id" integer, "finalizada_em" datetime, "motivo_cancelamento" varchar(200), "observacao" varchar(200), "criado_em" datetime NOT NULL DEFAULT (datetime('now')), CONSTRAINT "UQ_64bd145f3d5ed016e52e1a78200" UNIQUE ("codigo_externo"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "rotas" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "descricao" varchar(120), "data" date NOT NULL, "status" varchar CHECK( "status" IN ('PLANEJADA','EM_ANDAMENTO','CONCLUIDA','CANCELADA') ) NOT NULL DEFAULT ('PLANEJADA'), "centro_id" integer NOT NULL, "veiculo_id" integer NOT NULL, "motorista_id" integer NOT NULL, "km_previsto" decimal(8,1) NOT NULL, "km_inicial" integer, "km_final" integer, "iniciada_em" datetime, "concluida_em" datetime, "motivo_cancelamento" varchar(200), "criado_em" datetime NOT NULL DEFAULT (datetime('now')), "atualizado_em" datetime NOT NULL DEFAULT (datetime('now')))`,
    );
    await queryRunner.query(
      `CREATE TABLE "documentos" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "tipo" varchar CHECK( "tipo" IN ('CNH','CRLV','APOLICE_SEGURO','LAUDO','NOTA_FISCAL','OUTRO') ) NOT NULL, "descricao" varchar(150), "validade" date, "nome_original" varchar(200) NOT NULL, "arquivo" varchar(60) NOT NULL, "mimetype" varchar(60) NOT NULL, "tamanho" integer NOT NULL, "veiculo_id" integer, "motorista_id" integer, "enviado_por_id" integer NOT NULL, "criado_em" datetime NOT NULL DEFAULT (datetime('now')))`,
    );
    await queryRunner.query(
      `CREATE TABLE "abastecimentos" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "veiculo_id" integer NOT NULL, "motorista_id" integer NOT NULL, "rota_id" integer NOT NULL, "combustivel" varchar CHECK( "combustivel" IN ('DIESEL','GASOLINA','ETANOL') ) NOT NULL, "litros" decimal(8,2) NOT NULL, "valor_total" decimal(10,2) NOT NULL, "preco_litro" decimal(6,3) NOT NULL, "km_odometro" integer NOT NULL, "posto" varchar(100), "registrado_em" datetime NOT NULL DEFAULT (datetime('now')))`,
    );
    await queryRunner.query(
      `CREATE TABLE "temporary_veiculos" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "placa" varchar(7) NOT NULL, "marca" varchar(60) NOT NULL, "modelo" varchar(60) NOT NULL, "ano" integer NOT NULL, "tipo" varchar CHECK( "tipo" IN ('MOTO','CARRO','VAN','CAMINHAO','CARRETA') ) NOT NULL, "categoria_exigida" varchar(1) NOT NULL, "capacidade_kg" integer, "km_atual" integer NOT NULL DEFAULT (0), "situacao" varchar CHECK( "situacao" IN ('DISPONIVEL','EM_ROTA','EM_MANUTENCAO') ) NOT NULL DEFAULT ('DISPONIVEL'), "seguro_validade" date, "licenciamento_validade" date, "ativo" boolean NOT NULL DEFAULT (1), "centro_id" integer NOT NULL, "criado_em" datetime NOT NULL DEFAULT (datetime('now')), "atualizado_em" datetime NOT NULL DEFAULT (datetime('now')), CONSTRAINT "UQ_3c7f2de70c4765a04c070a9f745" UNIQUE ("placa"), CONSTRAINT "FK_40a3e63351318c97e53dde4c8d8" FOREIGN KEY ("centro_id") REFERENCES "centros_distribuicao" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION)`,
    );
    await queryRunner.query(
      `INSERT INTO "temporary_veiculos"("id", "placa", "marca", "modelo", "ano", "tipo", "categoria_exigida", "capacidade_kg", "km_atual", "situacao", "seguro_validade", "licenciamento_validade", "ativo", "centro_id", "criado_em", "atualizado_em") SELECT "id", "placa", "marca", "modelo", "ano", "tipo", "categoria_exigida", "capacidade_kg", "km_atual", "situacao", "seguro_validade", "licenciamento_validade", "ativo", "centro_id", "criado_em", "atualizado_em" FROM "veiculos"`,
    );
    await queryRunner.query(`DROP TABLE "veiculos"`);
    await queryRunner.query(
      `ALTER TABLE "temporary_veiculos" RENAME TO "veiculos"`,
    );
    await queryRunner.query(`DROP INDEX "IDX_f0bc30ef84076d6076c70ee723"`);
    await queryRunner.query(
      `CREATE TABLE "temporary_posicoes" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "veiculo_id" integer NOT NULL, "rota_id" integer, "latitude" real NOT NULL, "longitude" real NOT NULL, "velocidade" real, "registrada_em" datetime NOT NULL DEFAULT (datetime('now')), CONSTRAINT "FK_560463902aff37c729f7098253b" FOREIGN KEY ("veiculo_id") REFERENCES "veiculos" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION)`,
    );
    await queryRunner.query(
      `INSERT INTO "temporary_posicoes"("id", "veiculo_id", "rota_id", "latitude", "longitude", "velocidade", "registrada_em") SELECT "id", "veiculo_id", "rota_id", "latitude", "longitude", "velocidade", "registrada_em" FROM "posicoes"`,
    );
    await queryRunner.query(`DROP TABLE "posicoes"`);
    await queryRunner.query(
      `ALTER TABLE "temporary_posicoes" RENAME TO "posicoes"`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_f0bc30ef84076d6076c70ee723" ON "posicoes" ("veiculo_id", "registrada_em") `,
    );
    await queryRunner.query(
      `CREATE TABLE "temporary_motoristas" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "usuario_id" integer NOT NULL, "cnh_numero" varchar(11) NOT NULL, "cnh_categoria" varchar(2) NOT NULL, "cnh_validade" date NOT NULL, "telefone" varchar(20), "criado_em" datetime NOT NULL DEFAULT (datetime('now')), "atualizado_em" datetime NOT NULL DEFAULT (datetime('now')), CONSTRAINT "UQ_4e25424d42c91b118a97357ccc9" UNIQUE ("cnh_numero"), CONSTRAINT "REL_3ae139f963788a2d4df1245f23" UNIQUE ("usuario_id"), CONSTRAINT "FK_3ae139f963788a2d4df1245f23e" FOREIGN KEY ("usuario_id") REFERENCES "usuarios" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION)`,
    );
    await queryRunner.query(
      `INSERT INTO "temporary_motoristas"("id", "usuario_id", "cnh_numero", "cnh_categoria", "cnh_validade", "telefone", "criado_em", "atualizado_em") SELECT "id", "usuario_id", "cnh_numero", "cnh_categoria", "cnh_validade", "telefone", "criado_em", "atualizado_em" FROM "motoristas"`,
    );
    await queryRunner.query(`DROP TABLE "motoristas"`);
    await queryRunner.query(
      `ALTER TABLE "temporary_motoristas" RENAME TO "motoristas"`,
    );
    await queryRunner.query(
      `CREATE TABLE "temporary_manutencoes" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "veiculo_id" integer NOT NULL, "tipo" varchar CHECK( "tipo" IN ('PREVENTIVA','CORRETIVA') ) NOT NULL, "descricao" varchar(200) NOT NULL, "status" varchar CHECK( "status" IN ('AGENDADA','EM_ANDAMENTO','CONCLUIDA','CANCELADA') ) NOT NULL DEFAULT ('AGENDADA'), "data_prevista" date, "km_previsto" integer, "mecanico_id" integer, "iniciada_em" datetime, "concluida_em" datetime, "custo_total" decimal(10,2) NOT NULL DEFAULT (0), "observacao" varchar(300), "criado_em" datetime NOT NULL DEFAULT (datetime('now')), CONSTRAINT "FK_134f8fc8126215fccfe453071ca" FOREIGN KEY ("veiculo_id") REFERENCES "veiculos" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION, CONSTRAINT "FK_f78aef116d3e08aef8c9c40f9ed" FOREIGN KEY ("mecanico_id") REFERENCES "usuarios" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION)`,
    );
    await queryRunner.query(
      `INSERT INTO "temporary_manutencoes"("id", "veiculo_id", "tipo", "descricao", "status", "data_prevista", "km_previsto", "mecanico_id", "iniciada_em", "concluida_em", "custo_total", "observacao", "criado_em") SELECT "id", "veiculo_id", "tipo", "descricao", "status", "data_prevista", "km_previsto", "mecanico_id", "iniciada_em", "concluida_em", "custo_total", "observacao", "criado_em" FROM "manutencoes"`,
    );
    await queryRunner.query(`DROP TABLE "manutencoes"`);
    await queryRunner.query(
      `ALTER TABLE "temporary_manutencoes" RENAME TO "manutencoes"`,
    );
    await queryRunner.query(
      `CREATE TABLE "temporary_servicos" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "manutencao_id" integer NOT NULL, "mecanico_id" integer NOT NULL, "descricao" varchar(200) NOT NULL, "pecas" varchar(300), "custo_pecas" decimal(10,2) NOT NULL DEFAULT (0), "custo_mao_obra" decimal(10,2) NOT NULL DEFAULT (0), "realizado_em" datetime NOT NULL DEFAULT (datetime('now')), CONSTRAINT "FK_1f1f80d5cedbfa4a5d8d5f4d366" FOREIGN KEY ("manutencao_id") REFERENCES "manutencoes" ("id") ON DELETE CASCADE ON UPDATE NO ACTION, CONSTRAINT "FK_e43cefca394d315d39e87e64304" FOREIGN KEY ("mecanico_id") REFERENCES "usuarios" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION)`,
    );
    await queryRunner.query(
      `INSERT INTO "temporary_servicos"("id", "manutencao_id", "mecanico_id", "descricao", "pecas", "custo_pecas", "custo_mao_obra", "realizado_em") SELECT "id", "manutencao_id", "mecanico_id", "descricao", "pecas", "custo_pecas", "custo_mao_obra", "realizado_em" FROM "servicos"`,
    );
    await queryRunner.query(`DROP TABLE "servicos"`);
    await queryRunner.query(
      `ALTER TABLE "temporary_servicos" RENAME TO "servicos"`,
    );
    await queryRunner.query(
      `CREATE TABLE "temporary_entregas" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "codigo_externo" varchar(40), "destinatario" varchar(120) NOT NULL, "endereco" varchar(200) NOT NULL, "cidade" varchar(100) NOT NULL, "latitude" real NOT NULL, "longitude" real NOT NULL, "peso_kg" integer, "prazo" datetime NOT NULL, "status" varchar CHECK( "status" IN ('PENDENTE','CONCLUIDA','ATRASADA','CANCELADA') ) NOT NULL DEFAULT ('PENDENTE'), "ordem" integer, "rota_id" integer, "finalizada_em" datetime, "motivo_cancelamento" varchar(200), "observacao" varchar(200), "criado_em" datetime NOT NULL DEFAULT (datetime('now')), CONSTRAINT "UQ_64bd145f3d5ed016e52e1a78200" UNIQUE ("codigo_externo"), CONSTRAINT "FK_ec8a5094c3e5b871404a0855814" FOREIGN KEY ("rota_id") REFERENCES "rotas" ("id") ON DELETE SET NULL ON UPDATE NO ACTION)`,
    );
    await queryRunner.query(
      `INSERT INTO "temporary_entregas"("id", "codigo_externo", "destinatario", "endereco", "cidade", "latitude", "longitude", "peso_kg", "prazo", "status", "ordem", "rota_id", "finalizada_em", "motivo_cancelamento", "observacao", "criado_em") SELECT "id", "codigo_externo", "destinatario", "endereco", "cidade", "latitude", "longitude", "peso_kg", "prazo", "status", "ordem", "rota_id", "finalizada_em", "motivo_cancelamento", "observacao", "criado_em" FROM "entregas"`,
    );
    await queryRunner.query(`DROP TABLE "entregas"`);
    await queryRunner.query(
      `ALTER TABLE "temporary_entregas" RENAME TO "entregas"`,
    );
    await queryRunner.query(
      `CREATE TABLE "temporary_rotas" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "descricao" varchar(120), "data" date NOT NULL, "status" varchar CHECK( "status" IN ('PLANEJADA','EM_ANDAMENTO','CONCLUIDA','CANCELADA') ) NOT NULL DEFAULT ('PLANEJADA'), "centro_id" integer NOT NULL, "veiculo_id" integer NOT NULL, "motorista_id" integer NOT NULL, "km_previsto" decimal(8,1) NOT NULL, "km_inicial" integer, "km_final" integer, "iniciada_em" datetime, "concluida_em" datetime, "motivo_cancelamento" varchar(200), "criado_em" datetime NOT NULL DEFAULT (datetime('now')), "atualizado_em" datetime NOT NULL DEFAULT (datetime('now')), CONSTRAINT "FK_59a3c20c9bd0d07c5b636df7614" FOREIGN KEY ("centro_id") REFERENCES "centros_distribuicao" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION, CONSTRAINT "FK_e62e41a5920b347f4fdc810c5b6" FOREIGN KEY ("veiculo_id") REFERENCES "veiculos" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION, CONSTRAINT "FK_fb4668108c0d4c280876bcb585e" FOREIGN KEY ("motorista_id") REFERENCES "motoristas" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION)`,
    );
    await queryRunner.query(
      `INSERT INTO "temporary_rotas"("id", "descricao", "data", "status", "centro_id", "veiculo_id", "motorista_id", "km_previsto", "km_inicial", "km_final", "iniciada_em", "concluida_em", "motivo_cancelamento", "criado_em", "atualizado_em") SELECT "id", "descricao", "data", "status", "centro_id", "veiculo_id", "motorista_id", "km_previsto", "km_inicial", "km_final", "iniciada_em", "concluida_em", "motivo_cancelamento", "criado_em", "atualizado_em" FROM "rotas"`,
    );
    await queryRunner.query(`DROP TABLE "rotas"`);
    await queryRunner.query(`ALTER TABLE "temporary_rotas" RENAME TO "rotas"`);
    await queryRunner.query(
      `CREATE TABLE "temporary_documentos" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "tipo" varchar CHECK( "tipo" IN ('CNH','CRLV','APOLICE_SEGURO','LAUDO','NOTA_FISCAL','OUTRO') ) NOT NULL, "descricao" varchar(150), "validade" date, "nome_original" varchar(200) NOT NULL, "arquivo" varchar(60) NOT NULL, "mimetype" varchar(60) NOT NULL, "tamanho" integer NOT NULL, "veiculo_id" integer, "motorista_id" integer, "enviado_por_id" integer NOT NULL, "criado_em" datetime NOT NULL DEFAULT (datetime('now')), CONSTRAINT "FK_3c1e95c5984c268e29d3da81dd9" FOREIGN KEY ("veiculo_id") REFERENCES "veiculos" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION, CONSTRAINT "FK_d03ad9296d27d776cca3a2c8976" FOREIGN KEY ("motorista_id") REFERENCES "motoristas" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION, CONSTRAINT "FK_f2460c1577271942262bc9e6f01" FOREIGN KEY ("enviado_por_id") REFERENCES "usuarios" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION)`,
    );
    await queryRunner.query(
      `INSERT INTO "temporary_documentos"("id", "tipo", "descricao", "validade", "nome_original", "arquivo", "mimetype", "tamanho", "veiculo_id", "motorista_id", "enviado_por_id", "criado_em") SELECT "id", "tipo", "descricao", "validade", "nome_original", "arquivo", "mimetype", "tamanho", "veiculo_id", "motorista_id", "enviado_por_id", "criado_em" FROM "documentos"`,
    );
    await queryRunner.query(`DROP TABLE "documentos"`);
    await queryRunner.query(
      `ALTER TABLE "temporary_documentos" RENAME TO "documentos"`,
    );
    await queryRunner.query(
      `CREATE TABLE "temporary_abastecimentos" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "veiculo_id" integer NOT NULL, "motorista_id" integer NOT NULL, "rota_id" integer NOT NULL, "combustivel" varchar CHECK( "combustivel" IN ('DIESEL','GASOLINA','ETANOL') ) NOT NULL, "litros" decimal(8,2) NOT NULL, "valor_total" decimal(10,2) NOT NULL, "preco_litro" decimal(6,3) NOT NULL, "km_odometro" integer NOT NULL, "posto" varchar(100), "registrado_em" datetime NOT NULL DEFAULT (datetime('now')), CONSTRAINT "FK_f77219d1b487f3ac6844148a7e1" FOREIGN KEY ("veiculo_id") REFERENCES "veiculos" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION, CONSTRAINT "FK_9da2f12b07ab129ad57d5541371" FOREIGN KEY ("motorista_id") REFERENCES "motoristas" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION, CONSTRAINT "FK_a5ebb7f2b0ea4af534763dc795e" FOREIGN KEY ("rota_id") REFERENCES "rotas" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION)`,
    );
    await queryRunner.query(
      `INSERT INTO "temporary_abastecimentos"("id", "veiculo_id", "motorista_id", "rota_id", "combustivel", "litros", "valor_total", "preco_litro", "km_odometro", "posto", "registrado_em") SELECT "id", "veiculo_id", "motorista_id", "rota_id", "combustivel", "litros", "valor_total", "preco_litro", "km_odometro", "posto", "registrado_em" FROM "abastecimentos"`,
    );
    await queryRunner.query(`DROP TABLE "abastecimentos"`);
    await queryRunner.query(
      `ALTER TABLE "temporary_abastecimentos" RENAME TO "abastecimentos"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "abastecimentos" RENAME TO "temporary_abastecimentos"`,
    );
    await queryRunner.query(
      `CREATE TABLE "abastecimentos" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "veiculo_id" integer NOT NULL, "motorista_id" integer NOT NULL, "rota_id" integer NOT NULL, "combustivel" varchar CHECK( "combustivel" IN ('DIESEL','GASOLINA','ETANOL') ) NOT NULL, "litros" decimal(8,2) NOT NULL, "valor_total" decimal(10,2) NOT NULL, "preco_litro" decimal(6,3) NOT NULL, "km_odometro" integer NOT NULL, "posto" varchar(100), "registrado_em" datetime NOT NULL DEFAULT (datetime('now')))`,
    );
    await queryRunner.query(
      `INSERT INTO "abastecimentos"("id", "veiculo_id", "motorista_id", "rota_id", "combustivel", "litros", "valor_total", "preco_litro", "km_odometro", "posto", "registrado_em") SELECT "id", "veiculo_id", "motorista_id", "rota_id", "combustivel", "litros", "valor_total", "preco_litro", "km_odometro", "posto", "registrado_em" FROM "temporary_abastecimentos"`,
    );
    await queryRunner.query(`DROP TABLE "temporary_abastecimentos"`);
    await queryRunner.query(
      `ALTER TABLE "documentos" RENAME TO "temporary_documentos"`,
    );
    await queryRunner.query(
      `CREATE TABLE "documentos" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "tipo" varchar CHECK( "tipo" IN ('CNH','CRLV','APOLICE_SEGURO','LAUDO','NOTA_FISCAL','OUTRO') ) NOT NULL, "descricao" varchar(150), "validade" date, "nome_original" varchar(200) NOT NULL, "arquivo" varchar(60) NOT NULL, "mimetype" varchar(60) NOT NULL, "tamanho" integer NOT NULL, "veiculo_id" integer, "motorista_id" integer, "enviado_por_id" integer NOT NULL, "criado_em" datetime NOT NULL DEFAULT (datetime('now')))`,
    );
    await queryRunner.query(
      `INSERT INTO "documentos"("id", "tipo", "descricao", "validade", "nome_original", "arquivo", "mimetype", "tamanho", "veiculo_id", "motorista_id", "enviado_por_id", "criado_em") SELECT "id", "tipo", "descricao", "validade", "nome_original", "arquivo", "mimetype", "tamanho", "veiculo_id", "motorista_id", "enviado_por_id", "criado_em" FROM "temporary_documentos"`,
    );
    await queryRunner.query(`DROP TABLE "temporary_documentos"`);
    await queryRunner.query(`ALTER TABLE "rotas" RENAME TO "temporary_rotas"`);
    await queryRunner.query(
      `CREATE TABLE "rotas" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "descricao" varchar(120), "data" date NOT NULL, "status" varchar CHECK( "status" IN ('PLANEJADA','EM_ANDAMENTO','CONCLUIDA','CANCELADA') ) NOT NULL DEFAULT ('PLANEJADA'), "centro_id" integer NOT NULL, "veiculo_id" integer NOT NULL, "motorista_id" integer NOT NULL, "km_previsto" decimal(8,1) NOT NULL, "km_inicial" integer, "km_final" integer, "iniciada_em" datetime, "concluida_em" datetime, "motivo_cancelamento" varchar(200), "criado_em" datetime NOT NULL DEFAULT (datetime('now')), "atualizado_em" datetime NOT NULL DEFAULT (datetime('now')))`,
    );
    await queryRunner.query(
      `INSERT INTO "rotas"("id", "descricao", "data", "status", "centro_id", "veiculo_id", "motorista_id", "km_previsto", "km_inicial", "km_final", "iniciada_em", "concluida_em", "motivo_cancelamento", "criado_em", "atualizado_em") SELECT "id", "descricao", "data", "status", "centro_id", "veiculo_id", "motorista_id", "km_previsto", "km_inicial", "km_final", "iniciada_em", "concluida_em", "motivo_cancelamento", "criado_em", "atualizado_em" FROM "temporary_rotas"`,
    );
    await queryRunner.query(`DROP TABLE "temporary_rotas"`);
    await queryRunner.query(
      `ALTER TABLE "entregas" RENAME TO "temporary_entregas"`,
    );
    await queryRunner.query(
      `CREATE TABLE "entregas" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "codigo_externo" varchar(40), "destinatario" varchar(120) NOT NULL, "endereco" varchar(200) NOT NULL, "cidade" varchar(100) NOT NULL, "latitude" real NOT NULL, "longitude" real NOT NULL, "peso_kg" integer, "prazo" datetime NOT NULL, "status" varchar CHECK( "status" IN ('PENDENTE','CONCLUIDA','ATRASADA','CANCELADA') ) NOT NULL DEFAULT ('PENDENTE'), "ordem" integer, "rota_id" integer, "finalizada_em" datetime, "motivo_cancelamento" varchar(200), "observacao" varchar(200), "criado_em" datetime NOT NULL DEFAULT (datetime('now')), CONSTRAINT "UQ_64bd145f3d5ed016e52e1a78200" UNIQUE ("codigo_externo"))`,
    );
    await queryRunner.query(
      `INSERT INTO "entregas"("id", "codigo_externo", "destinatario", "endereco", "cidade", "latitude", "longitude", "peso_kg", "prazo", "status", "ordem", "rota_id", "finalizada_em", "motivo_cancelamento", "observacao", "criado_em") SELECT "id", "codigo_externo", "destinatario", "endereco", "cidade", "latitude", "longitude", "peso_kg", "prazo", "status", "ordem", "rota_id", "finalizada_em", "motivo_cancelamento", "observacao", "criado_em" FROM "temporary_entregas"`,
    );
    await queryRunner.query(`DROP TABLE "temporary_entregas"`);
    await queryRunner.query(
      `ALTER TABLE "servicos" RENAME TO "temporary_servicos"`,
    );
    await queryRunner.query(
      `CREATE TABLE "servicos" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "manutencao_id" integer NOT NULL, "mecanico_id" integer NOT NULL, "descricao" varchar(200) NOT NULL, "pecas" varchar(300), "custo_pecas" decimal(10,2) NOT NULL DEFAULT (0), "custo_mao_obra" decimal(10,2) NOT NULL DEFAULT (0), "realizado_em" datetime NOT NULL DEFAULT (datetime('now')))`,
    );
    await queryRunner.query(
      `INSERT INTO "servicos"("id", "manutencao_id", "mecanico_id", "descricao", "pecas", "custo_pecas", "custo_mao_obra", "realizado_em") SELECT "id", "manutencao_id", "mecanico_id", "descricao", "pecas", "custo_pecas", "custo_mao_obra", "realizado_em" FROM "temporary_servicos"`,
    );
    await queryRunner.query(`DROP TABLE "temporary_servicos"`);
    await queryRunner.query(
      `ALTER TABLE "manutencoes" RENAME TO "temporary_manutencoes"`,
    );
    await queryRunner.query(
      `CREATE TABLE "manutencoes" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "veiculo_id" integer NOT NULL, "tipo" varchar CHECK( "tipo" IN ('PREVENTIVA','CORRETIVA') ) NOT NULL, "descricao" varchar(200) NOT NULL, "status" varchar CHECK( "status" IN ('AGENDADA','EM_ANDAMENTO','CONCLUIDA','CANCELADA') ) NOT NULL DEFAULT ('AGENDADA'), "data_prevista" date, "km_previsto" integer, "mecanico_id" integer, "iniciada_em" datetime, "concluida_em" datetime, "custo_total" decimal(10,2) NOT NULL DEFAULT (0), "observacao" varchar(300), "criado_em" datetime NOT NULL DEFAULT (datetime('now')))`,
    );
    await queryRunner.query(
      `INSERT INTO "manutencoes"("id", "veiculo_id", "tipo", "descricao", "status", "data_prevista", "km_previsto", "mecanico_id", "iniciada_em", "concluida_em", "custo_total", "observacao", "criado_em") SELECT "id", "veiculo_id", "tipo", "descricao", "status", "data_prevista", "km_previsto", "mecanico_id", "iniciada_em", "concluida_em", "custo_total", "observacao", "criado_em" FROM "temporary_manutencoes"`,
    );
    await queryRunner.query(`DROP TABLE "temporary_manutencoes"`);
    await queryRunner.query(
      `ALTER TABLE "motoristas" RENAME TO "temporary_motoristas"`,
    );
    await queryRunner.query(
      `CREATE TABLE "motoristas" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "usuario_id" integer NOT NULL, "cnh_numero" varchar(11) NOT NULL, "cnh_categoria" varchar(2) NOT NULL, "cnh_validade" date NOT NULL, "telefone" varchar(20), "criado_em" datetime NOT NULL DEFAULT (datetime('now')), "atualizado_em" datetime NOT NULL DEFAULT (datetime('now')), CONSTRAINT "UQ_4e25424d42c91b118a97357ccc9" UNIQUE ("cnh_numero"), CONSTRAINT "REL_3ae139f963788a2d4df1245f23" UNIQUE ("usuario_id"))`,
    );
    await queryRunner.query(
      `INSERT INTO "motoristas"("id", "usuario_id", "cnh_numero", "cnh_categoria", "cnh_validade", "telefone", "criado_em", "atualizado_em") SELECT "id", "usuario_id", "cnh_numero", "cnh_categoria", "cnh_validade", "telefone", "criado_em", "atualizado_em" FROM "temporary_motoristas"`,
    );
    await queryRunner.query(`DROP TABLE "temporary_motoristas"`);
    await queryRunner.query(`DROP INDEX "IDX_f0bc30ef84076d6076c70ee723"`);
    await queryRunner.query(
      `ALTER TABLE "posicoes" RENAME TO "temporary_posicoes"`,
    );
    await queryRunner.query(
      `CREATE TABLE "posicoes" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "veiculo_id" integer NOT NULL, "rota_id" integer, "latitude" real NOT NULL, "longitude" real NOT NULL, "velocidade" real, "registrada_em" datetime NOT NULL DEFAULT (datetime('now')))`,
    );
    await queryRunner.query(
      `INSERT INTO "posicoes"("id", "veiculo_id", "rota_id", "latitude", "longitude", "velocidade", "registrada_em") SELECT "id", "veiculo_id", "rota_id", "latitude", "longitude", "velocidade", "registrada_em" FROM "temporary_posicoes"`,
    );
    await queryRunner.query(`DROP TABLE "temporary_posicoes"`);
    await queryRunner.query(
      `CREATE INDEX "IDX_f0bc30ef84076d6076c70ee723" ON "posicoes" ("veiculo_id", "registrada_em") `,
    );
    await queryRunner.query(
      `ALTER TABLE "veiculos" RENAME TO "temporary_veiculos"`,
    );
    await queryRunner.query(
      `CREATE TABLE "veiculos" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "placa" varchar(7) NOT NULL, "marca" varchar(60) NOT NULL, "modelo" varchar(60) NOT NULL, "ano" integer NOT NULL, "tipo" varchar CHECK( "tipo" IN ('MOTO','CARRO','VAN','CAMINHAO','CARRETA') ) NOT NULL, "categoria_exigida" varchar(1) NOT NULL, "capacidade_kg" integer, "km_atual" integer NOT NULL DEFAULT (0), "situacao" varchar CHECK( "situacao" IN ('DISPONIVEL','EM_ROTA','EM_MANUTENCAO') ) NOT NULL DEFAULT ('DISPONIVEL'), "seguro_validade" date, "licenciamento_validade" date, "ativo" boolean NOT NULL DEFAULT (1), "centro_id" integer NOT NULL, "criado_em" datetime NOT NULL DEFAULT (datetime('now')), "atualizado_em" datetime NOT NULL DEFAULT (datetime('now')), CONSTRAINT "UQ_3c7f2de70c4765a04c070a9f745" UNIQUE ("placa"))`,
    );
    await queryRunner.query(
      `INSERT INTO "veiculos"("id", "placa", "marca", "modelo", "ano", "tipo", "categoria_exigida", "capacidade_kg", "km_atual", "situacao", "seguro_validade", "licenciamento_validade", "ativo", "centro_id", "criado_em", "atualizado_em") SELECT "id", "placa", "marca", "modelo", "ano", "tipo", "categoria_exigida", "capacidade_kg", "km_atual", "situacao", "seguro_validade", "licenciamento_validade", "ativo", "centro_id", "criado_em", "atualizado_em" FROM "temporary_veiculos"`,
    );
    await queryRunner.query(`DROP TABLE "temporary_veiculos"`);
    await queryRunner.query(`DROP TABLE "abastecimentos"`);
    await queryRunner.query(`DROP TABLE "documentos"`);
    await queryRunner.query(`DROP TABLE "rotas"`);
    await queryRunner.query(`DROP TABLE "entregas"`);
    await queryRunner.query(`DROP TABLE "servicos"`);
    await queryRunner.query(`DROP TABLE "manutencoes"`);
    await queryRunner.query(`DROP TABLE "motoristas"`);
    await queryRunner.query(`DROP INDEX "IDX_f0bc30ef84076d6076c70ee723"`);
    await queryRunner.query(`DROP TABLE "posicoes"`);
    await queryRunner.query(`DROP TABLE "usuarios"`);
    await queryRunner.query(`DROP TABLE "veiculos"`);
    await queryRunner.query(`DROP TABLE "centros_distribuicao"`);
  }
}
