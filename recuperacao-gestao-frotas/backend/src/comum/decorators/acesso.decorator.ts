import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiSecurity } from '@nestjs/swagger';
import {
  CHAVE_INTEGRACAO,
  ChaveIntegracaoGuard,
  NomeDaChave,
} from '../guards/chave-integracao.guard';
import { Papel } from '../tipos/papel.enum';
import { Papeis } from './papeis.decorator';
import { Publico } from './publico.decorator';

// Toda rota diz quem pode usar com um destes decorators.
// Eles juntam a regra de verdade (que os guards aplicam) com o cadeado
// do Swagger, assim a documentação nunca fica diferente do código.

// Aberta, sem token (só o login e a /saude)
export const AcessoPublico = () => Publico();

// Qualquer usuário logado, de qualquer perfil
export const AcessoLogado = () => ApiBearerAuth();

// Só os perfis informados. Ex.: @Acesso(Papel.GESTOR, Papel.ADMIN)
// Sem token -> 401. Com token de outro perfil -> 403.
export const Acesso = (...papeis: Papel[]) =>
  applyDecorators(Papeis(...papeis), ApiBearerAuth());

// Rotas usadas por outros sistemas (rastreador GPS e ERP).
// Não usam login: conferem a chave do cabeçalho x-chave-integracao.
export const AcessoPorChave = (nomeDaChave: NomeDaChave) =>
  applyDecorators(
    Publico(),
    SetMetadata(CHAVE_INTEGRACAO, nomeDaChave),
    UseGuards(ChaveIntegracaoGuard),
    ApiSecurity('chave-integracao'),
  );
