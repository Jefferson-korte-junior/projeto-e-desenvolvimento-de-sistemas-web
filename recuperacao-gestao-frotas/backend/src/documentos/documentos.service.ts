import { randomUUID } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  calcularSalto,
  montarPagina,
  Pagina,
} from '../comum/dto/paginacao.dto';
import { Papel } from '../comum/tipos/papel.enum';
import type { UsuarioToken } from '../comum/tipos/usuario-token.interface';
import { MotoristasService } from '../motoristas/motoristas.service';
import { VeiculosService } from '../veiculos/veiculos.service';
import { identificarArquivo, limparNome } from './arquivo';
import { Documento, TipoDocumento } from './documento.entity';
import { DocumentosRepository } from './documentos.repository';
import { EnviarDocumentoDto, ListarDocumentosDto } from './dto/documento.dto';

// o que só faz sentido num motorista ou só num veículo
const SO_DE_VEICULO = [TipoDocumento.CRLV, TipoDocumento.APOLICE_SEGURO];

// Regras dos documentos (RF13):
// R1. Só PDF, PNG ou JPG de até 5 MB. O tipo é conferido pelos primeiros
//     bytes do arquivo, e não pelo nome.
// R2. O documento é de um veículo OU de um motorista (um dos dois).
// R3. CNH só vai em motorista. CRLV e apólice de seguro só em veículo.
// R4. O arquivo é salvo com um nome aleatório. O nome original fica só
//     no banco, assim ninguém consegue escolher o caminho do arquivo.
// R5. O motorista só vê e baixa os documentos dele.
// R6. Documento com validade entra nos alertas (RF10).
@Injectable()
export class DocumentosService {
  private readonly pasta: string;

  constructor(
    private readonly documentosRepository: DocumentosRepository,
    private readonly veiculosService: VeiculosService,
    private readonly motoristasService: MotoristasService,
    config: ConfigService,
  ) {
    this.pasta = resolve(config.get<string>('UPLOADS_PATH', './uploads'));
  }

  async enviar(
    arquivo: Express.Multer.File | undefined,
    dto: EnviarDocumentoDto,
    usuario: UsuarioToken,
  ): Promise<Documento> {
    if (!arquivo) {
      throw new BadRequestException('Envie o arquivo no campo "arquivo".');
    }

    // R1 (o limite de 5 MB o multer já barrou com 413)
    const tipoDoArquivo = identificarArquivo(arquivo.buffer);
    if (!tipoDoArquivo) {
      throw new BadRequestException(
        'Formato de arquivo não aceito. Envie PDF, PNG ou JPG.',
      );
    }

    // R2
    const deVeiculo = dto.veiculoId !== undefined;
    const deMotorista = dto.motoristaId !== undefined;
    if (deVeiculo === deMotorista) {
      throw new BadRequestException(
        'Informe veiculoId ou motoristaId (só um dos dois).',
      );
    }

    // R3
    if (dto.tipo === TipoDocumento.CNH && !deMotorista) {
      throw new BadRequestException('Documento do tipo CNH vai no motorista.');
    }
    if (SO_DE_VEICULO.includes(dto.tipo) && !deVeiculo) {
      throw new BadRequestException('CRLV e apólice de seguro vão no veículo.');
    }

    // os dois dão 404 se não existirem
    if (deVeiculo) await this.veiculosService.buscar(dto.veiculoId!);
    if (deMotorista) await this.motoristasService.buscar(dto.motoristaId!);

    // R4
    const nomeNoServidor = `${randomUUID()}${tipoDoArquivo.extensao}`;
    const caminho = join(this.pasta, nomeNoServidor);
    await mkdir(this.pasta, { recursive: true });
    await writeFile(caminho, arquivo.buffer);

    try {
      const documento = await this.documentosRepository.criar({
        tipo: dto.tipo,
        descricao: dto.descricao ?? null,
        validade: dto.validade ?? null,
        nomeOriginal: limparNome(arquivo.originalname),
        arquivo: nomeNoServidor,
        mimetype: tipoDoArquivo.mimetype,
        tamanho: arquivo.size,
        veiculoId: dto.veiculoId ?? null,
        motoristaId: dto.motoristaId ?? null,
        enviadoPorId: usuario.sub,
      });
      return this.buscar(documento.id);
    } catch (erro) {
      // se o banco falhar, o arquivo não fica perdido na pasta
      await rm(caminho, { force: true });
      throw erro;
    }
  }

  async listar(
    filtros: ListarDocumentosDto,
    usuario: UsuarioToken,
  ): Promise<Pagina<Documento>> {
    let { veiculoId, motoristaId } = filtros;

    // R5: o motorista só lista os documentos dele
    if (usuario.papel === Papel.MOTORISTA) {
      const motorista = await this.motoristasService.buscarPorUsuario(
        usuario.sub,
      );
      motoristaId = motorista.id;
      veiculoId = undefined;
    }

    const [itens, total] = await this.documentosRepository.listar({
      tipo: filtros.tipo,
      veiculoId,
      motoristaId,
      ...calcularSalto(filtros),
    });
    return montarPagina(itens, total, filtros);
  }

  async buscar(id: number): Promise<Documento> {
    const documento = await this.documentosRepository.buscarPorId(id);
    if (!documento) {
      throw new NotFoundException(`Documento ${id} não encontrado.`);
    }
    return documento;
  }

  // devolve o registro e o arquivo aberto para leitura
  async abrirArquivo(id: number, usuario: UsuarioToken) {
    const documento = await this.buscar(id);

    // R5: documento de outra pessoa responde 404
    if (usuario.papel === Papel.MOTORISTA) {
      const motorista = await this.motoristasService.buscarPorUsuario(
        usuario.sub,
      );
      if (documento.motoristaId !== motorista.id) {
        throw new NotFoundException(`Documento ${id} não encontrado.`);
      }
    }

    const caminho = join(this.pasta, documento.arquivo);
    if (!existsSync(caminho)) {
      throw new NotFoundException(
        'O arquivo deste documento não foi encontrado no servidor.',
      );
    }
    return { documento, conteudo: createReadStream(caminho) };
  }

  async remover(id: number): Promise<void> {
    const documento = await this.buscar(id);
    await this.documentosRepository.remover(id);
    await rm(join(this.pasta, documento.arquivo), { force: true });
  }

  // usado pelos alertas (R6)
  comValidade(): Promise<Documento[]> {
    return this.documentosRepository.comValidade();
  }
}
