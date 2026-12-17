import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Entrega } from './entrega.entity';
import { EntregasController } from './entregas.controller';
import { EntregasRepository } from './entregas.repository';
import { EntregasService } from './entregas.service';

@Module({
  imports: [TypeOrmModule.forFeature([Entrega])],
  controllers: [EntregasController],
  providers: [EntregasService, EntregasRepository],
  // as rotas e a integração com o ERP usam o service
  exports: [EntregasService],
})
export class EntregasModule {}
