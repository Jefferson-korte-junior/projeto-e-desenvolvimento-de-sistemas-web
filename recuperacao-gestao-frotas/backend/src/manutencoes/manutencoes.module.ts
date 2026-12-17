import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VeiculosModule } from '../veiculos/veiculos.module';
import { Manutencao } from './manutencao.entity';
import { ManutencoesController } from './manutencoes.controller';
import { ManutencoesRepository } from './manutencoes.repository';
import { ManutencoesService } from './manutencoes.service';
import { Servico } from './servico.entity';
import { VeiculoHistoricoController } from './veiculo-historico.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Manutencao, Servico]), VeiculosModule],
  controllers: [ManutencoesController, VeiculoHistoricoController],
  providers: [ManutencoesService, ManutencoesRepository],
  // os alertas usam as preventivas agendadas
  exports: [ManutencoesService],
})
export class ManutencoesModule {}
