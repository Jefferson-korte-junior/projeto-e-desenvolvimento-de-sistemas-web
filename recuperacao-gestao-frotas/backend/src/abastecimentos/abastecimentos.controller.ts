import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Acesso } from '../comum/decorators/acesso.decorator';
import { UsuarioAtual } from '../comum/decorators/usuario-atual.decorator';
import { Papel } from '../comum/tipos/papel.enum';
import type { UsuarioToken } from '../comum/tipos/usuario-token.interface';
import { AbastecimentosService } from './abastecimentos.service';
import {
  ListarAbastecimentosDto,
  RegistrarAbastecimentoDto,
} from './dto/abastecimento.dto';

// RF7: o motorista registra os abastecimentos durante as viagens
@ApiTags('Abastecimentos')
@Controller('abastecimentos')
export class AbastecimentosController {
  constructor(private readonly abastecimentosService: AbastecimentosService) {}

  @Post()
  @Acesso(Papel.MOTORISTA)
  @ApiOperation({
    summary: 'Registrar abastecimento [MOTORISTA]',
    description:
      'Só com rota em andamento (422 sem ela). O veículo é o da rota e o km dele é atualizado.',
  })
  registrar(
    @Body() dto: RegistrarAbastecimentoDto,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.abastecimentosService.registrar(dto, usuario);
  }

  @Get()
  @Acesso(Papel.MOTORISTA, Papel.GESTOR, Papel.ADMIN)
  @ApiOperation({
    summary: 'Listar abastecimentos [MOTORISTA, GESTOR, ADMIN]',
    description: 'O motorista só vê os dele.',
  })
  listar(
    @Query() filtros: ListarAbastecimentosDto,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.abastecimentosService.listar(filtros, usuario);
  }
}
