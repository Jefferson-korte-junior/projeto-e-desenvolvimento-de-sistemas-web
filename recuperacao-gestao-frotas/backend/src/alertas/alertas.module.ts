import { Module } from '@nestjs/common';
import { DocumentosModule } from '../documentos/documentos.module';
import { ManutencoesModule } from '../manutencoes/manutencoes.module';
import { MotoristasModule } from '../motoristas/motoristas.module';
import { VeiculosModule } from '../veiculos/veiculos.module';
import { AlertasController } from './alertas.controller';
import { AlertasService } from './alertas.service';

// Não tem tabela: os alertas são calculados a partir dos outros módulos
@Module({
  imports: [
    MotoristasModule,
    VeiculosModule,
    DocumentosModule,
    ManutencoesModule,
  ],
  controllers: [AlertasController],
  providers: [AlertasService],
})
export class AlertasModule {}
