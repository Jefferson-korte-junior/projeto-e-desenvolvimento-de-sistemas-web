import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  DeepPartial,
  FindOptionsWhere,
  In,
  IsNull,
  Not,
  Repository,
} from 'typeorm';
import { Documento, TipoDocumento } from './documento.entity';

export interface FiltrosDocumentos {
  tipo?: TipoDocumento;
  veiculoId?: number;
  motoristaId?: number;
  skip: number;
  take: number;
}

@Injectable()
export class DocumentosRepository {
  constructor(
    @InjectRepository(Documento)
    private readonly repositorio: Repository<Documento>,
  ) {}

  buscarPorId(id: number): Promise<Documento | null> {
    return this.repositorio.findOneBy({ id });
  }

  criar(dados: DeepPartial<Documento>): Promise<Documento> {
    return this.repositorio.save(this.repositorio.create(dados));
  }

  async remover(id: number): Promise<void> {
    await this.repositorio.delete(id);
  }

  listar({ tipo, veiculoId, motoristaId, skip, take }: FiltrosDocumentos) {
    const where: FindOptionsWhere<Documento> = {};
    if (tipo) where.tipo = tipo;
    if (veiculoId) where.veiculoId = veiculoId;
    if (motoristaId) where.motoristaId = motoristaId;

    return this.repositorio.findAndCount({
      where,
      order: { id: 'DESC' },
      skip,
      take,
    });
  }

  // Documentos que vencem (RF10). CNH, CRLV e apólice ficam de fora porque
  // a validade deles já está no cadastro (CNH do motorista, licenciamento
  // e seguro do veículo) e já gera alerta por lá. Senão o aviso vinha dobrado.
  comValidade(): Promise<Documento[]> {
    return this.repositorio.find({
      where: {
        validade: Not(IsNull()),
        tipo: In([
          TipoDocumento.LAUDO,
          TipoDocumento.NOTA_FISCAL,
          TipoDocumento.OUTRO,
        ]),
      },
      order: { validade: 'ASC' },
    });
  }
}
