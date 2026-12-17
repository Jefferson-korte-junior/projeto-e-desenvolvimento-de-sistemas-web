import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RotasModule } from '../rotas/rotas.module';
import { VeiculosModule } from '../veiculos/veiculos.module';
import { Posicao } from './posicao.entity';
import { RastreamentoController } from './rastreamento.controller';
import { RastreamentoRepository } from './rastreamento.repository';
import { RastreamentoService } from './rastreamento.service';

@Module({
  imports: [TypeOrmModule.forFeature([Posicao]), VeiculosModule, RotasModule],
  controllers: [RastreamentoController],
  providers: [RastreamentoService, RastreamentoRepository],
})
export class RastreamentoModule {}
