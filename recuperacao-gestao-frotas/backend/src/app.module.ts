import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LoggerMiddleware } from './comum/middlewares/logger.middleware';
import { validarAmbiente } from './config/validar-ambiente';
import { criarOpcoesBanco } from './database/opcoes-banco';
import { SaudeController } from './saude.controller';

@Module({
  imports: [
    // lê o .env uma vez e deixa o ConfigService disponível em todo lugar
    ConfigModule.forRoot({ isGlobal: true, validate: validarAmbiente }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: criarOpcoesBanco,
    }),
  ],
  controllers: [SaudeController],
})
export class AppModule implements NestModule {
  // o log vale para toda requisição, de qualquer rota
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(LoggerMiddleware).forRoutes('*');
  }
}
