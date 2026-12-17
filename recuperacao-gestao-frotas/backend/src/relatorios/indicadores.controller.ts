import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PeriodoDto, resolverPeriodo } from '../comum/dto/periodo.dto';
import { Acesso } from '../comum/decorators/acesso.decorator';
import { Papel } from '../comum/tipos/papel.enum';
import { IndicadoresService } from './indicadores.service';

// RF11: o gestor acompanha o desempenho da frota
@ApiTags('Indicadores')
@Controller('indicadores')
export class IndicadoresController {
  constructor(private readonly indicadoresService: IndicadoresService) {}

  @Get()
  @Acesso(Papel.GESTOR, Papel.ADMIN)
  @ApiOperation({
    summary: 'Indicadores de desempenho da frota [GESTOR, ADMIN]',
    description:
      'Sem datas, usa os últimos 30 dias. Traz frota, entregas, rotas, combustível, manutenção, custo por km e os dados dos gráficos.',
  })
  calcular(@Query() periodo: PeriodoDto) {
    return this.indicadoresService.calcular(resolverPeriodo(periodo));
  }
}
