import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MotoristasModule } from '../motoristas/motoristas.module';
import { VeiculosModule } from '../veiculos/veiculos.module';
import { Documento } from './documento.entity';
import { DocumentosController } from './documentos.controller';
import { DocumentosRepository } from './documentos.repository';
import { DocumentosService } from './documentos.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Documento]),
    VeiculosModule,
    MotoristasModule,
  ],
  controllers: [DocumentosController],
  providers: [DocumentosService, DocumentosRepository],
  exports: [DocumentosService],
})
export class DocumentosModule {}
