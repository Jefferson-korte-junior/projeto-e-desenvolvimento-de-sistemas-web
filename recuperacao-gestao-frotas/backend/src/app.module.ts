import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AbastecimentosModule } from './abastecimentos/abastecimentos.module';
import { AlertasModule } from './alertas/alertas.module';
import { AuthModule } from './auth/auth.module';
import { CentrosModule } from './centros/centros.module';
import { LoggerMiddleware } from './comum/middlewares/logger.middleware';
import { validarAmbiente } from './config/validar-ambiente';
import { criarOpcoesBanco } from './database/opcoes-banco';
import { DocumentosModule } from './documentos/documentos.module';
import { EntregasModule } from './entregas/entregas.module';
import { IntegracoesModule } from './integracoes/integracoes.module';
import { ManutencoesModule } from './manutencoes/manutencoes.module';
import { MotoristasModule } from './motoristas/motoristas.module';
import { RastreamentoModule } from './rastreamento/rastreamento.module';
import { RelatoriosModule } from './relatorios/relatorios.module';
import { RotasModule } from './rotas/rotas.module';
import { SaudeController } from './saude.controller';
import { UsuariosModule } from './usuarios/usuarios.module';
import { VeiculosModule } from './veiculos/veiculos.module';

@Module({
  imports: [
    // lê o .env uma vez e deixa o ConfigService disponível em todo lugar
    ConfigModule.forRoot({ isGlobal: true, validate: validarAmbiente }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: criarOpcoesBanco,
    }),
    // um módulo por assunto
    AuthModule,
    UsuariosModule,
    CentrosModule,
    VeiculosModule,
    MotoristasModule,
    EntregasModule,
    RotasModule,
    RastreamentoModule,
    AbastecimentosModule,
    ManutencoesModule,
    DocumentosModule,
    AlertasModule,
    RelatoriosModule,
    IntegracoesModule,
  ],
  controllers: [SaudeController],
})
export class AppModule implements NestModule {
  // o log vale para toda requisição, de qualquer rota
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(LoggerMiddleware).forRoutes('*');
  }
}
