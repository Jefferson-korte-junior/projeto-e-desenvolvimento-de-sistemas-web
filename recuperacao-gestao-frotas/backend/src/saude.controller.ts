import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { DataSource } from 'typeorm';
import { AcessoPublico } from './comum/decorators/acesso.decorator';

// GET /saude: para saber se a API e o banco estão no ar.
// É o tipo de rota que um monitor chama de tempos em tempos (a parte de
// "disponibilidade" do enunciado). Se o banco não responder, devolve 503.
@ApiTags('Saúde')
@Controller('saude')
export class SaudeController {
  constructor(private readonly dataSource: DataSource) {}

  @Get()
  @AcessoPublico()
  @ApiOperation({ summary: 'API e banco no ar? [Público]' })
  async verificar() {
    try {
      await this.dataSource.query('SELECT 1');
    } catch {
      throw new ServiceUnavailableException('O banco de dados não respondeu.');
    }

    return {
      api: 'ok',
      banco: 'ok',
      horario: new Date().toISOString(),
    };
  }
}
