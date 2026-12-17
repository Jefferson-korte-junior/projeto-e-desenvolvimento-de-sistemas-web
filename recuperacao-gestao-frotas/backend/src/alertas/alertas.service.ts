import { Injectable } from '@nestjs/common';
import { SituacaoValidade } from '../comum/tipos/situacao-validade.enum';
import { formatarData, situacaoDaValidade } from '../comum/utils/datas';
import { Documento } from '../documentos/documento.entity';
import { DocumentosService } from '../documentos/documentos.service';
import { Manutencao } from '../manutencoes/manutencao.entity';
import { ManutencoesService } from '../manutencoes/manutencoes.service';
import { MotoristasService } from '../motoristas/motoristas.service';
import { VeiculosService } from '../veiculos/veiculos.service';
import { Alerta, CategoriaAlerta, ListaDeAlertas } from './alerta';

// Revisão por km começa a avisar quando faltam 1000 km
export const KM_DE_AVISO = 1000;

// CNH, CRLV e apólice não entram aqui porque a validade deles já é
// avisada pelo cadastro do motorista e do veículo
const NOME_DO_TIPO: Record<string, string> = {
  LAUDO: 'Laudo',
  NOTA_FISCAL: 'Nota fiscal',
  OUTRO: 'Documento',
};

// "pior" situação primeiro na lista
const PESO: Record<SituacaoValidade, number> = {
  VENCIDA: 0,
  VENCE_EM_BREVE: 1,
  VALIDA: 2,
};

// Regras dos alertas (RF10):
// R1. Avisa o que já venceu e o que vence nos próximos 30 dias: CNH dos
//     motoristas, seguro e licenciamento dos veículos e documentos
//     anexados com validade.
// R2. Revisão preventiva agendada avisa pela data ou pelo km (quando
//     faltam 1000 km ou menos), o que vier primeiro.
// R3. Veículo e motorista desativados não geram alerta.
// R4. Os vencidos aparecem primeiro, depois os que vencem mais cedo.
// Os alertas são calculados na hora da consulta, então nunca ficam
// desatualizados.
@Injectable()
export class AlertasService {
  constructor(
    private readonly motoristasService: MotoristasService,
    private readonly veiculosService: VeiculosService,
    private readonly documentosService: DocumentosService,
    private readonly manutencoesService: ManutencoesService,
  ) {}

  async listar(): Promise<ListaDeAlertas> {
    const [motoristas, veiculos, documentos, revisoes] = await Promise.all([
      this.motoristasService.listarAtivos(),
      this.veiculosService.listarAtivos(),
      this.documentosService.comValidade(),
      this.manutencoesService.preventivasAgendadas(),
    ]);

    const itens: Alerta[] = [];

    for (const motorista of motoristas) {
      this.alertaPorData(itens, {
        categoria: CategoriaAlerta.CNH,
        titulo: `CNH de ${motorista.usuario.nome}`,
        validade: motorista.cnhValidade,
        motoristaId: motorista.id,
      });
    }

    for (const veiculo of veiculos) {
      if (veiculo.seguroValidade) {
        this.alertaPorData(itens, {
          categoria: CategoriaAlerta.SEGURO,
          titulo: `Seguro do veículo ${veiculo.placa}`,
          validade: veiculo.seguroValidade,
          veiculoId: veiculo.id,
        });
      }
      if (veiculo.licenciamentoValidade) {
        this.alertaPorData(itens, {
          categoria: CategoriaAlerta.LICENCIAMENTO,
          titulo: `Licenciamento do veículo ${veiculo.placa}`,
          validade: veiculo.licenciamentoValidade,
          veiculoId: veiculo.id,
        });
      }
    }

    for (const documento of documentos) {
      if (!this.donoAtivo(documento)) continue; // R3
      this.alertaPorData(itens, {
        categoria: CategoriaAlerta.DOCUMENTO,
        titulo: `${documento.descricao ?? NOME_DO_TIPO[documento.tipo]} ${this.donoDoDocumento(documento)}`,
        validade: documento.validade!,
        documentoId: documento.id,
        veiculoId: documento.veiculoId,
        motoristaId: documento.motoristaId,
      });
    }

    for (const revisao of revisoes) {
      if (!revisao.veiculo.ativo) continue; // R3
      this.alertaDeRevisao(itens, revisao);
    }

    // R4
    itens.sort(
      (a, b) =>
        PESO[a.situacao] - PESO[b.situacao] ||
        (a.diasRestantes ?? 0) - (b.diasRestantes ?? 0),
    );

    const vencidos = itens.filter(
      (alerta) => alerta.situacao === SituacaoValidade.VENCIDA,
    ).length;

    return {
      resumo: {
        total: itens.length,
        vencidos,
        venceEmBreve: itens.length - vencidos,
      },
      itens,
    };
  }

