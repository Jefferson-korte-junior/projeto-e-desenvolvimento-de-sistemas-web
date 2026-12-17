import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginacaoDto } from '../../comum/dto/paginacao.dto';
import { Aparado, EhData } from '../../comum/validacoes';
import { Combustivel } from '../abastecimento.entity';

// O veículo e a rota o servidor descobre sozinho (rota em andamento do motorista)
export class RegistrarAbastecimentoDto {
  @IsEnum(Combustivel, {
    message: 'combustivel deve ser DIESEL, GASOLINA ou ETANOL',
  })
  combustivel: Combustivel;

  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'litros deve ser um número com até 2 casas' },
  )
  @Min(0.01, { message: 'litros deve ser maior que zero' })
  @Max(1500, { message: 'litros deve ser no máximo 1500' })
  litros: number;

  /** Valor pago, em reais */
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'valorTotal deve ser um número com até 2 casas' },
  )
  @Min(0.01, { message: 'valorTotal deve ser maior que zero' })
  @Max(100000, { message: 'valorTotal deve ser no máximo 100000' })
  valorTotal: number;

  /** Odômetro do veículo na hora de abastecer */
  @IsInt({ message: 'kmOdometro deve ser um número inteiro' })
  @Min(0, { message: 'kmOdometro não pode ser negativo' })
  kmOdometro: number;

  @IsOptional()
  @Aparado()
  @IsString({ message: 'posto deve ser um texto' })
  @MaxLength(100, { message: 'posto deve ter no máximo 100 caracteres' })
  posto?: string;
}

export class ListarAbastecimentosDto extends PaginacaoDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'veiculoId deve ser um número inteiro' })
  veiculoId?: number;

  /** Ignorado quando quem pede é o próprio motorista */
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'motoristaId deve ser um número inteiro' })
  motoristaId?: number;

  @IsOptional()
  @EhData('de')
  de?: string;

  @IsOptional()
  @EhData('ate')
  ate?: string;
}
