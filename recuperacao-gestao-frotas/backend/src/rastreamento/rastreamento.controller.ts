import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { DataDto } from '../comum/dto/data.dto';
import { Acesso, AcessoPorChave } from '../comum/decorators/acesso.decorator';
import { Papel } from '../comum/tipos/papel.enum';
import { ParametroId } from '../comum/validacoes';
import { RegistrarPosicaoDto } from './dto/posicao.dto';
import { RastreamentoService } from './rastreamento.service';

// RF5: localização dos veículos em tempo real.
// O rastreador (ou o simulador) manda as posições com a chave do .env.
// O operador acompanha pelo mapa, que pergunta a posição a cada poucos segundos.
@ApiTags('Rastreamento')
@Controller('rastreamento')
export class RastreamentoController {
  constructor(private readonly rastreamentoService: RastreamentoService) {}

  @Post('posicoes')
  @AcessoPorChave('CHAVE_RASTREADOR')
  @ApiOperation({
    summary: 'Rastreador manda uma posição [chave CHAVE_RASTREADOR]',
  })
  registrar(@Body() dto: RegistrarPosicaoDto) {
    return this.rastreamentoService.registrar(dto);
  }

  @Get('simulador/rotas')
  @AcessoPorChave('CHAVE_RASTREADOR')
  @ApiOperation({
    summary:
      'Destinos das rotas em andamento, para o simulador [chave CHAVE_RASTREADOR]',
  })
  rotasParaSimular() {
    return this.rastreamentoService.rotasParaSimular();
  }

  @Get('atual')
  @Acesso(Papel.OPERADOR, Papel.GESTOR, Papel.ADMIN)
  @ApiOperation({
    summary: 'Última posição de cada veículo [OPERADOR, GESTOR, ADMIN]',
    description:
      'semSinal = veículo em rota há mais de 2 minutos sem mandar posição.',
  })
  atual() {
    return this.rastreamentoService.atual();
  }

  @Get('veiculos/:id')
  @Acesso(Papel.OPERADOR, Papel.GESTOR, Papel.ADMIN)
  @ApiOperation({
    summary: 'Trajeto de um veículo num dia [OPERADOR, GESTOR, ADMIN]',
  })
  trajeto(@Param('id', ParametroId) id: number, @Query() { data }: DataDto) {
    return this.rastreamentoService.trajeto(id, data);
  }
}
