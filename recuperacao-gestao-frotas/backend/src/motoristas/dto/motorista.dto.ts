import {
  IsEmail,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PaginacaoDto } from '../../comum/dto/paginacao.dto';
import { SituacaoValidade } from '../../comum/tipos/situacao-validade.enum';
import { Aparado, EhBooleano, EhData, Maiusculo } from '../../comum/validacoes';
import { EmailNormalizado } from '../../usuarios/dto/usuario.dto';
import { CATEGORIAS_CNH } from '../cnh';

const MENSAGEM_CATEGORIA = `cnhCategoria deve ser uma destas: ${CATEGORIAS_CNH.join(', ')}`;

// Cria a conta (login) e o cadastro da CNH de uma vez só
export class CriarMotoristaDto {
  @Aparado()
  @IsString({ message: 'nome deve ser um texto' })
  @IsNotEmpty({ message: 'nome é obrigatório' })
  @MaxLength(120, { message: 'nome deve ter no máximo 120 caracteres' })
  nome: string;

  /** E-mail de login do motorista */
  @EmailNormalizado()
  @IsEmail({}, { message: 'email deve ser um e-mail válido' })
  @MaxLength(160, { message: 'email deve ter no máximo 160 caracteres' })
  email: string;

  /** Senha inicial (mínimo 8 caracteres) */
  @IsString({ message: 'senha deve ser um texto' })
  @MinLength(8, { message: 'senha deve ter no mínimo 8 caracteres' })
  @MaxLength(72, { message: 'senha deve ter no máximo 72 caracteres' })
  senha: string;

  /** 11 números, sem ponto nem traço */
  @Aparado()
  @Matches(/^\d{11}$/, { message: 'cnhNumero deve ter 11 números' })
  cnhNumero: string;

  /** A, B, C, D, E, AB, AC, AD ou AE */
  @Maiusculo()
  @IsIn(CATEGORIAS_CNH, { message: MENSAGEM_CATEGORIA })
  cnhCategoria: string;

  @EhData('cnhValidade')
  cnhValidade: string;

  @IsOptional()
  @Aparado()
  @IsString({ message: 'telefone deve ser um texto' })
  @MaxLength(20, { message: 'telefone deve ter no máximo 20 caracteres' })
  telefone?: string;
}

// Tudo opcional. O e-mail e a senha não mudam por aqui.
export class AtualizarMotoristaDto {
  @IsOptional()
  @Aparado()
  @IsString({ message: 'nome deve ser um texto' })
  @IsNotEmpty({ message: 'nome não pode ficar vazio' })
  @MaxLength(120, { message: 'nome deve ter no máximo 120 caracteres' })
  nome?: string;

  @IsOptional()
  @Aparado()
  @Matches(/^\d{11}$/, { message: 'cnhNumero deve ter 11 números' })
  cnhNumero?: string;

  @IsOptional()
  @Maiusculo()
  @IsIn(CATEGORIAS_CNH, { message: MENSAGEM_CATEGORIA })
  cnhCategoria?: string;

  /** Nova validade, quando o motorista renova a CNH */
  @IsOptional()
  @EhData('cnhValidade')
  cnhValidade?: string;

  @IsOptional()
  @Aparado()
  @IsString({ message: 'telefone deve ser um texto' })
  @MaxLength(20, { message: 'telefone deve ter no máximo 20 caracteres' })
  telefone?: string;

  /** false desativa o motorista (ele não consegue mais entrar) */
  @IsOptional()
  @EhBooleano('ativo')
  ativo?: boolean;
}

export class ListarMotoristasDto extends PaginacaoDto {
  /** Procura no nome, no e-mail e no número da CNH */
  @IsOptional()
  @IsString()
  busca?: string;

  @IsOptional()
  @IsEnum(SituacaoValidade, {
    message: 'situacaoCnh deve ser VALIDA, VENCE_EM_BREVE ou VENCIDA',
  })
  situacaoCnh?: SituacaoValidade;

  @IsOptional()
  @EhBooleano('ativo')
  ativo?: boolean;
}
