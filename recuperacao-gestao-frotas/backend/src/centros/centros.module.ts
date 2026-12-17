import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Centro } from './centro.entity';
import { CentrosController } from './centros.controller';
import { CentrosRepository } from './centros.repository';
import { CentrosService } from './centros.service';

@Module({
  imports: [TypeOrmModule.forFeature([Centro])],
  controllers: [CentrosController],
  providers: [CentrosService, CentrosRepository],
  exports: [CentrosService],
})
export class CentrosModule {}
