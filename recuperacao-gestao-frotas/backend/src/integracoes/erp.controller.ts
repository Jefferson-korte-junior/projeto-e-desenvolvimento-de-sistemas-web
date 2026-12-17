import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AcessoPorChave } from '../comum/decorators/acesso.decorator';
import { PeriodoDto, resolverPeriodo } from '../comum/dto/periodo.dto';
import { EntregasService } from '../entregas/entregas.service';
import { RelatoriosService } from '../relatorios/relatorios.service';
import { ImportarPedidosDto } from './dto/erp.dto';

// Integração com o ERP da empresa (citada no enunciado).
// O ERP manda os pedidos que viram entregas e busca os custos da frota
// para a contabilidade. Não usa login: usa a CHAVE_ERP do .env.
@ApiTags('Integração ERP')
@Controller('integracoes/erp')
export class ErpController {
  constructor(
    private readonly entregasService: EntregasService,
    private readonly relatoriosService: RelatoriosService,
  ) {}

  @Post('entregas')
  @AcessoPorChave('CHAVE_ERP')
  @ApiOperation({
    summary: 'Importar pedidos como entregas [chave CHAVE_ERP]',
    description:
      'Tudo ou nada: se um pedido tiver problema, nenhum é importado. Pedido já importado: 409.',
  })
  async importar(@Body() dto: ImportarPedidosDto) {
    const criadas = await this.entregasService.importar(dto.pedidos);
    return {
      importadas: criadas.length,
      entregas: criadas.map((entrega) => ({
        id: entrega.id,
        codigo: entrega.codigoExterno,
      })),
    };
  }

  @Get('custos')
  @AcessoPorChave('CHAVE_ERP')
  @ApiOperation({
    summary:
      'Custos da frota no período, para a contabilidade [chave CHAVE_ERP]',
    description: 'Mesmo conteúdo do relatório financeiro.',
  })
  custos(@Query() periodo: PeriodoDto) {
    return this.relatoriosService.financeiro(resolverPeriodo(periodo));
  }
}
