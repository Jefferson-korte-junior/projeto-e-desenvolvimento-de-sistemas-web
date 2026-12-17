import {
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { Maiusculo } from '../../comum/validacoes';
import { FORMATO_PLACA } from '../../veiculos/dto/veiculo.dto';

// O que o rastreador GPS manda a cada poucos segundos
export class RegistrarPosicaoDto {
  /** Placa do veículo onde o rastreador está */
  @Maiusculo()
  @IsString({ message: 'placa deve ser um texto' })
  @Matches(FORMATO_PLACA, {
    message: 'placa deve estar no formato ABC1234 ou ABC1D23',
  })
  placa: string;

  @IsNumber({}, { message: 'latitude deve ser um número' })
  @Min(-90, { message: 'latitude deve ficar entre -90 e 90' })
  @Max(90, { message: 'latitude deve ficar entre -90 e 90' })
  latitude: number;

  @IsNumber({}, { message: 'longitude deve ser um número' })
  @Min(-180, { message: 'longitude deve ficar entre -180 e 180' })
  @Max(180, { message: 'longitude deve ficar entre -180 e 180' })
  longitude: number;

  /** km/h */
  @IsOptional()
  @IsNumber({}, { message: 'velocidade deve ser um número' })
  @Min(0, { message: 'velocidade não pode ser negativa' })
  @Max(200, { message: 'velocidade deve ser no máximo 200' })
  velocidade?: number;
}
