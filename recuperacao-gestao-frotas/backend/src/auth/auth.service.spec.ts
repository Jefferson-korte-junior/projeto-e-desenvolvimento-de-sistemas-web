import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { Papel } from '../comum/tipos/papel.enum';
import { UsuariosService } from '../usuarios/usuarios.service';
import { AuthService } from './auth.service';

describe('AuthService (RF1)', () => {
  let service: AuthService;
  let usuariosService: Record<string, jest.Mock>;
  const jwt = new JwtService({
    secret: 'segredo-so-para-o-teste-com-mais-de-32-caracteres',
    signOptions: { expiresIn: '1h' },
  });

  // 4 rodadas para o teste não ficar lento (a API usa 10)
  const senhaHash = bcrypt.hashSync('frota2026', 4);
  const roberto = {
    id: 2,
    nome: 'Roberto Alves',
    email: 'gestor@frotas.com',
    papel: Papel.GESTOR,
    ativo: true,
  };

  beforeEach(async () => {
    usuariosService = {
      buscarParaLogin: jest.fn().mockResolvedValue({ ...roberto, senhaHash }),
      buscarPorId: jest.fn().mockResolvedValue(roberto),
    };

    const modulo = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsuariosService, useValue: usuariosService },
        { provide: JwtService, useValue: jwt },
      ],
    }).compile();

    service = modulo.get(AuthService);
  });

  it('com a senha certa devolve o token e o usuário sem o hash', async () => {
    const resposta = await service.entrar({
      email: 'gestor@frotas.com',
      senha: 'frota2026',
    });

    const conteudo = jwt.verify<Record<string, unknown>>(resposta.token);
    expect(conteudo).toMatchObject({
      sub: 2,
      email: 'gestor@frotas.com',
      papel: 'GESTOR',
    });
    expect(conteudo).not.toHaveProperty('senhaHash');
    expect(resposta.usuario).not.toHaveProperty('senhaHash');

    // vale por 1 hora (com 1 minuto de folga para mais ou para menos)
    const faltam = new Date(resposta.expiraEm).getTime() - Date.now();
    expect(faltam).toBeGreaterThan(59 * 60 * 1000);
    expect(faltam).toBeLessThanOrEqual(61 * 60 * 1000);
  });

  it('senha errada responde 401 com mensagem genérica', async () => {
    await expect(
      service.entrar({ email: 'gestor@frotas.com', senha: 'senha-errada' }),
    ).rejects.toThrow(new UnauthorizedException('E-mail ou senha inválidos.'));
  });

  it('e-mail que não existe responde igual à senha errada', async () => {
    usuariosService.buscarParaLogin.mockResolvedValue(null);

    await expect(
      service.entrar({ email: 'ninguem@frotas.com', senha: 'frota2026' }),
    ).rejects.toThrow(new UnauthorizedException('E-mail ou senha inválidos.'));
  });

  it('conta desativada responde 403, mas só depois de conferir a senha', async () => {
    usuariosService.buscarParaLogin.mockResolvedValue({
      ...roberto,
      ativo: false,
      senhaHash,
    });

    await expect(
      service.entrar({ email: 'gestor@frotas.com', senha: 'frota2026' }),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      service.entrar({ email: 'gestor@frotas.com', senha: 'senha-errada' }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
