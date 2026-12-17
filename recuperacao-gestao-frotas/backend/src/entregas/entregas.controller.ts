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
import { MotivoDto } from '../comum/dto/motivo.dto';
import { Acesso } from '../comum/decorators/acesso.decorator';
import { UsuarioAtual } from '../comum/decorators/usuario-atual.decorator';
import { Papel } from '../comum/tipos/papel.enum';
import type { UsuarioToken } from '../comum/tipos/usuario-token.interface';
import { ParametroId } from '../comum/validacoes';
import {
  CriarEntregaDto,
  ListarEntregasDto,
  RegistrarEntregaDto,
} from './dto/entrega.dto';
import { EntregasService } from './entregas.service';

// RF6: registro das entregas concluídas, atrasadas e canceladas
@ApiTags('Entregas')
@Controller('entregas')
export class EntregasController {
  constructor(private readonly entregasService: EntregasService) {}

  @Get()
  @Acesso(Papel.OPERADOR, Papel.GESTOR, Papel.ADMIN)
  @ApiOperation({
    summary: 'Listar entregas [OPERADOR, GESTOR, ADMIN]',
    description:
      'aDistribuir=true traz as pendentes sem rota. emAtraso=true traz as pendentes com prazo vencido.',
  })
  listar(@Query() filtros: ListarEntregasDto) {
    return this.entregasService.listar(filtros);
  }

  @Get(':id')
  @Acesso(Papel.MOTORISTA, Papel.OPERADOR, Papel.GESTOR, Papel.ADMIN)
  @ApiOperation({
    summary: 'Consultar uma entrega [MOTORISTA, OPERADOR, GESTOR, ADMIN]',
    description: 'O motorista só consulta as entregas das rotas dele.',
  })
  buscar(
    @Param('id', ParametroId) id: number,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.entregasService.buscarParaUsuario(id, usuario);
  }

  @Post()
  @Acesso(Papel.OPERADOR, Papel.GESTOR, Papel.ADMIN)
  @ApiOperation({ summary: 'Cadastrar entrega [OPERADOR, GESTOR, ADMIN]' })
  criar(@Body() dto: CriarEntregaDto) {
    return this.entregasService.criar(dto);
  }

  @Patch(':id/registrar')
  @Acesso(Papel.MOTORISTA)
  @ApiOperation({
    summary: 'Registrar entrega feita [MOTORISTA]',
    description:
      'Só com a rota em andamento. O servidor marca CONCLUIDA (no prazo) ou ATRASADA (depois do prazo).',
  })
  registrar(
    @Param('id', ParametroId) id: number,
    @Body() dto: RegistrarEntregaDto,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.entregasService.registrar(id, dto, usuario);
  }

  @Patch(':id/cancelar')
  @Acesso(Papel.MOTORISTA, Papel.OPERADOR, Papel.GESTOR, Papel.ADMIN)
  @ApiOperation({
    summary: 'Cancelar entrega com motivo [MOTORISTA, OPERADOR, GESTOR, ADMIN]',
    description:
      'Só entrega PENDENTE. O motorista só cancela as da rota dele em andamento.',
  })
  cancelar(
    @Param('id', ParametroId) id: number,
    @Body() dto: MotivoDto,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.entregasService.cancelar(id, dto.motivo, usuario);
  }
}
