import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Acesso, AcessoLogado } from '../comum/decorators/acesso.decorator';
import { Papel } from '../comum/tipos/papel.enum';
import { ParametroId } from '../comum/validacoes';
import { CentrosService } from './centros.service';
import { AtualizarCentroDto, CriarCentroDto } from './dto/centro.dto';

@ApiTags('Centros de distribuição')
@Controller('centros')
export class CentrosController {
  constructor(private readonly centrosService: CentrosService) {}

  @Get()
  @AcessoLogado()
  @ApiOperation({ summary: 'Listar centros [qualquer perfil]' })
  listar() {
    return this.centrosService.listar();
  }

  @Get(':id')
  @AcessoLogado()
  @ApiOperation({ summary: 'Consultar um centro [qualquer perfil]' })
  buscar(@Param('id', ParametroId) id: number) {
    return this.centrosService.buscar(id);
  }

  @Post()
  @Acesso(Papel.ADMIN)
  @ApiOperation({ summary: 'Cadastrar centro [ADMIN]' })
  criar(@Body() dto: CriarCentroDto) {
    return this.centrosService.criar(dto);
  }

  @Patch(':id')
  @Acesso(Papel.ADMIN)
  @ApiOperation({ summary: 'Alterar centro [ADMIN]' })
  atualizar(
    @Param('id', ParametroId) id: number,
    @Body() dto: AtualizarCentroDto,
  ) {
    return this.centrosService.atualizar(id, dto);
  }
}
