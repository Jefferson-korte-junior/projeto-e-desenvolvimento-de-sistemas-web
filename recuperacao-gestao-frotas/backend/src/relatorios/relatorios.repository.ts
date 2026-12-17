import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

// Consultas só de leitura para os indicadores (RF11) e os relatórios (RF12).
// Elas juntam várias tabelas, então ficam em SQL puro aqui, num lugar só,
// em vez de espalhar SQL de relatório pelos outros módulos.
//
// As datas e horas ficam em UTC no banco. O date(coluna, 'localtime')
// converte para o dia no fuso do servidor antes de comparar com o período.
@Injectable()
export class RelatoriosRepository {
  constructor(private readonly dataSource: DataSource) {}

  private consultar<T>(sql: string, parametros: unknown[] = []): Promise<T[]> {
    return this.dataSource.query(sql, parametros);
  }

  // ---- situação de agora ----

  async frota() {
    const [linha] = await this.consultar<Record<string, number | null>>(`
      SELECT
        SUM(CASE WHEN ativo = 1 THEN 1 ELSE 0 END) AS ativos,
        SUM(CASE WHEN ativo = 0 THEN 1 ELSE 0 END) AS inativos,
        SUM(CASE WHEN ativo = 1 AND situacao = 'DISPONIVEL' THEN 1 ELSE 0 END) AS disponiveis,
        SUM(CASE WHEN ativo = 1 AND situacao = 'EM_ROTA' THEN 1 ELSE 0 END) AS emRota,
        SUM(CASE WHEN ativo = 1 AND situacao = 'EM_MANUTENCAO' THEN 1 ELSE 0 END) AS emManutencao
      FROM veiculos
    `);
    return linha;
  }

  async entregasAgora(agora: string) {
    const [linha] = await this.consultar<Record<string, number | null>>(
      `
      SELECT
        SUM(CASE WHEN status = 'PENDENTE' THEN 1 ELSE 0 END) AS pendentes,
        SUM(CASE WHEN status = 'PENDENTE' AND rota_id IS NULL THEN 1 ELSE 0 END) AS aDistribuir,
        SUM(CASE WHEN status = 'PENDENTE' AND prazo < ? THEN 1 ELSE 0 END) AS emAtraso
      FROM entregas
    `,
      [agora],
    );
    return linha;
  }

  async rotasAgora() {
    const [linha] = await this.consultar<Record<string, number | null>>(`
      SELECT
        SUM(CASE WHEN status = 'EM_ANDAMENTO' THEN 1 ELSE 0 END) AS emAndamento,
        SUM(CASE WHEN status = 'PLANEJADA' THEN 1 ELSE 0 END) AS planejadas
      FROM rotas
    `);
    return linha;
  }

  async manutencoesAgora() {
    const [linha] = await this.consultar<Record<string, number | null>>(`
      SELECT
        SUM(CASE WHEN status = 'AGENDADA' THEN 1 ELSE 0 END) AS agendadas,
        SUM(CASE WHEN status = 'EM_ANDAMENTO' THEN 1 ELSE 0 END) AS emAndamento
      FROM manutencoes
    `);
    return linha;
  }

  // ---- cadastros (para montar as linhas dos relatórios) ----

  veiculos() {
    return this.consultar<{
      id: number;
      placa: string;
      marca: string;
      modelo: string;
      ativo: number;
    }>('SELECT id, placa, marca, modelo, ativo FROM veiculos ORDER BY placa');
  }

  motoristas() {
    return this.consultar<{ id: number; nome: string }>(`
      SELECT m.id, u.nome
      FROM motoristas m
      JOIN usuarios u ON u.id = m.usuario_id
      ORDER BY u.nome
    `);
  }

  mecanicos() {
    return this.consultar<{ id: number; nome: string }>(
      "SELECT id, nome FROM usuarios WHERE papel = 'MECANICO' ORDER BY nome",
    );
  }

  // ---- movimento no período ----

  // entregas finalizadas por dia e por status
  entregasPorDia(de: string, ate: string) {
    return this.consultar<{ dia: string; status: string; quantidade: number }>(
      `
      SELECT date(finalizada_em, 'localtime') AS dia, status, COUNT(*) AS quantidade
      FROM entregas
      WHERE finalizada_em IS NOT NULL
        AND date(finalizada_em, 'localtime') BETWEEN ? AND ?
      GROUP BY dia, status
      ORDER BY dia
    `,
      [de, ate],
    );
  }

  // rotas concluídas no período e o km que cada veículo rodou nelas
  rotasPorVeiculo(de: string, ate: string) {
    return this.consultar<{ veiculoId: number; rotas: number; km: number }>(
      `
      SELECT veiculo_id AS veiculoId, COUNT(*) AS rotas,
             COALESCE(SUM(km_final - km_inicial), 0) AS km
      FROM rotas
      WHERE status = 'CONCLUIDA'
        AND date(concluida_em, 'localtime') BETWEEN ? AND ?
      GROUP BY veiculo_id
    `,
      [de, ate],
    );
  }

