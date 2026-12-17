import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';

// Toda resposta de erro da API passa por aqui e sai no mesmo formato:
// { sucesso: false, erro: { status, mensagem }, caminho, timestamp }
//
// O @Catch() vazio pega QUALQUER exceção. O que não é HttpException
// (erro de programação, banco fora do ar...) vira 500 com uma mensagem
// genérica, e o detalhe técnico vai só para o log. Stack trace nunca
// vai para quem chamou a API.
@Catch()
export class TodosErrosFilter implements ExceptionFilter {
  private readonly logger = new Logger('Erros');

  catch(excecao: unknown, host: ArgumentsHost) {
    const contexto = host.switchToHttp();
    const resposta = contexto.getResponse<Response>();
    const requisicao = contexto.getRequest<Request>();

    let status: number = HttpStatus.INTERNAL_SERVER_ERROR;
    let mensagem = 'Erro interno do servidor.';
    let codigo: string | undefined;
    let detalhes: string[] | undefined;

    if (excecao instanceof HttpException) {
      status = excecao.getStatus();
      const corpo = excecao.getResponse();

      if (typeof corpo === 'string') {
        mensagem = corpo;
      } else {
        const dados = corpo as Record<string, unknown>;

        // o ValidationPipe devolve a lista dos campos errados em "message"
        if (Array.isArray(dados.message)) {
          mensagem = 'Dados inválidos.';
          detalhes = dados.message.map(String);
        } else if (typeof dados.message === 'string') {
          mensagem = dados.message;
        }

        // as nossas exceções (pasta comum/excecoes) mandam também um código
        if (typeof dados.codigo === 'string') {
          codigo = dados.codigo;
        }
      }

      // algumas mensagens vêm do Nest em inglês, então traduzimos aqui
      if (status === 404 && mensagem.startsWith('Cannot ')) {
        mensagem = `Rota não encontrada: ${requisicao.method} ${requisicao.path}`;
      }
      if (status === 413) {
        mensagem = 'Arquivo grande demais. O máximo é 5 MB.';
      }
      if (status === 429 && mensagem.startsWith('ThrottlerException')) {
        mensagem = 'Muitas tentativas. Espere um pouco e tente de novo.';
      }
    } else if (excecao instanceof QueryFailedError) {
      // Rede de segurança: os services já conferem antes de gravar, mas se
      // duas requisições chegarem juntas quem barra é o próprio banco
      if (/UNIQUE constraint failed/i.test(excecao.message)) {
        status = HttpStatus.CONFLICT;
        mensagem = 'Registro duplicado.';
      } else if (/FOREIGN KEY constraint failed/i.test(excecao.message)) {
        status = HttpStatus.CONFLICT;
        mensagem = 'Este registro está ligado a outros e não pode ser mudado.';
      } else {
        this.registrarNoLog(requisicao, excecao);
      }
    } else {
      this.registrarNoLog(requisicao, excecao);
    }

    resposta.status(status).json({
      sucesso: false,
      erro: {
        status,
        mensagem,
        ...(codigo ? { codigo } : {}),
        ...(detalhes ? { detalhes } : {}),
      },
      caminho: requisicao.originalUrl ?? requisicao.url,
      timestamp: new Date().toISOString(),
    });
  }

  private registrarNoLog(requisicao: Request, excecao: unknown) {
    const detalheTecnico =
      excecao instanceof Error
        ? (excecao.stack ?? excecao.message)
        : String(excecao);
    this.logger.error(
      `${requisicao.method} ${requisicao.path} -> ${detalheTecnico}`,
    );
  }
}
