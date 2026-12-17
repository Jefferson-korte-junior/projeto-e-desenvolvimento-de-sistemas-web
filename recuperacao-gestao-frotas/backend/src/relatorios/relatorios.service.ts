import { Injectable } from '@nestjs/common';
import { arredondar, porcentagem } from '../comum/utils/valores';
import { Linha, Relatorio, Secao } from './relatorio';
import { RelatoriosRepository } from './relatorios.repository';

interface Periodo {
  de: string;
  ate: string;
}

// SUM sem nenhuma linha volta null no SQL
const n = (valor: number | null | undefined) => Number(valor ?? 0);

// RF12: relatórios operacionais, financeiros e de produtividade.
// O período vale pela data em que as coisas terminaram (rota concluída,
// entrega finalizada, manutenção concluída). No operacional vale o dia
// da rota.
@Injectable()
export class RelatoriosService {
  constructor(private readonly relatoriosRepository: RelatoriosRepository) {}

  // Operacional: uma linha por rota do período
  async operacional(periodo: Periodo): Promise<Relatorio> {
    const rotas = await this.relatoriosRepository.rotasDoPeriodo(
      periodo.de,
      periodo.ate,
    );

    const linhas: Linha[] = rotas.map((rota) => ({
      data: rota.data,
      rota: rota.id,
      status: rota.status,
      veiculo: rota.placa,
      motorista: rota.motorista,
      centro: rota.centro,
      entregas: n(rota.entregas),
      concluidas: n(rota.concluidas),
      atrasadas: n(rota.atrasadas),
      canceladas: n(rota.canceladas),
      pendentes: n(rota.pendentes),
      noPrazo: porcentagem(
        n(rota.concluidas),
        n(rota.concluidas) + n(rota.atrasadas),
      ),
      kmPrevisto: n(rota.kmPrevisto),
      kmRodado: rota.kmRodado,
    }));

    const somar = (campo: string) =>
      linhas.reduce((soma, linha) => soma + n(linha[campo] as number), 0);

    const secao: Secao = {
      titulo: 'Rotas e entregas',
      colunas: [
        { campo: 'data', titulo: 'Data', tipo: 'data' },
        { campo: 'rota', titulo: 'Rota', tipo: 'inteiro' },
        { campo: 'status', titulo: 'Status', tipo: 'texto' },
        { campo: 'veiculo', titulo: 'Veículo', tipo: 'texto' },
        { campo: 'motorista', titulo: 'Motorista', tipo: 'texto' },
        { campo: 'centro', titulo: 'Centro', tipo: 'texto' },
        { campo: 'entregas', titulo: 'Entregas', tipo: 'inteiro' },
        { campo: 'concluidas', titulo: 'Concluídas', tipo: 'inteiro' },
        { campo: 'atrasadas', titulo: 'Atrasadas', tipo: 'inteiro' },
        { campo: 'canceladas', titulo: 'Canceladas', tipo: 'inteiro' },
        { campo: 'pendentes', titulo: 'Pendentes', tipo: 'inteiro' },
        { campo: 'noPrazo', titulo: 'No prazo (%)', tipo: 'porcentagem' },
        { campo: 'kmPrevisto', titulo: 'Km previsto', tipo: 'decimal' },
        { campo: 'kmRodado', titulo: 'Km rodado', tipo: 'inteiro' },
      ],
      linhas,
      totais: {
        rota: linhas.length,
        entregas: somar('entregas'),
        concluidas: somar('concluidas'),
        atrasadas: somar('atrasadas'),
        canceladas: somar('canceladas'),
        pendentes: somar('pendentes'),
        noPrazo: porcentagem(
          somar('concluidas'),
          somar('concluidas') + somar('atrasadas'),
        ),
        kmPrevisto: arredondar(somar('kmPrevisto'), 1),
        kmRodado: somar('kmRodado'),
      },
    };

    return this.montar('Relatório operacional', periodo, [secao]);
  }

