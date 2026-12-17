import { Module } from '@nestjs/common';
import { EntregasModule } from '../entregas/entregas.module';
import { RelatoriosModule } from '../relatorios/relatorios.module';
import { ErpController } from './erp.controller';

@Module({
  imports: [EntregasModule, RelatoriosModule],
  controllers: [ErpController],
})
export class IntegracoesModule {}
