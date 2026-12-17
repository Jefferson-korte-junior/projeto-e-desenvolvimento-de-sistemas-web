import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MotoristasModule } from '../motoristas/motoristas.module';
import { RotasModule } from '../rotas/rotas.module';
import { VeiculosModule } from '../veiculos/veiculos.module';
import { Abastecimento } from './abastecimento.entity';
import { AbastecimentosController } from './abastecimentos.controller';
import { AbastecimentosRepository } from './abastecimentos.repository';
import { AbastecimentosService } from './abastecimentos.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Abastecimento]),
    MotoristasModule,
    RotasModule,
    VeiculosModule,
  ],
  controllers: [AbastecimentosController],
  providers: [AbastecimentosService, AbastecimentosRepository],
})
export class AbastecimentosModule {}
