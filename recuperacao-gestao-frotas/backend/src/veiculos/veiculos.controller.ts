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
import { Papel } from '../comum/tipos/papel.enum';
import { ParametroId } from '../comum/validacoes';
import {
  AtualizarVeiculoDto,
  CriarVeiculoDto,
  ListarVeiculosDto,
} from './dto/veiculo.dto';
import { VeiculosService } from './veiculos.service';

const QUEM_CONSULTA = [
  Papel.OPERADOR,
  Papel.GESTOR,
  Papel.MECANICO,
  Papel.ADMIN,
];

// RF2: o gestor cadastra, edita e desativa os veículos da frota
@ApiTags('Veículos')
@Controller('veiculos')
export class VeiculosController {
  constructor(private readonly veiculosService: VeiculosService) {}

  @Get()
  @Acesso(...QUEM_CONSULTA)
  @ApiOperation({
    summary: 'Listar veículos [OPERADOR, GESTOR, MECANICO, ADMIN]',
  })
  listar(@Query() filtros: ListarVeiculosDto) {
    return this.veiculosService.listar(filtros);
  }

  @Get(':id')
  @Acesso(...QUEM_CONSULTA)
  @ApiOperation({
    summary: 'Consultar um veículo [OPERADOR, GESTOR, MECANICO, ADMIN]',
  })
  buscar(@Param('id', ParametroId) id: number) {
    return this.veiculosService.buscar(id);
  }

  @Post()
  @Acesso(Papel.GESTOR, Papel.ADMIN)
  @ApiOperation({
    summary: 'Cadastrar veículo [GESTOR, ADMIN]',
    description:
      'A categoria de CNH exigida é calculada pelo tipo. Placa repetida: 409.',
  })
  criar(@Body() dto: CriarVeiculoDto) {
    return this.veiculosService.criar(dto);
  }

  @Patch(':id')
  @Acesso(Papel.GESTOR, Papel.ADMIN)
  @ApiOperation({
    summary: 'Editar ou desativar veículo [GESTOR, ADMIN]',
    description:
      'Para desativar envie { "ativo": false }. Veículo em rota não pode ser desativado (422). O km não muda por aqui.',
  })
  atualizar(
    @Param('id', ParametroId) id: number,
    @Body() dto: AtualizarVeiculoDto,
  ) {
    return this.veiculosService.atualizar(id, dto);
  }
}
