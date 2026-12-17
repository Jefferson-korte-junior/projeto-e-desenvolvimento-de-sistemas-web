import { UnprocessableEntityException } from '@nestjs/common';

// O motorista não pode dirigir aquele veículo: CNH vencida, categoria
// que não serve para o tipo do veículo ou conta desativada (RF3).
// Responde 422 com o código CNH_INVALIDA.
export class HabilitacaoInvalidaExcecao extends UnprocessableEntityException {
  constructor(mensagem: string) {
    super({ message: mensagem, codigo: 'CNH_INVALIDA' });
  }
}
