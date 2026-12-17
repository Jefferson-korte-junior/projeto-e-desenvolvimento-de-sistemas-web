import { Injectable } from '@nestjs/common';
import { dataHoraNoBanco, diasDoPeriodo } from '../comum/utils/datas';
import { arredondar, porcentagem } from '../comum/utils/valores';
import { RelatoriosRepository } from './relatorios.repository';

const n = (valor: number | null | undefined) => Number(valor ?? 0);

// RF11: indicadores de desempenho da frota para o painel do gestor.
// "Agora" = situação atual. "No período" = o que terminou entre de e ate.
@Injectable()
export class IndicadoresService {
  constructor(private readonly relatoriosRepository: RelatoriosRepository) {}

  async calcular({ de, ate }: { de: string; ate: string }) {
    const [
      frota,
      entregasAgora,
      rotasAgora,
      manutencoesAgora,
      entregasPorDia,
      rotasPorVeiculo,
      abastecimentos,
      manutencoes,
      veiculos,
    ] = await Promise.all([
      this.relatoriosRepository.frota(),
      this.relatoriosRepository.entregasAgora(dataHoraNoBanco()),
      this.relatoriosRepository.rotasAgora(),
      this.relatoriosRepository.manutencoesAgora(),
      this.relatoriosRepository.entregasPorDia(de, ate),
      this.relatoriosRepository.rotasPorVeiculo(de, ate),
      this.relatoriosRepository.abastecimentosPorVeiculo(de, ate),
      this.relatoriosRepository.manutencoesPorVeiculo(de, ate),
      this.relatoriosRepository.veiculos(),
    ]);

    // ---- frota (agora) ----
    const ativos = n(frota.ativos);
    const emManutencao = n(frota.emManutencao);
    const emRota = n(frota.emRota);

    // ---- entregas (no período) ----
    const somarStatus = (status: string) =>
      entregasPorDia
        .filter((linha) => linha.status === status)
        .reduce((soma, linha) => soma + n(linha.quantidade), 0);
    const concluidas = somarStatus('CONCLUIDA');
    const atrasadas = somarStatus('ATRASADA');
    const canceladas = somarStatus('CANCELADA');

    // ---- rotas, combustível e manutenção (no período) ----
    const kmRodados = rotasPorVeiculo.reduce((soma, r) => soma + n(r.km), 0);
    const litros = abastecimentos.reduce((soma, a) => soma + n(a.litros), 0);
    const gastoCombustivel = abastecimentos.reduce(
      (soma, a) => soma + n(a.valor),
      0,
    );
    const gastoManutencao = manutencoes.reduce(
      (soma, m) => soma + n(m.custo),
      0,
    );
    const contarTipo = (tipo: string) =>
      manutencoes
        .filter((m) => m.tipo === tipo)
        .reduce((soma, m) => soma + n(m.quantidade), 0);
    const custoTotal = gastoCombustivel + gastoManutencao;

    return {
      periodo: { de, ate },
      frota: {
        ativos,
        inativos: n(frota.inativos),
        disponiveis: n(frota.disponiveis),
        emRota,
        emManutencao,
        // % da frota ativa que não está parada na oficina
        disponibilidade: porcentagem(ativos - emManutencao, ativos),
        // % da frota ativa rodando agora
        utilizacao: porcentagem(emRota, ativos),
      },
      entregas: {
        concluidas,
        atrasadas,
        canceladas,
        finalizadas: concluidas + atrasadas + canceladas,
        noPrazo: porcentagem(concluidas, concluidas + atrasadas),
        pendentes: n(entregasAgora.pendentes),
        aDistribuir: n(entregasAgora.aDistribuir),
        emAtraso: n(entregasAgora.emAtraso),
      },
      rotas: {
        concluidas: rotasPorVeiculo.reduce((soma, r) => soma + n(r.rotas), 0),
        kmRodados,
        emAndamento: n(rotasAgora.emAndamento),
        planejadas: n(rotasAgora.planejadas),
      },
      combustivel: {
        abastecimentos: abastecimentos.reduce(
          (soma, a) => soma + n(a.quantidade),
          0,
        ),
        litros: arredondar(litros),
        valor: arredondar(gastoCombustivel),
        precoMedioLitro:
          litros > 0 ? arredondar(gastoCombustivel / litros, 3) : null,
        consumoMedioKmL: litros > 0 ? arredondar(kmRodados / litros, 1) : null,
      },
      manutencao: {
        preventivas: contarTipo('PREVENTIVA'),
        corretivas: contarTipo('CORRETIVA'),
        custo: arredondar(gastoManutencao),
        agendadas: n(manutencoesAgora.agendadas),
        emAndamento: n(manutencoesAgora.emAndamento),
      },
      custos: {
        total: arredondar(custoTotal),
        porKm: kmRodados > 0 ? arredondar(custoTotal / kmRodados) : null,
      },
      graficos: {
        entregasPorDia: this.entregasDiaADia(de, ate, entregasPorDia),
        custoPorVeiculo: this.custoPorVeiculo(
          veiculos,
          abastecimentos,
          manutencoes,
        ),
      },
    };
  }

  // um ponto por dia do período, com zero nos dias sem entrega
  private entregasDiaADia(
    de: string,
    ate: string,
    linhas: { dia: string; status: string; quantidade: number }[],
  ) {
    const contar = (dia: string, status: string) =>
      n(linhas.find((l) => l.dia === dia && l.status === status)?.quantidade);

    return diasDoPeriodo(de, ate).map((dia) => ({
      dia,
      concluidas: contar(dia, 'CONCLUIDA'),
      atrasadas: contar(dia, 'ATRASADA'),
      canceladas: contar(dia, 'CANCELADA'),
    }));
  }

  // só os veículos que gastaram alguma coisa, do mais caro para o mais barato
  private custoPorVeiculo(
    veiculos: { id: number; placa: string }[],
    abastecimentos: { veiculoId: number; valor: number }[],
    manutencoes: { veiculoId: number; custo: number }[],
  ) {
    return veiculos
      .map((veiculo) => {
        const combustivel = abastecimentos
          .filter((a) => a.veiculoId === veiculo.id)
          .reduce((soma, a) => soma + n(a.valor), 0);
        const manutencao = manutencoes
          .filter((m) => m.veiculoId === veiculo.id)
          .reduce((soma, m) => soma + n(m.custo), 0);
        return {
          placa: veiculo.placa,
          combustivel: arredondar(combustivel),
          manutencao: arredondar(manutencao),
          total: arredondar(combustivel + manutencao),
        };
      })
      .filter((item) => item.total > 0)
      .sort((a, b) => b.total - a.total);
  }
}
