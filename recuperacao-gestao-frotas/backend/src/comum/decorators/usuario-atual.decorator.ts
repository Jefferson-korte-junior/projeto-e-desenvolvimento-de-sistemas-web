import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type {
  RequisicaoAutenticada,
  UsuarioToken,
} from '../tipos/usuario-token.interface';

// Entrega para o controller o usuário que veio no token.
// Quem faz a operação vem SEMPRE daqui, nunca do corpo da requisição
// (o motorista não consegue registrar abastecimento no nome de outro).
export const UsuarioAtual = createParamDecorator(
  (_dados: unknown, contexto: ExecutionContext): UsuarioToken => {
    const requisicao = contexto
      .switchToHttp()
      .getRequest<RequisicaoAutenticada>();
    return requisicao.usuario as UsuarioToken;
  },
);
