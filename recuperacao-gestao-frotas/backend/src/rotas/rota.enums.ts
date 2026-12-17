// PLANEJADA -> EM_ANDAMENTO -> CONCLUIDA
// Só a PLANEJADA pode ir para CANCELADA.
export enum StatusRota {
  PLANEJADA = 'PLANEJADA',
  EM_ANDAMENTO = 'EM_ANDAMENTO',
  CONCLUIDA = 'CONCLUIDA',
  CANCELADA = 'CANCELADA',
}

// rota "aberta" = ainda ocupa o veículo e o motorista
export const STATUS_ABERTOS = [StatusRota.PLANEJADA, StatusRota.EM_ANDAMENTO];
