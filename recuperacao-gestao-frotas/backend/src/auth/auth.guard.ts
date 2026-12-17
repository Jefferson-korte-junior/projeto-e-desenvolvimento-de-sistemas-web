import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ROTA_PUBLICA } from '../comum/decorators/publico.decorator';
import type {
  RequisicaoAutenticada,
  UsuarioToken,
} from '../comum/tipos/usuario-token.interface';
import { UsuariosService } from '../usuarios/usuarios.service';

// "Quem é você?" Responde 401 quando não dá para saber.
//
// Ele é GLOBAL (APP_GUARD): toda rota exige token, menos as marcadas
// com @Publico(). Assim não tem como esquecer de proteger uma rota nova.
// É isso que garante o RF1: ninguém opera o sistema sem estar logado.
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
    private readonly usuariosService: UsuariosService,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const publica = this.reflector.getAllAndOverride<boolean>(ROTA_PUBLICA, [
      contexto.getHandler(),
      contexto.getClass(),
    ]);
    if (publica) {
      return true;
    }

    const requisicao = contexto
      .switchToHttp()
      .getRequest<RequisicaoAutenticada>();
    const token = this.extrairToken(requisicao);

    if (!token) {
      throw new UnauthorizedException(
        'Faça login para continuar (falta o cabeçalho Authorization: Bearer <token>).',
      );
    }

    let dados: UsuarioToken;
    try {
      // confere a assinatura (JWT_SECRET) e a validade (exp)
      dados = await this.jwtService.verifyAsync<UsuarioToken>(token);
    } catch (erro) {
      if (erro instanceof Error && erro.name === 'TokenExpiredError') {
        throw new UnauthorizedException('Sessão expirada. Faça login de novo.');
      }
      throw new UnauthorizedException('Token inválido.');
    }

    // O token vale 1 hora. Sem esta consulta, uma conta desativada (ou que
    // mudou de papel) continuaria entrando até o token vencer.
    const conta = await this.usuariosService.buscarParaSessao(dados.sub);
    if (!conta || !conta.ativo) {
      throw new UnauthorizedException(
        'Esta conta foi desativada. Fale com o administrador.',
      );
    }
    if (conta.papel !== dados.papel) {
      throw new UnauthorizedException(
        'O seu perfil de acesso mudou. Entre de novo.',
      );
    }

    requisicao.usuario = dados;
    return true;
  }

  private extrairToken(requisicao: RequisicaoAutenticada): string | undefined {
    const [tipo, token] = requisicao.headers.authorization?.split(' ') ?? [];
    return tipo === 'Bearer' && token ? token : undefined;
  }
}
