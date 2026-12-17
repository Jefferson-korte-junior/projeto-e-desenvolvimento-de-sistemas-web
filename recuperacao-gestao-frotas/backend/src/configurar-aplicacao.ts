import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import { TodosErrosFilter } from './comum/filtros/todos-erros.filter';
import { FilaDeEscritaInterceptor } from './comum/interceptors/fila-de-escrita.interceptor';
import { RespostaInterceptor } from './comum/interceptors/resposta.interceptor';

// Configuração global da API. Fica numa função separada para o main.ts
// e os testes de integração usarem exatamente a mesma coisa.
export function configurarAplicacao(app: INestApplication): void {
  const config = app.get(ConfigService);

  // Cabeçalhos de segurança do helmet. A CSP fica desligada porque a API
  // só devolve JSON e a CSP padrão quebraria a página do Swagger.
  app.use(helmet({ contentSecurityPolicy: false }));

  // só o front-end do sistema pode chamar a API pelo navegador
  const origens = config
    .get<string>('FRONTEND_URL', 'http://localhost:3000')
    .split(',')
    .map((origem) => origem.trim());
  app.enableCors({ origin: origens, credentials: true });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // tira o que não está no DTO...
      forbidNonWhitelisted: true, // ...e responde 400 se vier campo a mais
      transform: true, // converte o JSON e a query para a classe do DTO
    }),
  );

  // erro num formato só e sucesso embrulhado em { sucesso, dados }.
  // A fila de escrita faz as requisições que gravam rodarem uma de cada vez.
  app.useGlobalFilters(new TodosErrosFilter());
  app.useGlobalInterceptors(
    new FilaDeEscritaInterceptor(),
    new RespostaInterceptor(),
  );
}