  // Financeiro: quanto cada veículo custou (combustível + manutenção)
  async financeiro(periodo: Periodo): Promise<Relatorio> {
    const { de, ate } = periodo;
    const [veiculos, rotas, abastecimentos, manutencoes] = await Promise.all([
      this.relatoriosRepository.veiculos(),
      this.relatoriosRepository.rotasPorVeiculo(de, ate),
      this.relatoriosRepository.abastecimentosPorVeiculo(de, ate),
      this.relatoriosRepository.manutencoesPorVeiculo(de, ate),
    ]);

    const kmDoVeiculo = new Map(rotas.map((r) => [r.veiculoId, n(r.km)]));
    const combustivelDoVeiculo = new Map(
      abastecimentos.map((a) => [a.veiculoId, a]),
    );

    const linhas: Linha[] = [];
    for (const veiculo of veiculos) {
      const km = kmDoVeiculo.get(veiculo.id) ?? 0;
      const combustivel = combustivelDoVeiculo.get(veiculo.id);
      const litros = n(combustivel?.litros);
      const gastoCombustivel = n(combustivel?.valor);

      const doVeiculo = manutencoes.filter((m) => m.veiculoId === veiculo.id);
      const preventiva = doVeiculo
        .filter((m) => m.tipo === 'PREVENTIVA')
        .reduce((soma, m) => soma + n(m.custo), 0);
      const corretiva = doVeiculo
        .filter((m) => m.tipo === 'CORRETIVA')
        .reduce((soma, m) => soma + n(m.custo), 0);

      const total = gastoCombustivel + preventiva + corretiva;

      // veículo desativado e sem gasto no período não entra
      if (!veiculo.ativo && total === 0 && km === 0) continue;

      linhas.push({
        veiculo: veiculo.placa,
        modelo: `${veiculo.marca} ${veiculo.modelo}`,
        km,
        litros: arredondar(litros),
        consumo: litros > 0 ? arredondar(km / litros, 1) : null,
        combustivel: arredondar(gastoCombustivel),
        preventiva: arredondar(preventiva),
        corretiva: arredondar(corretiva),
        total: arredondar(total),
        custoPorKm: km > 0 ? arredondar(total / km) : null,
      });
    }

    const somar = (campo: string) =>
      arredondar(
        linhas.reduce((soma, linha) => soma + n(linha[campo] as number), 0),
      );
    const kmTotal = somar('km');
    const litrosTotal = somar('litros');
    const gastoTotal = somar('total');

    const secao: Secao = {
      titulo: 'Custos por veículo',
      colunas: [
        { campo: 'veiculo', titulo: 'Veículo', tipo: 'texto' },
        { campo: 'modelo', titulo: 'Modelo', tipo: 'texto' },
        { campo: 'km', titulo: 'Km rodado', tipo: 'inteiro' },
        { campo: 'litros', titulo: 'Litros', tipo: 'decimal' },
        { campo: 'consumo', titulo: 'Km por litro', tipo: 'decimal' },
        { campo: 'combustivel', titulo: 'Combustível (R$)', tipo: 'dinheiro' },
        {
          campo: 'preventiva',
          titulo: 'Manutenção preventiva (R$)',
          tipo: 'dinheiro',
        },
        {
          campo: 'corretiva',
          titulo: 'Manutenção corretiva (R$)',
          tipo: 'dinheiro',
        },
        { campo: 'total', titulo: 'Total (R$)', tipo: 'dinheiro' },
        { campo: 'custoPorKm', titulo: 'Custo por km (R$)', tipo: 'dinheiro' },
      ],
      linhas,
      totais: {
        km: kmTotal,
        litros: litrosTotal,
        consumo: litrosTotal > 0 ? arredondar(kmTotal / litrosTotal, 1) : null,
        combustivel: somar('combustivel'),
        preventiva: somar('preventiva'),
        corretiva: somar('corretiva'),
        total: gastoTotal,
        custoPorKm: kmTotal > 0 ? arredondar(gastoTotal / kmTotal) : null,
      },
    };

    return this.montar('Relatório financeiro', periodo, [secao]);
  }

