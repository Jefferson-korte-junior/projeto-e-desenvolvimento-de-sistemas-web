export enum TipoVeiculo {
  MOTO = 'MOTO',
  CARRO = 'CARRO',
  VAN = 'VAN',
  CAMINHAO = 'CAMINHAO',
  CARRETA = 'CARRETA',
}

// Onde o veículo está agora. Quem muda isso são as rotas
// (iniciar e concluir) e as manutenções (iniciar e concluir).
export enum SituacaoVeiculo {
  DISPONIVEL = 'DISPONIVEL',
  EM_ROTA = 'EM_ROTA',
  EM_MANUTENCAO = 'EM_MANUTENCAO',
}

// Categoria mínima da CNH para dirigir cada tipo de veículo.
// A moto pede A. Carro e van pedem B. Caminhão pede C. Carreta pede E.
export const CATEGORIA_EXIGIDA: Record<TipoVeiculo, string> = {
  MOTO: 'A',
  CARRO: 'B',
  VAN: 'B',
  CAMINHAO: 'C',
  CARRETA: 'E',
};
