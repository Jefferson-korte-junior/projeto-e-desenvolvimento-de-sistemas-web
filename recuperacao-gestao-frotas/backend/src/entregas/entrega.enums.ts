// RF6: a entrega termina concluída (no prazo), atrasada (depois do prazo)
// ou cancelada. Enquanto não termina, fica pendente.
export enum StatusEntrega {
  PENDENTE = 'PENDENTE',
  CONCLUIDA = 'CONCLUIDA',
  ATRASADA = 'ATRASADA',
  CANCELADA = 'CANCELADA',
}
