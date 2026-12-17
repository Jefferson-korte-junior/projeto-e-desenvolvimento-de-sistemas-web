import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginacaoDto } from '../../comum/dto/paginacao.dto';
import { Aparado, EhBooleano } from '../../comum/validacoes';
import { StatusEntrega } from '../entrega.enums';

export class CriarEntregaDto {
  @Aparado()
  @IsString({ message: 'destinatario deve ser um texto' })
  @IsNotEmpty({ message: 'destinatario é obrigatório' })
  @MaxLength(120, { message: 'destinatario deve ter no máximo 120 caracteres' })
  destinatario: string;

  @Aparado()
  @IsString({ message: 'endereco deve ser um texto' })
  @IsNotEmpty({ message: 'endereco é obrigatório' })
  @MaxLength(200, { message: 'endereco deve ter no máximo 200 caracteres' })
  endereco: string;

  @Aparado()
  @IsString({ message: 'cidade deve ser um texto' })
  @IsNotEmpty({ message: 'cidade é obrigatória' })
  @MaxLength(100, { message: 'cidade deve ter no máximo 100 caracteres' })
  cidade: string;

  /** Ex.: -24.8604 */
  @IsNumber({}, { message: 'latitude deve ser um número' })
  @Min(-90, { message: 'latitude deve ficar entre -90 e 90' })
  @Max(90, { message: 'latitude deve ficar entre -90 e 90' })
  latitude: number;

  /** Ex.: -54.3322 */
  @IsNumber({}, { message: 'longitude deve ser um número' })
  @Min(-180, { message: 'longitude deve ficar entre -180 e 180' })
  @Max(180, { message: 'longitude deve ficar entre -180 e 180' })
  longitude: number;

  @IsOptional()
  @IsInt({ message: 'pesoKg deve ser um número inteiro' })
  @Min(1, { message: 'pesoKg deve ser no mínimo 1' })
  pesoKg?: number;

  /** Data e hora limite. Ex.: 2026-12-18T17:00 */
  @IsISO8601(
    { strict: true },
    { message: 'prazo deve ser uma data e hora (ex.: 2026-12-18T17:00)' },
  )
  prazo: string;
}

export class ListarEntregasDto extends PaginacaoDto {
  @IsOptional()
  @IsEnum(StatusEntrega, { message: 'status inválido' })
  status?: StatusEntrega;

  /** true = só as pendentes que ainda não estão em nenhuma rota */
  @IsOptional()
  @EhBooleano('aDistribuir')
  aDistribuir?: boolean;

  /** true = só as pendentes com o prazo já vencido */
  @IsOptional()
  @EhBooleano('emAtraso')
  emAtraso?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'rotaId deve ser um número inteiro' })
  rotaId?: number;

  /** Procura no destinatário, na cidade e no código do pedido */
  @IsOptional()
  @IsString()
  busca?: string;
}

export class RegistrarEntregaDto {
  /** Anotação opcional. Ex.: "recebido pelo porteiro" */
  @IsOptional()
  @Aparado()
  @IsString({ message: 'observacao deve ser um texto' })
  @MaxLength(200, { message: 'observacao deve ter no máximo 200 caracteres' })
  observacao?: string;
}
