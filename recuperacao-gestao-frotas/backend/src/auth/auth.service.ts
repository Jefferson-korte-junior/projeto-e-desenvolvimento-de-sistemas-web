import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import type { UsuarioToken } from '../comum/tipos/usuario-token.interface';
import { Usuario } from '../usuarios/usuario.entity';
import { RODADAS_BCRYPT, UsuariosService } from '../usuarios/usuarios.service';
import { LoginDto, TrocarSenhaDto } from './dto/auth.dto';

// mensagem genérica de propósito: não conta se o e-mail existe
const CREDENCIAIS_INVALIDAS = 'E-mail ou senha inválidos.';

export interface RespostaLogin {
  token: string;
  expiraEm: string;
  usuario: Usuario;
}

@Injectable()
export class AuthService {
  // Hash de uma senha qualquer. Quando o e-mail não existe, comparamos
  // com ele mesmo assim, para o login demorar o mesmo tempo nos dois casos
  // (quem mede o tempo não descobre quais e-mails estão cadastrados).
  private readonly hashFalso = bcrypt.hashSync(
    'senha-que-ninguem-usa',
    RODADAS_BCRYPT,
  );

  constructor(
    private readonly usuariosService: UsuariosService,
    private readonly jwtService: JwtService,
  ) {}

  async entrar({ email, senha }: LoginDto): Promise<RespostaLogin> {
    const usuario = await this.usuariosService.buscarParaLogin(email);

    const senhaConfere = await bcrypt.compare(
      senha,
      usuario ? usuario.senhaHash : this.hashFalso,
    );

    if (!usuario || !senhaConfere) {
      throw new UnauthorizedException(CREDENCIAIS_INVALIDAS);
    }

    // A conta ativa é conferida DEPOIS da senha: assim só quem sabe a
    // senha descobre que a conta foi desativada
    if (!usuario.ativo) {
      throw new ForbiddenException(
        'Esta conta está desativada. Fale com o administrador.',
      );
    }

    // payload mínimo: quem é, e-mail e papel. Nada de senha.
    const payload: UsuarioToken = {
      sub: usuario.id,
      email: usuario.email,
      papel: usuario.papel,
    };
    const token = await this.jwtService.signAsync(payload);
    const { exp } = this.jwtService.decode<{ exp: number }>(token);

    // devolve o usuário de novo, agora sem o hash
    const semSenha = await this.usuariosService.buscarPorId(usuario.id);

    return {
      token,
      expiraEm: new Date(exp * 1000).toISOString(),
      usuario: semSenha,
    };
  }

  eu(usuario: UsuarioToken): Promise<Usuario> {
    return this.usuariosService.buscarPorId(usuario.sub);
  }

  trocarSenha(usuario: UsuarioToken, dto: TrocarSenhaDto): Promise<void> {
    return this.usuariosService.trocarSenha(
      usuario.sub,
      dto.senhaAtual,
      dto.novaSenha,
    );
  }
}