  // R1: CNH, seguro, licenciamento e documentos (tudo que vence por data)
  private alertaPorData(
    itens: Alerta[],
    dados: {
      categoria: CategoriaAlerta;
      titulo: string;
      validade: string;
      veiculoId?: number | null;
      motoristaId?: number | null;
      documentoId?: number | null;
    },
  ) {
    const { situacao, diasRestantes } = situacaoDaValidade(dados.validade);
    if (situacao === SituacaoValidade.VALIDA) return;

    itens.push({
      categoria: dados.categoria,
      situacao,
      titulo: dados.titulo,
      detalhe: textoDosDias(diasRestantes, dados.validade),
      validade: dados.validade,
      diasRestantes,
      kmRestantes: null,
      veiculoId: dados.veiculoId ?? null,
      motoristaId: dados.motoristaId ?? null,
      documentoId: dados.documentoId ?? null,
      manutencaoId: null,
    });
  }

  // R2: a revisão vence pela data ou pelo km, o que chegar primeiro
  private alertaDeRevisao(itens: Alerta[], revisao: Manutencao) {
    const situacoes: SituacaoValidade[] = [];
    const detalhes: string[] = [];
    let diasRestantes: number | null = null;
    let kmRestantes: number | null = null;

    if (revisao.dataPrevista) {
      const porData = situacaoDaValidade(revisao.dataPrevista);
      diasRestantes = porData.diasRestantes;
      situacoes.push(porData.situacao);
      detalhes.push(textoDosDias(porData.diasRestantes, revisao.dataPrevista));
    }

    if (revisao.kmPrevisto) {
      kmRestantes = revisao.kmPrevisto - revisao.veiculo.kmAtual;
      const previsto = revisao.kmPrevisto.toLocaleString('pt-BR');
      if (kmRestantes <= 0) {
        situacoes.push(SituacaoValidade.VENCIDA);
        detalhes.push(
          `Passou ${(-kmRestantes).toLocaleString('pt-BR')} km do previsto (${previsto} km)`,
        );
      } else if (kmRestantes <= KM_DE_AVISO) {
        situacoes.push(SituacaoValidade.VENCE_EM_BREVE);
        detalhes.push(
          `Faltam ${kmRestantes.toLocaleString('pt-BR')} km (prevista aos ${previsto} km)`,
        );
      } else {
        situacoes.push(SituacaoValidade.VALIDA);
      }
    }

    // fica com a pior das duas
    const situacao = situacoes.sort((a, b) => PESO[a] - PESO[b])[0];
    if (!situacao || situacao === SituacaoValidade.VALIDA) return;

    itens.push({
      categoria: CategoriaAlerta.REVISAO,
      situacao,
      titulo: `Revisão do veículo ${revisao.veiculo.placa}: ${revisao.descricao}`,
      detalhe: detalhes.join(' e '),
      validade: revisao.dataPrevista,
      diasRestantes,
      kmRestantes,
      veiculoId: revisao.veiculoId,
      motoristaId: null,
      documentoId: null,
      manutencaoId: revisao.id,
    });
  }

  private donoAtivo(documento: Documento): boolean {
    if (documento.veiculo) return documento.veiculo.ativo;
    if (documento.motorista) return documento.motorista.usuario.ativo;
    return false;
  }

  // "Laudo de opacidade da fumaça do veículo RHA1B23" ou
  // "Certificado do curso MOPP de Bruno Lima"
  private donoDoDocumento(documento: Documento): string {
    return documento.veiculo
      ? `do veículo ${documento.veiculo.placa}`
      : `de ${documento.motorista!.usuario.nome}`;
  }
}

// "Venceu há 5 dias (11/12/2026)", "Vence hoje (16/12/2026)" ou
// "Vence em 12 dias (28/12/2026)"
export function textoDosDias(dias: number, validade: string): string {
  const data = formatarData(validade);
  if (dias < 0) {
    return `Venceu há ${-dias} ${-dias === 1 ? 'dia' : 'dias'} (${data})`;
  }
  if (dias === 0) {
    return `Vence hoje (${data})`;
  }
  return `Vence em ${dias} ${dias === 1 ? 'dia' : 'dias'} (${data})`;
}
