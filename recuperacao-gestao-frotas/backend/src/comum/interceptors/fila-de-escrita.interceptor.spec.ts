import { CallHandler, ExecutionContext } from '@nestjs/common';
import { defer, lastValueFrom } from 'rxjs';
import { FilaDeEscritaInterceptor } from './fila-de-escrita.interceptor';

describe('FilaDeEscritaInterceptor', () => {
  const interceptor = new FilaDeEscritaInterceptor();
  const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

  function requisicao(method: string) {
    return {
      switchToHttp: () => ({ getRequest: () => ({ method }) }),
    } as unknown as ExecutionContext;
  }

  // um "controller" de mentira que anota quando começa e quando termina
  function controller(
    nome: string,
    ms: number,
    ordem: string[],
    falha = false,
  ): CallHandler {
    return {
      handle: () =>
        defer(async () => {
          ordem.push(`${nome} começou`);
          await esperar(ms);
          ordem.push(`${nome} terminou`);
          if (falha) throw new Error(`${nome} falhou`);
          return nome;
        }),
    };
  }

  function rodar(method: string, handler: CallHandler) {
    return lastValueFrom(interceptor.intercept(requisicao(method), handler));
  }

  it('duas gravações ao mesmo tempo rodam uma de cada vez', async () => {
    const ordem: string[] = [];

    const respostas = await Promise.all([
      rodar('POST', controller('A', 30, ordem)),
      rodar('PATCH', controller('B', 0, ordem)),
    ]);

    expect(ordem).toEqual([
      'A começou',
      'A terminou',
      'B começou',
      'B terminou',
    ]);
    expect(respostas).toEqual(['A', 'B']);
  });

  it('um erro na primeira não trava a fila', async () => {
    const ordem: string[] = [];

    const [a, b] = await Promise.allSettled([
      rodar('POST', controller('A', 10, ordem, true)),
      rodar('DELETE', controller('B', 0, ordem)),
    ]);

    expect(a).toMatchObject({ status: 'rejected' });
    expect(b).toEqual({ status: 'fulfilled', value: 'B' });
    expect(ordem).toEqual([
      'A começou',
      'A terminou',
      'B começou',
      'B terminou',
    ]);
  });

  it('consulta (GET) não espera a fila', async () => {
    const ordem: string[] = [];

    await Promise.all([
      rodar('POST', controller('gravação', 30, ordem)),
      rodar('GET', controller('consulta', 0, ordem)),
    ]);

    expect(ordem.indexOf('consulta terminou')).toBeLessThan(
      ordem.indexOf('gravação terminou'),
    );
  });
});
