// Segunda migration: o banco passa a recusar o mesmo veículo (ou o mesmo
// motorista) em duas rotas abertas no mesmo dia. São índices únicos
// "parciais": só valem para as rotas PLANEJADA e EM_ANDAMENTO, então rota
// concluída ou cancelada não atrapalha planejar outra no mesmo dia.
// Gerada pelo TypeORM (npm run migration:gerar) a partir da rota.entity.ts.

import { MigrationInterface, QueryRunner } from 'typeorm';

export class RotaAbertaUnica1797505823296 implements MigrationInterface {
  name = 'RotaAbertaUnica1797505823296';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_rotas_motorista_dia_aberta" ON "rotas" ("motorista_id", "data") WHERE status IN ('PLANEJADA', 'EM_ANDAMENTO')`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_rotas_veiculo_dia_aberta" ON "rotas" ("veiculo_id", "data") WHERE status IN ('PLANEJADA', 'EM_ANDAMENTO')`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "UQ_rotas_veiculo_dia_aberta"`);
    await queryRunner.query(`DROP INDEX "UQ_rotas_motorista_dia_aberta"`);
  }
}
