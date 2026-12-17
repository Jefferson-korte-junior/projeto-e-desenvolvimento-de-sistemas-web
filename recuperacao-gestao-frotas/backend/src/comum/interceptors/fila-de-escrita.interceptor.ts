import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import type { Request } from 'express';
import { from, lastValueFrom, Observable } from 'rxjs';

// O SQLite grava uma coisa por vez, e o TypeORM usa uma conexão só para a
// API inteira. Se duas requisições gravassem ao mesmo tempo:
// - a gravação de uma podia cair dentro da transação da outra, e um
//   rollback apagaria o que já tinha sido respondido como gravado;
// - as duas podiam passar pela mesma conferência antes de gravar (duplo
//   clique em "Confirmar entrega", dois operadores pondo a mesma entrega
//   ou o mesmo veículo em rotas diferentes).
//
// Por isso as requisições que gravam (POST, PATCH e DELETE) entram nesta
// fila e rodam uma de cada vez: a segunda já encontra o que a primeira
// gravou e recebe o erro certo. Cada uma leva poucos milissegundos.
//
// As consultas (GET) não entram na fila. Elas não gravam nada, e nenhuma
// transação do sistema fica esperando no meio depois de começar a gravar
// (o hash da senha no cadastro do motorista é calculado antes do primeiro
// INSERT). Assim uma consulta nunca vê uma gravação pela metade. Se um dia
// uma transação precisar esperar algo no meio, as consultas também
// precisam entrar na fila.
let fila: Promise<unknown> = Promise.resolve();

@Injectable()
export class FilaDeEscritaInterceptor implements NestInterceptor {
  intercept(
    contexto: ExecutionContext,
    proximo: CallHandler,
  ): Observable<unknown> {
    const { method } = contexto.switchToHttp().getRequest<Request>();
    if (method === 'GET' || method === 'HEAD') {
      return proximo.handle();
    }

    // o controller só começa quando a anterior terminar
    const vez = fila.then(() => lastValueFrom(proximo.handle()));
    // a próxima espera esta terminar, tenha dado certo ou não
    fila = vez.catch(() => undefined);
    return from(vez);
  }
}
