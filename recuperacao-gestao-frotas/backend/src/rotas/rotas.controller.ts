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
import { DataDto } from '../comum/dto/data.dto';
import { MotivoDto } from '../comum/dto/motivo.dto';
import { Acesso } from '../comum/decorators/acesso.decorator';
import { UsuarioAtual } from '../comum/decorators/usuario-atual.decorator';
import { Papel } from '../comum/tipos/papel.enum';
import type { UsuarioToken } from '../comum/tipos/usuario-token.interface';
import { ParametroId } from '../comum/validacoes';
import {
  ConcluirRotaDto,
  CriarRotaDto,
  IniciarRotaDto,
  ListarRotasDto,
} from './dto/rota.dto';
import { RotasService } from './rotas.service';

const OPERACAO = [Papel.OPERADOR, Papel.GESTOR, Papel.ADMIN];

// RF4: planejamento e distribuição das rotas
@ApiTags('Rotas')
@Controller('rotas')
export class RotasController {
  constructor(private readonly rotasService: RotasService) {}

  @Get()
  @Acesso(...OPERACAO)
  @ApiOperation({
    summary: 'Listar rotas [OPERADOR, GESTOR, ADMIN]',
    description: 'Cada rota vem com resumoEntregas (quantas de cada status).',
  })
  listar(@Query() filtros: ListarRotasDto) {
    return this.rotasService.listar(filtros);
  }

  // as duas rotas fixas ficam antes do :id
  @Get('minhas')
  @Acesso(Papel.MOTORISTA)
  @ApiOperation({ summary: 'Minhas rotas [MOTORISTA]' })
  minhas(
    @Query() filtros: ListarRotasDto,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.rotasService.minhas(filtros, usuario);
  }

  @Get('disponiveis')
  @Acesso(...OPERACAO)
  @ApiOperation({
    summary: 'Veículos e motoristas livres num dia [OPERADOR, GESTOR, ADMIN]',
  })
  disponiveis(@Query() { data }: DataDto) {
    return this.rotasService.disponiveis(data);
  }

  @Get(':id')
  @Acesso(Papel.MOTORISTA, ...OPERACAO)
  @ApiOperation({
    summary:
      'Consultar rota com as entregas [MOTORISTA, OPERADOR, GESTOR, ADMIN]',
    description: 'O motorista só consulta as rotas dele.',
  })
  buscar(
    @Param('id', ParametroId) id: number,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.rotasService.buscarCompleta(id, usuario);
  }

  @Post()
  @Acesso(...OPERACAO)
  @ApiOperation({
    summary: 'Planejar rota [OPERADOR, GESTOR, ADMIN]',
    description:
      'Confere veículo, CNH do motorista (422 CNH_INVALIDA), disponibilidade no dia (409 INDISPONIVEL), entregas e capacidade.',
  })
  planejar(@Body() dto: CriarRotaDto) {
    return this.rotasService.planejar(dto);
  }

  @Patch(':id/iniciar')
  @Acesso(Papel.MOTORISTA)
  @ApiOperation({ summary: 'Iniciar a rota com o km de saída [MOTORISTA]' })
  iniciar(
    @Param('id', ParametroId) id: number,
    @Body() dto: IniciarRotaDto,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.rotasService.iniciar(id, dto, usuario);
  }

  @Patch(':id/concluir')
  @Acesso(Papel.MOTORISTA)
  @ApiOperation({
    summary: 'Concluir a rota com o km de chegada [MOTORISTA]',
    description: 'Só sem entregas pendentes.',
  })
  concluir(
    @Param('id', ParametroId) id: number,
    @Body() dto: ConcluirRotaDto,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.rotasService.concluir(id, dto, usuario);
  }

  @Patch(':id/cancelar')
  @Acesso(...OPERACAO)
  @ApiOperation({
    summary: 'Cancelar rota planejada [OPERADOR, GESTOR, ADMIN]',
    description: 'As entregas pendentes voltam para a fila "a distribuir".',
  })
  cancelar(@Param('id', ParametroId) id: number, @Body() dto: MotivoDto) {
    return this.rotasService.cancelar(id, dto.motivo);
  }
}
