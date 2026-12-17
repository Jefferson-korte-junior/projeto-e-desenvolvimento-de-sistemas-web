import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Acesso } from '../comum/decorators/acesso.decorator';
import { UsuarioAtual } from '../comum/decorators/usuario-atual.decorator';
import { Papel } from '../comum/tipos/papel.enum';
import type { UsuarioToken } from '../comum/tipos/usuario-token.interface';
import { ParametroId } from '../comum/validacoes';
import { TAMANHO_MAXIMO } from './arquivo';
import { TipoDocumento } from './documento.entity';
import { DocumentosService } from './documentos.service';
import { EnviarDocumentoDto, ListarDocumentosDto } from './dto/documento.dto';

// RF13: anexar documentos aos veículos e aos motoristas
@ApiTags('Documentos')
@Controller('documentos')
export class DocumentosController {
  constructor(private readonly documentosService: DocumentosService) {}

  @Post()
  @Acesso(Papel.GESTOR, Papel.ADMIN)
  // o arquivo fica na memória até ser conferido. Passou de 5 MB: 413.
  @UseInterceptors(
    FileInterceptor('arquivo', {
      limits: { fileSize: TAMANHO_MAXIMO, files: 1 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['arquivo', 'tipo'],
      properties: {
        arquivo: {
          type: 'string',
          format: 'binary',
          description: 'PDF, PNG ou JPG até 5 MB',
        },
        tipo: { type: 'string', enum: Object.values(TipoDocumento) },
        descricao: { type: 'string' },
        validade: { type: 'string', example: '2027-06-30' },
        veiculoId: { type: 'integer' },
        motoristaId: { type: 'integer' },
      },
    },
  })
  @ApiOperation({
    summary: 'Anexar documento a um veículo ou motorista [GESTOR, ADMIN]',
    description:
      'Formulário multipart com o arquivo no campo "arquivo". Informe veiculoId ou motoristaId.',
  })
  enviar(
    @UploadedFile() arquivo: Express.Multer.File | undefined,
    @Body() dto: EnviarDocumentoDto,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.documentosService.enviar(arquivo, dto, usuario);
  }

  @Get()
  @Acesso(Papel.MOTORISTA, Papel.GESTOR, Papel.ADMIN)
  @ApiOperation({
    summary: 'Listar documentos [MOTORISTA, GESTOR, ADMIN]',
    description: 'O motorista só vê os documentos dele.',
  })
  listar(
    @Query() filtros: ListarDocumentosDto,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.documentosService.listar(filtros, usuario);
  }

  @Get(':id/arquivo')
  @Acesso(Papel.MOTORISTA, Papel.GESTOR, Papel.ADMIN)
  @ApiOperation({ summary: 'Baixar o arquivo [MOTORISTA, GESTOR, ADMIN]' })
  async baixar(
    @Param('id', ParametroId) id: number,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    const { documento, conteudo } = await this.documentosService.abrirArquivo(
      id,
      usuario,
    );
    // o nome com acento vai codificado no filename* (padrão dos navegadores)
    const nome = encodeURIComponent(documento.nomeOriginal);
    return new StreamableFile(conteudo, {
      type: documento.mimetype,
      length: documento.tamanho,
      disposition: `inline; filename="documento-${documento.id}${extensaoDe(documento.arquivo)}"; filename*=UTF-8''${nome}`,
    });
  }

  @Delete(':id')
  @HttpCode(204)
  @Acesso(Papel.GESTOR, Papel.ADMIN)
  @ApiOperation({ summary: 'Excluir documento e o arquivo [GESTOR, ADMIN]' })
  remover(@Param('id', ParametroId) id: number) {
    return this.documentosService.remover(id);
  }
}

function extensaoDe(arquivo: string): string {
  return arquivo.slice(arquivo.lastIndexOf('.'));
}
