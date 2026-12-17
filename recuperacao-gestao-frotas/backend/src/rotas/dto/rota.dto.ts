import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginacaoDto } from '../../comum/dto/paginacao.dto';
import { Aparado, EhData } from '../../comum/validacoes';
import { StatusRota } from '../rota.enums';

export class CriarRotaDto {
  /** Dia da rota (AAAA-MM-DD), hoje ou depois */
  @EhData('data')
  data: string;

  /** Centro de onde o veículo sai e para onde volta */
  @IsInt({ message: 'centroId deve ser um número inteiro' })
  centroId: number;

  @IsInt({ message: 'veiculoId deve ser um número inteiro' })
  veiculoId: number;

  @IsInt({ message: 'motoristaId deve ser um número inteiro' })
  motoristaId: number;

  /** Ids das entregas, na ordem das paradas */
  @IsArray({ message: 'entregaIds deve ser uma lista' })
  @ArrayNotEmpty({ message: 'escolha pelo menos uma entrega' })
  @ArrayMaxSize(30, { message: 'uma rota pode ter no máximo 30 entregas' })
  @ArrayUnique({ message: 'entregaIds tem entrega repetida' })
  @IsInt({
    each: true,
    message: 'cada item de entregaIds deve ser um número inteiro',
  })
  entregaIds: number[];

  @IsOptional()
  @Aparado()
  @IsString({ message: 'descricao deve ser um texto' })
  @MaxLength(120, { message: 'descricao deve ter no máximo 120 caracteres' })
  descricao?: string;
}

export class ListarRotasDto extends PaginacaoDto {
  @IsOptional()
  @IsEnum(StatusRota, { message: 'status inválido' })
  status?: StatusRota;

  @IsOptional()
  @EhData('data')
  data?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'veiculoId deve ser um número inteiro' })
  veiculoId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'motoristaId deve ser um número inteiro' })
  motoristaId?: number;
}

export class IniciarRotaDto {
  /** Odômetro do veículo na saída */
  @IsInt({ message: 'kmInicial deve ser um número inteiro' })
  @Min(0, { message: 'kmInicial não pode ser negativo' })
  kmInicial: number;
}

export class ConcluirRotaDto {
  /** Odômetro do veículo na chegada */
  @IsInt({ message: 'kmFinal deve ser um número inteiro' })
  @Min(0, { message: 'kmFinal não pode ser negativo' })
  kmFinal: number;
}
