import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Acesso } from '../comum/decorators/acesso.decorator';
import { Papel } from '../comum/tipos/papel.enum';
import { ParametroId } from '../comum/validacoes';
import { ManutencoesService } from './manutencoes.service';

// A URL fica em /veiculos, mas quem sabe montar o histórico é o módulo
// de manutenções. Assim o módulo de veículos não depende deste.
@ApiTags('Manutenções')
@Controller('veiculos')
export class VeiculoHistoricoController {
  constructor(private readonly manutencoesService: ManutencoesService) {}

  @Get(':id/historico')
  @Acesso(Papel.GESTOR, Papel.MECANICO, Papel.ADMIN)
  @ApiOperation({
    summary:
      'Histórico de manutenções e serviços do veículo [GESTOR, MECANICO, ADMIN]',
  })
  historico(@Param('id', ParametroId) id: number) {
    return this.manutencoesService.historicoDoVeiculo(id);
  }
}
