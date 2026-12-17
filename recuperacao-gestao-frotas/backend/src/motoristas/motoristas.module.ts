import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsuariosModule } from '../usuarios/usuarios.module';
import { Motorista } from './motorista.entity';
import { MotoristasController } from './motoristas.controller';
import { MotoristasRepository } from './motoristas.repository';
import { MotoristasService } from './motoristas.service';

@Module({
  imports: [TypeOrmModule.forFeature([Motorista]), UsuariosModule],
  controllers: [MotoristasController],
  providers: [MotoristasService, MotoristasRepository],
  exports: [MotoristasService],
})
export class MotoristasModule {}