  // Produtividade: o que cada motorista e cada mecânico fez no período
  async produtividade(periodo: Periodo): Promise<Relatorio> {
    const { de, ate } = periodo;
    const [motoristas, rotas, entregas, mecanicos, servicos, manutencoes] =
      await Promise.all([
        this.relatoriosRepository.motoristas(),
        this.relatoriosRepository.rotasPorMotorista(de, ate),
        this.relatoriosRepository.entregasPorMotorista(de, ate),
        this.relatoriosRepository.mecanicos(),
        this.relatoriosRepository.servicosPorMecanico(de, ate),
        this.relatoriosRepository.manutencoesPorMecanico(de, ate),
      ]);

    const linhasMotoristas: Linha[] = motoristas.map((motorista) => {
      const rota = rotas.find((r) => r.motoristaId === motorista.id);
      const contar = (status: string) =>
        n(
          entregas.find(
            (e) => e.motoristaId === motorista.id && e.status === status,
          )?.quantidade,
        );
      const concluidas = contar('CONCLUIDA');
      const atrasadas = contar('ATRASADA');

      return {
        motorista: motorista.nome,
        rotas: n(rota?.rotas),
        km: n(rota?.km),
        concluidas,
        atrasadas,
        canceladas: contar('CANCELADA'),
        noPrazo: porcentagem(concluidas, concluidas + atrasadas),
      };
    });

    const linhasMecanicos: Linha[] = mecanicos.map((mecanico) => {
      const servico = servicos.find((s) => s.mecanicoId === mecanico.id);
      const manutencao = manutencoes.find((m) => m.mecanicoId === mecanico.id);
      return {
        mecanico: mecanico.nome,
        manutencoes: n(manutencao?.quantidade),
        servicos: n(servico?.servicos),
        maoDeObra: arredondar(n(servico?.maoDeObra)),
        pecas: arredondar(n(servico?.pecas)),
      };
    });

    const somar = (linhas: Linha[], campo: string) =>
      arredondar(
        linhas.reduce((soma, linha) => soma + n(linha[campo] as number), 0),
      );

    const motoristasSecao: Secao = {
      titulo: 'Motoristas',
      colunas: [
        { campo: 'motorista', titulo: 'Motorista', tipo: 'texto' },
        { campo: 'rotas', titulo: 'Rotas concluídas', tipo: 'inteiro' },
        { campo: 'km', titulo: 'Km rodado', tipo: 'inteiro' },
        { campo: 'concluidas', titulo: 'Entregas no prazo', tipo: 'inteiro' },
        { campo: 'atrasadas', titulo: 'Entregas atrasadas', tipo: 'inteiro' },
        { campo: 'canceladas', titulo: 'Entregas canceladas', tipo: 'inteiro' },
        { campo: 'noPrazo', titulo: 'No prazo (%)', tipo: 'porcentagem' },
      ],
      linhas: linhasMotoristas,
      totais: {
        rotas: somar(linhasMotoristas, 'rotas'),
        km: somar(linhasMotoristas, 'km'),
        concluidas: somar(linhasMotoristas, 'concluidas'),
        atrasadas: somar(linhasMotoristas, 'atrasadas'),
        canceladas: somar(linhasMotoristas, 'canceladas'),
        noPrazo: porcentagem(
          somar(linhasMotoristas, 'concluidas'),
          somar(linhasMotoristas, 'concluidas') +
            somar(linhasMotoristas, 'atrasadas'),
        ),
      },
    };

    const mecanicosSecao: Secao = {
      titulo: 'Mecânicos',
      colunas: [
        { campo: 'mecanico', titulo: 'Mecânico', tipo: 'texto' },
        {
          campo: 'manutencoes',
          titulo: 'Manutenções concluídas',
          tipo: 'inteiro',
        },
        { campo: 'servicos', titulo: 'Serviços registrados', tipo: 'inteiro' },
        { campo: 'maoDeObra', titulo: 'Mão de obra (R$)', tipo: 'dinheiro' },
        { campo: 'pecas', titulo: 'Peças (R$)', tipo: 'dinheiro' },
      ],
      linhas: linhasMecanicos,
      totais: {
        manutencoes: somar(linhasMecanicos, 'manutencoes'),
        servicos: somar(linhasMecanicos, 'servicos'),
        maoDeObra: somar(linhasMecanicos, 'maoDeObra'),
        pecas: somar(linhasMecanicos, 'pecas'),
      },
    };

    return this.montar('Relatório de produtividade', periodo, [
      motoristasSecao,
      mecanicosSecao,
    ]);
  }

  private montar(titulo: string, periodo: Periodo, secoes: Secao[]): Relatorio {
    return {
      titulo,
      periodo,
      geradoEm: new Date().toISOString(),
      secoes,
    };
  }
}
