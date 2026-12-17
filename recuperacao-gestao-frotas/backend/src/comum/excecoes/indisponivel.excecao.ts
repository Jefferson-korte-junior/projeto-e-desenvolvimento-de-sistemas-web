import { ConflictException } from '@nestjs/common';

// Veículo, motorista ou entrega que já está ocupado em outra rota.
// Responde 409 com o código INDISPONIVEL.
export class IndisponivelExcecao extends ConflictException {
  constructor(mensagem: string) {
    super({ message: mensagem, codigo: 'INDISPONIVEL' });
  }
}
