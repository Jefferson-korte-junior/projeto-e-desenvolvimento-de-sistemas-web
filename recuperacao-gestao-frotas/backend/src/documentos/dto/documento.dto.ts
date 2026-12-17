import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { PaginacaoDto } from '../../comum/dto/paginacao.dto';
import { Aparado, EhData } from '../../comum/validacoes';
import { TipoDocumento } from '../documento.entity';

// Campos de texto do formulário com arquivo (multipart/form-data).
// Nesse formato tudo chega como texto, por isso o @Type nos números.
export class EnviarDocumentoDto {
  @IsEnum(TipoDocumento, {
    message:
      'tipo deve ser CNH, CRLV, APOLICE_SEGURO, LAUDO, NOTA_FISCAL ou OUTRO',
  })
  tipo: TipoDocumento;

  @IsOptional()
  @Aparado()
  @IsString({ message: 'descricao deve ser um texto' })
  @MaxLength(150, { message: 'descricao deve ter no máximo 150 caracteres' })
  descricao?: string;

  /** Quando o documento vence (AAAA-MM-DD) */
  @IsOptional()
  @EhData('validade')
  validade?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'veiculoId deve ser um número inteiro' })
  veiculoId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'motoristaId deve ser um número inteiro' })
  motoristaId?: number;
}

export class ListarDocumentosDto extends PaginacaoDto {
  @IsOptional()
  @IsEnum(TipoDocumento, { message: 'tipo inválido' })
  tipo?: TipoDocumento;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'veiculoId deve ser um número inteiro' })
  veiculoId?: number;

  /** Ignorado quando quem pede é o próprio motorista */
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'motoristaId deve ser um número inteiro' })
  motoristaId?: number;
}
