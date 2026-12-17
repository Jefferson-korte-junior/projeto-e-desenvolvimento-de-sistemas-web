import { UnprocessableEntityException } from '@nestjs/common';

// Mudança de status que o fluxo não permite.
// Ex.: concluir uma rota que nem começou, ou mexer numa entrega que
// já foi finalizada. Responde 422 com o código TRANSICAO_INVALIDA.
export class TransicaoInvalidaExcecao extends UnprocessableEntityException {
  constructor(mensagem: string) {
    super({ message: mensagem, codigo: 'TRANSICAO_INVALIDA' });
  }
}
