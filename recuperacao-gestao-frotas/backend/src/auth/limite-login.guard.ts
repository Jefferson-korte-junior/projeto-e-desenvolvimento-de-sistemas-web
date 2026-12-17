import { Injectable } from '@nestjs/common';
import { ThrottlerException, ThrottlerGuard } from '@nestjs/throttler';

// Limite de tentativas de login (5 por minuto, configurado no AuthModule).
// Atrapalha quem tenta adivinhar senha na força bruta.
//
// A contagem é por IP + e-mail: errar a senha de uma conta não bloqueia
// o login das outras pessoas que estão na mesma rede da empresa.
@Injectable()
export class LimiteLoginGuard extends ThrottlerGuard {
  protected getTracker(requisicao: Record<string, any>): Promise<string> {
    const corpo = requisicao.body as { email?: unknown } | undefined;
    const email =
      typeof corpo?.email === 'string' ? corpo.email.trim().toLowerCase() : '';
    const ip = String(requisicao.ip);
    return Promise.resolve(`${ip}-${email}`);
  }

  protected throwThrottlingException(): Promise<void> {
    throw new ThrottlerException(
      'Muitas tentativas de login. Espere 1 minuto e tente de novo.',
    );
  }
}
