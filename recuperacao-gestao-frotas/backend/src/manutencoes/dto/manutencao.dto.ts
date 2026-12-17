import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginacaoDto } from '../../comum/dto/paginacao.dto';
import { Aparado, EhData } from '../../comum/validacoes';
import { StatusManutencao, TipoManutencao } from '../manutencao.enums';

export class CriarManutencaoDto {
  @IsInt({ message: 'veiculoId deve ser um número inteiro' })
  veiculoId: number;

  @IsEnum(TipoManutencao, { message: 'tipo deve ser PREVENTIVA ou CORRETIVA' })
  tipo: TipoManutencao;

  @Aparado()
  @IsString({ message: 'descricao deve ser um texto' })
  @IsNotEmpty({ message: 'descricao é obrigatória' })
  @MaxLength(200, { message: 'descricao deve ter no máximo 200 caracteres' })
  descricao: string;

  /** Preventiva precisa dele ou do kmPrevisto */
  @IsOptional()
  @EhData('dataPrevista')
  dataPrevista?: string;

  /** Km do odômetro em que a revisão vence */
  @IsOptional()
  @IsInt({ message: 'kmPrevisto deve ser um número inteiro' })
  @Min(1, { message: 'kmPrevisto deve ser maior que zero' })
  kmPrevisto?: number;
}

export class ListarManutencoesDto extends PaginacaoDto {
  @IsOptional()
  @IsEnum(StatusManutencao, { message: 'status inválido' })
  status?: StatusManutencao;

  @IsOptional()
  @IsEnum(TipoManutencao, { message: 'tipo inválido' })
  tipo?: TipoManutencao;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'veiculoId deve ser um número inteiro' })
  veiculoId?: number;
}

const MENSAGEM_DINHEIRO = 'deve ser um valor em reais com até 2 casas';

export class CriarServicoDto {
  @Aparado()
  @IsString({ message: 'descricao deve ser um texto' })
  @IsNotEmpty({ message: 'descricao é obrigatória' })
  @MaxLength(200, { message: 'descricao deve ter no máximo 200 caracteres' })
  descricao: string;

  /** Peças usadas. Ex.: "2 pastilhas de freio, 1 disco" */
  @IsOptional()
  @Aparado()
  @IsString({ message: 'pecas deve ser um texto' })
  @MaxLength(300, { message: 'pecas deve ter no máximo 300 caracteres' })
  pecas?: string;

  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: `custoPecas ${MENSAGEM_DINHEIRO}` },
  )
  @Min(0, { message: 'custoPecas não pode ser negativo' })
  @Max(1000000, { message: 'custoPecas deve ser no máximo 1000000' })
  custoPecas: number;

  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: `custoMaoObra ${MENSAGEM_DINHEIRO}` },
  )
  @Min(0, { message: 'custoMaoObra não pode ser negativo' })
  @Max(1000000, { message: 'custoMaoObra deve ser no máximo 1000000' })
  custoMaoObra: number;
}

export class ConcluirManutencaoDto {
  @IsOptional()
  @Aparado()
  @IsString({ message: 'observacao deve ser um texto' })
  @MaxLength(300, { message: 'observacao deve ter no máximo 300 caracteres' })
  observacao?: string;

  /** Já agenda a próxima revisão preventiva para esse dia */
  @IsOptional()
  @EhData('proximaData')
  proximaData?: string;

  /** ...ou para quando o veículo chegar nesse km */
  @IsOptional()
  @IsInt({ message: 'proximoKm deve ser um número inteiro' })
  @Min(1, { message: 'proximoKm deve ser maior que zero' })
  proximoKm?: number;
}
