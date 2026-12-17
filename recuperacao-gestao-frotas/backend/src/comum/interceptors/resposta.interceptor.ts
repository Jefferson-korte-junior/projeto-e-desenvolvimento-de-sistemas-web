import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  StreamableFile,
} from '@nestjs/common';
import { map, Observable } from 'rxjs';

// Embrulha toda resposta de sucesso em { sucesso: true, dados }.
// Os controllers e services só devolvem os dados e o formato fica num
// lugar só. Duas exceções passam direto, sem embrulho:
// - respostas 204, que não têm corpo
// - arquivos (CSV dos relatórios e documentos anexados)
@Injectable()
export class RespostaInterceptor implements NestInterceptor {
  intercept(
    _contexto: ExecutionContext,
    proximo: CallHandler,
  ): Observable<unknown> {
    return proximo.handle().pipe(
      map((dados: unknown) => {
        if (dados instanceof StreamableFile) {
          return dados;
        }
        return { sucesso: true, dados: dados ?? null };
      }),
    );
  }
}
