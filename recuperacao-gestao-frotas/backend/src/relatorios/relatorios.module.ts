import { Module } from '@nestjs/common';
import { IndicadoresController } from './indicadores.controller';
import { IndicadoresService } from './indicadores.service';
import { RelatoriosController } from './relatorios.controller';
import { RelatoriosRepository } from './relatorios.repository';
import { RelatoriosService } from './relatorios.service';

// Indicadores (RF11) e relatórios (RF12) usam as mesmas consultas,
// por isso ficam no mesmo módulo
@Module({
  controllers: [IndicadoresController, RelatoriosController],
  providers: [IndicadoresService, RelatoriosService, RelatoriosRepository],
  // a integração com o ERP usa o relatório financeiro
  exports: [RelatoriosService],
})
export class RelatoriosModule {}
