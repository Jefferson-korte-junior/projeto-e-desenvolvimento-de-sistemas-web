import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { timingSafeEqual } from 'node:crypto';

export const CHAVE_INTEGRACAO = 'chaveIntegracao';

// As duas chaves que existem no .env
export type NomeDaChave = 'CHAVE_RASTREADOR' | 'CHAVE_ERP';

// Guard das rotas usadas por outros sistemas (rastreador GPS e ERP).
// Sistema não faz login com e-mail e senha, então ele manda uma chave
// no cabeçalho x-chave-integracao, e a chave certa fica no .env.
@Injectable()
export class ChaveIntegracaoGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly config: ConfigService,
  ) {}

  canActivate(contexto: ExecutionContext): boolean {
    const nomeDaChave = this.reflector.get<NomeDaChave>(
      CHAVE_INTEGRACAO,
      contexto.getHandler(),
    );
    const esperada = this.config.get<string>(nomeDaChave) ?? '';

    const requisicao = contexto.switchToHttp().getRequest<Request>();
    const recebida = requisicao.headers['x-chave-integracao'];

    if (typeof recebida !== 'string' || !chavesIguais(recebida, esperada)) {
      throw new UnauthorizedException(
        'Chave de integração ausente ou inválida (cabeçalho x-chave-integracao).',
      );
    }

    return true;
  }
}

// Compara com timingSafeEqual para o tempo da resposta não entregar
// quantos caracteres da chave estavam certos
function chavesIguais(recebida: string, esperada: string): boolean {
  const a = Buffer.from(recebida);
  const b = Buffer.from(esperada);
  return a.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}
