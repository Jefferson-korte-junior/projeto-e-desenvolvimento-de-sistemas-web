import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CentrosModule } from '../centros/centros.module';
import { EntregasModule } from '../entregas/entregas.module';
import { MotoristasModule } from '../motoristas/motoristas.module';
import { VeiculosModule } from '../veiculos/veiculos.module';
import { Rota } from './rota.entity';
import { RotasController } from './rotas.controller';
import { RotasRepository } from './rotas.repository';
import { RotasService } from './rotas.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Rota]),
    EntregasModule,
    VeiculosModule,
    MotoristasModule,
    CentrosModule,
  ],
  controllers: [RotasController],
  providers: [RotasService, RotasRepository],
  // o rastreamento e os abastecimentos precisam saber da rota em andamento
  exports: [RotasService],
})
export class RotasModule {}
