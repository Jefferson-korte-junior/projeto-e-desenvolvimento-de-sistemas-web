import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  AcessoLogado,
  AcessoPublico,
} from '../comum/decorators/acesso.decorator';
import { UsuarioAtual } from '../comum/decorators/usuario-atual.decorator';
import type { UsuarioToken } from '../comum/tipos/usuario-token.interface';
import { AuthService } from './auth.service';
import { LoginDto, TrocarSenhaDto } from './dto/auth.dto';
import { LimiteLoginGuard } from './limite-login.guard';

// RF1: todo mundo entra pelo login antes de operar o sistema
@ApiTags('Autenticação')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @AcessoPublico()
  @UseGuards(LimiteLoginGuard)
  @ApiOperation({
    summary: 'Entrar [Público]',
    description:
      'Confere e-mail e senha e devolve um JWT válido por 1 hora. Copie o "token" e use no botão Authorize. ' +
      'Senha errada: 401. Conta desativada: 403. Mais de 5 tentativas por minuto: 429.',
  })
  entrar(@Body() dto: LoginDto) {
    return this.authService.entrar(dto);
  }

  @Get('eu')
  @AcessoLogado()
  @ApiOperation({ summary: 'Quem está logado [qualquer perfil]' })
  eu(@UsuarioAtual() usuario: UsuarioToken) {
    return this.authService.eu(usuario);
  }

  @Patch('senha')
  @HttpCode(HttpStatus.NO_CONTENT)
  @AcessoLogado()
  @ApiOperation({
    summary: 'Trocar a própria senha [qualquer perfil]',
    description: 'Senha atual errada: 422.',
  })
  trocarSenha(
    @UsuarioAtual() usuario: UsuarioToken,
    @Body() dto: TrocarSenhaDto,
  ) {
    return this.authService.trocarSenha(usuario, dto);
  }
}
