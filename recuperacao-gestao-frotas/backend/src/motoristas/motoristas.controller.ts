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
  AtualizarMotoristaDto,
  CriarMotoristaDto,
  ListarMotoristasDto,
} from './dto/motorista.dto';
import { MotoristasService } from './motoristas.service';

// RF3: cadastro dos motoristas e controle da CNH
@ApiTags('Motoristas')
@Controller('motoristas')
export class MotoristasController {
  constructor(private readonly motoristasService: MotoristasService) {}

  @Get()
  @Acesso(Papel.OPERADOR, Papel.GESTOR, Papel.ADMIN)
  @ApiOperation({
    summary: 'Listar motoristas [OPERADOR, GESTOR, ADMIN]',
    description: 'Cada motorista vem com situacaoCnh e diasParaVencer.',
  })
  listar(@Query() filtros: ListarMotoristasDto) {
    return this.motoristasService.listar(filtros);
  }

  // fica antes do :id, senão o Nest acharia que "eu" é um id
  @Get('eu')
  @Acesso(Papel.MOTORISTA)
  @ApiOperation({ summary: 'Meus dados e minha CNH [MOTORISTA]' })
  eu(@UsuarioAtual() usuario: UsuarioToken) {
    return this.motoristasService.buscarPorUsuario(usuario.sub);
  }

  @Get(':id')
  @Acesso(Papel.OPERADOR, Papel.GESTOR, Papel.ADMIN)
  @ApiOperation({ summary: 'Consultar um motorista [OPERADOR, GESTOR, ADMIN]' })
  buscar(@Param('id', ParametroId) id: number) {
    return this.motoristasService.buscar(id);
  }

  @Post()
  @Acesso(Papel.GESTOR, Papel.ADMIN)
  @ApiOperation({
    summary: 'Cadastrar motorista com a conta de login [GESTOR, ADMIN]',
    description:
      'Cria a conta (papel MOTORISTA) e o cadastro da CNH numa transação só. E-mail ou CNH repetidos: 409.',
  })
  criar(@Body() dto: CriarMotoristaDto) {
    return this.motoristasService.criar(dto);
  }

  @Patch(':id')
  @Acesso(Papel.GESTOR, Papel.ADMIN)
  @ApiOperation({
    summary: 'Editar, renovar CNH ou desativar motorista [GESTOR, ADMIN]',
  })
  atualizar(
    @Param('id', ParametroId) id: number,
    @Body() dto: AtualizarMotoristaDto,
  ) {
    return this.motoristasService.atualizar(id, dto);
  }
}
