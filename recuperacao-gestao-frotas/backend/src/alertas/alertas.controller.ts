import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Acesso } from '../comum/decorators/acesso.decorator';
import { Papel } from '../comum/tipos/papel.enum';
import { AlertasService } from './alertas.service';

// RF10: alertas de vencimento de documentos, seguros e revisões
@ApiTags('Alertas')
@Controller('alertas')
export class AlertasController {
  constructor(private readonly alertasService: AlertasService) {}

  @Get()
  @Acesso(Papel.GESTOR, Papel.ADMIN)
  @ApiOperation({
    summary: 'Vencidos e que vencem em até 30 dias [GESTOR, ADMIN]',
    description:
      'CNH, seguro, licenciamento, documentos com validade e revisões preventivas (por data ou por km).',
  })
  listar() {
    return this.alertasService.listar();
  }
}
