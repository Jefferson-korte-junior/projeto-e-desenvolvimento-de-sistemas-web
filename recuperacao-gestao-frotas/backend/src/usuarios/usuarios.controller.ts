import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Acesso } from '../comum/decorators/acesso.decorator';
import { UsuarioAtual } from '../comum/decorators/usuario-atual.decorator';
import { Papel } from '../comum/tipos/papel.enum';
import type { UsuarioToken } from '../comum/tipos/usuario-token.interface';
import { ParametroId } from '../comum/validacoes';
import {
  AtualizarUsuarioDto,
  CriarUsuarioDto,
  ListarUsuariosDto,
} from './dto/usuario.dto';
import { UsuariosService } from './usuarios.service';

// Contas da equipe. Só o administrador mexe aqui.
@ApiTags('Usuários')
@Controller('usuarios')
export class UsuariosController {
  constructor(private readonly usuariosService: UsuariosService) {}

  @Get()
  @Acesso(Papel.ADMIN)
  @ApiOperation({ summary: 'Listar contas [ADMIN]' })
  listar(@Query() filtros: ListarUsuariosDto) {
    return this.usuariosService.listar(filtros);
  }

  @Post()
  @Acesso(Papel.ADMIN)
  @ApiOperation({
    summary: 'Criar conta da equipe [ADMIN]',
    description:
      'Cria operador, gestor, mecânico ou administrador. Motorista é cadastrado em POST /motoristas (422 aqui).',
  })
  criar(@Body() dto: CriarUsuarioDto) {
    return this.usuariosService.criarPeloAdmin(dto);
  }

  @Patch(':id')
  @Acesso(Papel.ADMIN)
  @ApiOperation({
    summary: 'Alterar nome, papel ou ativar/desativar conta [ADMIN]',
  })
  atualizar(
    @Param('id', ParametroId) id: number,
    @Body() dto: AtualizarUsuarioDto,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.usuariosService.atualizar(id, dto, usuario);
  }
}
