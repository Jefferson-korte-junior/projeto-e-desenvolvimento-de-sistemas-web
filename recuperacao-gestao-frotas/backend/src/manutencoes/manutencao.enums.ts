// Preventiva: revisão programada (por data ou por km).
// Corretiva: conserto de algo que quebrou.
export enum TipoManutencao {
  PREVENTIVA = 'PREVENTIVA',
  CORRETIVA = 'CORRETIVA',
}

// AGENDADA -> EM_ANDAMENTO -> CONCLUIDA
// Só a AGENDADA pode ir para CANCELADA.
export enum StatusManutencao {
  AGENDADA = 'AGENDADA',
  EM_ANDAMENTO = 'EM_ANDAMENTO',
  CONCLUIDA = 'CONCLUIDA',
  CANCELADA = 'CANCELADA',
}
