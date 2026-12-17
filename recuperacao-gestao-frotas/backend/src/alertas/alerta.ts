import { SituacaoValidade } from '../comum/tipos/situacao-validade.enum';

export enum CategoriaAlerta {
  CNH = 'CNH',
  SEGURO = 'SEGURO',
  LICENCIAMENTO = 'LICENCIAMENTO',
  DOCUMENTO = 'DOCUMENTO',
  REVISAO = 'REVISAO',
}

// Um aviso da lista de alertas. Os ids dizem para onde a tela deve levar.
export class Alerta {
  categoria: CategoriaAlerta;
  /** VENCIDA ou VENCE_EM_BREVE */
  situacao: SituacaoValidade;
  /** Ex.: "CNH de Diego Ramos" */
  titulo: string;
  /** Ex.: "Vence em 12 dias (28/12/2026)" */
  detalhe: string;
  validade: string | null;
  diasRestantes: number | null;
  kmRestantes: number | null;
  veiculoId: number | null;
  motoristaId: number | null;
  documentoId: number | null;
  manutencaoId: number | null;
}

export class ListaDeAlertas {
  resumo: { total: number; vencidos: number; venceEmBreve: number };
  itens: Alerta[];
}
