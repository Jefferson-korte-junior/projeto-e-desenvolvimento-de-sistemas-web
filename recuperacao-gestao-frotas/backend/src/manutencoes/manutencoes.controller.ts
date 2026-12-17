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
  ConcluirManutencaoDto,
  CriarManutencaoDto,
  CriarServicoDto,
  ListarManutencoesDto,
} from './dto/manutencao.dto';
import { ManutencoesService } from './manutencoes.service';

const QUEM_CONSULTA = [Papel.GESTOR, Papel.MECANICO, Papel.ADMIN];

// RF8 (manutenções) e RF9 (serviços dos mecânicos)
@ApiTags('Manutenções')
@Controller('manutencoes')
export class ManutencoesController {
  constructor(private readonly manutencoesService: ManutencoesService) {}

  @Get()
  @Acesso(...QUEM_CONSULTA)
  @ApiOperation({ summary: 'Listar manutenções [GESTOR, MECANICO, ADMIN]' })
  listar(@Query() filtros: ListarManutencoesDto) {
    return this.manutencoesService.listar(filtros);
  }

  @Get(':id')
  @Acesso(...QUEM_CONSULTA)
  @ApiOperation({
    summary: 'Consultar manutenção com os serviços [GESTOR, MECANICO, ADMIN]',
  })
  buscar(@Param('id', ParametroId) id: number) {
    return this.manutencoesService.buscar(id);
  }

  @Post()
  @Acesso(Papel.GESTOR, Papel.ADMIN)
  @ApiOperation({
    summary: 'Agendar manutenção preventiva ou corretiva [GESTOR, ADMIN]',
    description: 'Preventiva precisa de dataPrevista ou kmPrevisto.',
  })
  criar(@Body() dto: CriarManutencaoDto) {
    return this.manutencoesService.criar(dto);
  }

  @Patch(':id/iniciar')
  @Acesso(Papel.MECANICO)
  @ApiOperation({
    summary: 'Começar a manutenção [MECANICO]',
    description: 'O veículo fica EM_MANUTENCAO e não pode entrar em rota.',
  })
  iniciar(
    @Param('id', ParametroId) id: number,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.manutencoesService.iniciar(id, usuario);
  }

  @Post(':id/servicos')
  @Acesso(Papel.MECANICO)
  @ApiOperation({
    summary: 'Registrar serviço feito no veículo [MECANICO]',
    description:
      'Só com a manutenção EM_ANDAMENTO. O custo total é recalculado.',
  })
  adicionarServico(
    @Param('id', ParametroId) id: number,
    @Body() dto: CriarServicoDto,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.manutencoesService.adicionarServico(id, dto, usuario);
  }

  @Patch(':id/concluir')
  @Acesso(Papel.MECANICO)
  @ApiOperation({
    summary: 'Concluir a manutenção [MECANICO]',
    description:
      'Precisa de pelo menos um serviço. Com proximaData ou proximoKm já agenda a próxima preventiva.',
  })
  concluir(
    @Param('id', ParametroId) id: number,
    @Body() dto: ConcluirManutencaoDto,
  ) {
    return this.manutencoesService.concluir(id, dto);
  }

  @Patch(':id/cancelar')
  @Acesso(Papel.GESTOR, Papel.ADMIN)
  @ApiOperation({ summary: 'Cancelar manutenção agendada [GESTOR, ADMIN]' })
  cancelar(@Param('id', ParametroId) id: number, @Body() dto: MotivoDto) {
    return this.manutencoesService.cancelar(id, dto.motivo);
  }
}
