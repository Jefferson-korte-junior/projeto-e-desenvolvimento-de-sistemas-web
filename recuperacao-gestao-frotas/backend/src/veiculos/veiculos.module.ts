import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CentrosModule } from '../centros/centros.module';
import { Veiculo } from './veiculo.entity';
import { VeiculosController } from './veiculos.controller';
import { VeiculosRepository } from './veiculos.repository';
import { VeiculosService } from './veiculos.service';

@Module({
  imports: [TypeOrmModule.forFeature([Veiculo]), CentrosModule],
  controllers: [VeiculosController],
  providers: [VeiculosService, VeiculosRepository],
  // rotas, manutenções, rastreamento e outros usam o service
  exports: [VeiculosService],
})
export class VeiculosModule {}
