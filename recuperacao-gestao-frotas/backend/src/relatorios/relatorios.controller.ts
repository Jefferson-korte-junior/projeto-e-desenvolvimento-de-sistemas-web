import { Controller, Get, Query, StreamableFile } from '@nestjs/common';
import { ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import { resolverPeriodo } from '../comum/dto/periodo.dto';
import { Acesso } from '../comum/decorators/acesso.decorator';
import { Papel } from '../comum/tipos/papel.enum';
import { RelatorioDto } from './dto/relatorio.dto';
import { paraCsv, Relatorio } from './relatorio';
import { RelatoriosService } from './relatorios.service';

// RF12: relatórios operacionais, financeiros e de produtividade.
// Com ?formato=csv a resposta vira um arquivo para abrir no Excel.
@ApiTags('Relatórios')
@ApiProduces('application/json', 'text/csv')
@Controller('relatorios')
export class RelatoriosController {
  constructor(private readonly relatoriosService: RelatoriosService) {}

  @Get('operacional')
  @Acesso(Papel.OPERADOR, Papel.GESTOR, Papel.ADMIN)
  @ApiOperation({
    summary: 'Rotas e entregas do período [OPERADOR, GESTOR, ADMIN]',
  })
  async operacional(@Query() filtros: RelatorioDto) {
    const relatorio = await this.relatoriosService.operacional(
      resolverPeriodo(filtros),
    );
    return this.responder(relatorio, 'operacional', filtros.formato);
  }

  @Get('financeiro')
  @Acesso(Papel.GESTOR, Papel.ADMIN)
  @ApiOperation({
    summary: 'Custos de combustível e manutenção por veículo [GESTOR, ADMIN]',
  })
  async financeiro(@Query() filtros: RelatorioDto) {
    const relatorio = await this.relatoriosService.financeiro(
      resolverPeriodo(filtros),
    );
    return this.responder(relatorio, 'financeiro', filtros.formato);
  }

  @Get('produtividade')
  @Acesso(Papel.GESTOR, Papel.ADMIN)
  @ApiOperation({
    summary: 'Produção de motoristas e mecânicos [GESTOR, ADMIN]',
  })
  async produtividade(@Query() filtros: RelatorioDto) {
    const relatorio = await this.relatoriosService.produtividade(
      resolverPeriodo(filtros),
    );
    return this.responder(relatorio, 'produtividade', filtros.formato);
  }

  private responder(relatorio: Relatorio, nome: string, formato?: string) {
    if (formato !== 'csv') {
      return relatorio;
    }
    const { de, ate } = relatorio.periodo;
    return new StreamableFile(Buffer.from(paraCsv(relatorio), 'utf8'), {
      type: 'text/csv; charset=utf-8',
      disposition: `attachment; filename="relatorio-${nome}-${de}-a-${ate}.csv"`,
    });
  }
}
