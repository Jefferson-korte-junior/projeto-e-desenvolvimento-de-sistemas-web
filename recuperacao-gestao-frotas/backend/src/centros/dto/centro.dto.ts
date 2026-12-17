import { PartialType } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Aparado, Maiusculo } from '../../comum/validacoes';

export class CriarCentroDto {
  @Aparado()
  @IsString({ message: 'nome deve ser um texto' })
  @IsNotEmpty({ message: 'nome é obrigatório' })
  @MaxLength(100)
  nome: string;

  @Aparado()
  @IsString({ message: 'cidade deve ser um texto' })
  @IsNotEmpty({ message: 'cidade é obrigatória' })
  @MaxLength(100)
  cidade: string;

  /** Sigla do estado, ex.: PR */
  @Maiusculo()
  @IsString()
  @Length(2, 2, { message: 'uf deve ter 2 letras' })
  @Matches(/^[A-Z]{2}$/, { message: 'uf deve ter 2 letras' })
  uf: string;

  @IsOptional()
  @Aparado()
  @IsString()
  @MaxLength(200)
  endereco?: string;

  @IsNumber({}, { message: 'latitude deve ser um número' })
  @Min(-90, { message: 'latitude deve estar entre -90 e 90' })
  @Max(90, { message: 'latitude deve estar entre -90 e 90' })
  latitude: number;

  @IsNumber({}, { message: 'longitude deve ser um número' })
  @Min(-180, { message: 'longitude deve estar entre -180 e 180' })
  @Max(180, { message: 'longitude deve estar entre -180 e 180' })
  longitude: number;
}

// No PATCH todos os campos são opcionais, mas null continua recusado
export class AtualizarCentroDto extends PartialType(CriarCentroDto, {
  skipNullProperties: false,
}) {}
