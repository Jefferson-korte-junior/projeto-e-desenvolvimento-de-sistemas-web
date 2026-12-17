import { OmitType, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginacaoDto } from '../../comum/dto/paginacao.dto';
import { Aparado, EhBooleano, EhData, Maiusculo } from '../../comum/validacoes';
import { SituacaoVeiculo, TipoVeiculo } from '../veiculo.enums';

// ABC1234 (placa antiga) ou ABC1D23 (Mercosul)
export const FORMATO_PLACA = /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/;
const ANO_MAXIMO = new Date().getFullYear() + 1;

export class CriarVeiculoDto {
  /** ABC1234 ou ABC1D23. Traço e espaço são ignorados. */
  @Maiusculo()
  @IsString({ message: 'placa deve ser um texto' })
  @Matches(FORMATO_PLACA, {
    message: 'placa deve estar no formato ABC1234 ou ABC1D23',
  })
  placa: string;

  @Aparado()
  @IsString({ message: 'marca deve ser um texto' })
  @IsNotEmpty({ message: 'marca é obrigatória' })
  @MaxLength(60)
  marca: string;

  @Aparado()
  @IsString({ message: 'modelo deve ser um texto' })
  @IsNotEmpty({ message: 'modelo é obrigatório' })
  @MaxLength(60)
  modelo: string;

  @IsInt({ message: 'ano deve ser um número inteiro' })
  @Min(1980, { message: 'ano deve ser 1980 ou mais' })
  @Max(ANO_MAXIMO, { message: `ano deve ser no máximo ${ANO_MAXIMO}` })
  ano: number;

  @IsEnum(TipoVeiculo, {
    message: 'tipo deve ser MOTO, CARRO, VAN, CAMINHAO ou CARRETA',
  })
  tipo: TipoVeiculo;

  @IsOptional()
  @IsInt({ message: 'capacidadeKg deve ser um número inteiro' })
  @Min(0)
  capacidadeKg?: number;

  /** Km do odômetro na hora do cadastro. Depois só muda pelas rotas. */
  @IsOptional()
  @IsInt({ message: 'kmAtual deve ser um número inteiro' })
  @Min(0, { message: 'kmAtual não pode ser negativo' })
  kmAtual?: number;

  @IsOptional()
  @EhData('seguroValidade')
  seguroValidade?: string;

  @IsOptional()
  @EhData('licenciamentoValidade')
  licenciamentoValidade?: string;

  /** Centro de distribuição onde o veículo fica */
  @IsInt({ message: 'centroId deve ser um número inteiro' })
  centroId: number;
}

// O km não entra no PATCH: ele só muda pelas rotas e abastecimentos
export class AtualizarVeiculoDto extends PartialType(
  OmitType(CriarVeiculoDto, ['kmAtual'] as const),
  { skipNullProperties: false },
) {
  /** false desativa o veículo (não existe DELETE, para não perder o histórico) */
  @IsOptional()
  @EhBooleano('ativo')
  ativo?: boolean;
}

export class ListarVeiculosDto extends PaginacaoDto {
  /** Procura na placa, na marca e no modelo */
  @IsOptional()
  @IsString()
  busca?: string;

  @IsOptional()
  @IsEnum(TipoVeiculo, { message: 'tipo inválido' })
  tipo?: TipoVeiculo;

  @IsOptional()
  @IsEnum(SituacaoVeiculo, { message: 'situacao inválida' })
  situacao?: SituacaoVeiculo;

  @IsOptional()
  @EhBooleano('ativo')
  ativo?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'centroId deve ser um número inteiro' })
  centroId?: number;
}