  rotasPorMotorista(de: string, ate: string) {
    return this.consultar<{ motoristaId: number; rotas: number; km: number }>(
      `
      SELECT motorista_id AS motoristaId, COUNT(*) AS rotas,
             COALESCE(SUM(km_final - km_inicial), 0) AS km
      FROM rotas
      WHERE status = 'CONCLUIDA'
        AND date(concluida_em, 'localtime') BETWEEN ? AND ?
      GROUP BY motorista_id
    `,
      [de, ate],
    );
  }

  // entregas finalizadas no período, por motorista da rota e por status
  entregasPorMotorista(de: string, ate: string) {
    return this.consultar<{
      motoristaId: number;
      status: string;
      quantidade: number;
    }>(
      `
      SELECT r.motorista_id AS motoristaId, e.status, COUNT(*) AS quantidade
      FROM entregas e
      JOIN rotas r ON r.id = e.rota_id
      WHERE e.finalizada_em IS NOT NULL
        AND date(e.finalizada_em, 'localtime') BETWEEN ? AND ?
      GROUP BY r.motorista_id, e.status
    `,
      [de, ate],
    );
  }

  abastecimentosPorVeiculo(de: string, ate: string) {
    return this.consultar<{
      veiculoId: number;
      quantidade: number;
      litros: number;
      valor: number;
    }>(
      `
      SELECT veiculo_id AS veiculoId, COUNT(*) AS quantidade,
             SUM(litros) AS litros, SUM(valor_total) AS valor
      FROM abastecimentos
      WHERE date(registrado_em, 'localtime') BETWEEN ? AND ?
      GROUP BY veiculo_id
    `,
      [de, ate],
    );
  }

  // manutenções concluídas no período, por veículo e por tipo
  manutencoesPorVeiculo(de: string, ate: string) {
    return this.consultar<{
      veiculoId: number;
      tipo: string;
      quantidade: number;
      custo: number;
    }>(
      `
      SELECT veiculo_id AS veiculoId, tipo, COUNT(*) AS quantidade,
             SUM(custo_total) AS custo
      FROM manutencoes
      WHERE status = 'CONCLUIDA'
        AND date(concluida_em, 'localtime') BETWEEN ? AND ?
      GROUP BY veiculo_id, tipo
    `,
      [de, ate],
    );
  }

  servicosPorMecanico(de: string, ate: string) {
    return this.consultar<{
      mecanicoId: number;
      servicos: number;
      maoDeObra: number;
      pecas: number;
    }>(
      `
      SELECT mecanico_id AS mecanicoId, COUNT(*) AS servicos,
             SUM(custo_mao_obra) AS maoDeObra, SUM(custo_pecas) AS pecas
      FROM servicos
      WHERE date(realizado_em, 'localtime') BETWEEN ? AND ?
      GROUP BY mecanico_id
    `,
      [de, ate],
    );
  }

  manutencoesPorMecanico(de: string, ate: string) {
    return this.consultar<{ mecanicoId: number; quantidade: number }>(
      `
      SELECT mecanico_id AS mecanicoId, COUNT(*) AS quantidade
      FROM manutencoes
      WHERE status = 'CONCLUIDA'
        AND date(concluida_em, 'localtime') BETWEEN ? AND ?
      GROUP BY mecanico_id
    `,
      [de, ate],
    );
  }

  // uma linha por rota do período, com a contagem das entregas dela
  rotasDoPeriodo(de: string, ate: string) {
    return this.consultar<{
      id: number;
      data: string;
      status: string;
      descricao: string | null;
      placa: string;
      motorista: string;
      centro: string;
      kmPrevisto: number;
      kmRodado: number | null;
      entregas: number;
      concluidas: number;
      atrasadas: number;
      canceladas: number;
      pendentes: number;
    }>(
      `
      SELECT r.id, r.data, r.status, r.descricao, v.placa, u.nome AS motorista,
             c.nome AS centro, r.km_previsto AS kmPrevisto,
             CASE WHEN r.km_final IS NOT NULL THEN r.km_final - r.km_inicial END AS kmRodado,
             COUNT(e.id) AS entregas,
             SUM(CASE WHEN e.status = 'CONCLUIDA' THEN 1 ELSE 0 END) AS concluidas,
             SUM(CASE WHEN e.status = 'ATRASADA' THEN 1 ELSE 0 END) AS atrasadas,
             SUM(CASE WHEN e.status = 'CANCELADA' THEN 1 ELSE 0 END) AS canceladas,
             SUM(CASE WHEN e.status = 'PENDENTE' THEN 1 ELSE 0 END) AS pendentes
      FROM rotas r
      JOIN veiculos v ON v.id = r.veiculo_id
      JOIN motoristas m ON m.id = r.motorista_id
      JOIN usuarios u ON u.id = m.usuario_id
      JOIN centros_distribuicao c ON c.id = r.centro_id
      LEFT JOIN entregas e ON e.rota_id = r.id
      WHERE r.data BETWEEN ? AND ?
      GROUP BY r.id
      ORDER BY r.data, r.id
    `,
      [de, ate],
    );
  }
}
