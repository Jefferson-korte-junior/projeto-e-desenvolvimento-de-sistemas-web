import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PaginacaoDto } from '../../comum/dto/paginacao.dto';
import { Papel } from '../../comum/tipos/papel.enum';
import { Aparado, EhBooleano } from '../../comum/validacoes';

// e-mail sempre sem espaço e minúsculo, assim "Ana@X.com" e "ana@x.com"
// são a mesma conta
export const EmailNormalizado = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  );

export class CriarUsuarioDto {
  @Aparado()
  @IsString({ message: 'nome deve ser um texto' })
  @IsNotEmpty({ message: 'nome é obrigatório' })
  @MaxLength(120, { message: 'nome deve ter no máximo 120 caracteres' })
  nome: string;

  @EmailNormalizado()
  @IsEmail({}, { message: 'email deve ser um e-mail válido' })
  @MaxLength(160, { message: 'email deve ter no máximo 160 caracteres' })
  email: string;

  /** Senha inicial (mínimo 8 caracteres). A pessoa pode trocar depois. */
  @IsString({ message: 'senha deve ser um texto' })
  @MinLength(8, { message: 'senha deve ter no mínimo 8 caracteres' })
  @MaxLength(72, { message: 'senha deve ter no máximo 72 caracteres' })
  senha: string;

  /** Motorista não entra aqui: ele é cadastrado em /motoristas, com a CNH */
  @IsEnum(Papel, {
    message: 'papel deve ser OPERADOR, GESTOR, MECANICO ou ADMIN',
  })
  papel: Papel;
}

export class AtualizarUsuarioDto {
  @IsOptional()
  @Aparado()
  @IsString({ message: 'nome deve ser um texto' })
  @IsNotEmpty({ message: 'nome não pode ficar vazio' })
  @MaxLength(120, { message: 'nome deve ter no máximo 120 caracteres' })
  nome?: string;

  @IsOptional()
  @IsEnum(Papel, { message: 'papel inválido' })
  papel?: Papel;

  /** false desativa a conta (ela não consegue mais entrar) */
  @IsOptional()
  @EhBooleano('ativo')
  ativo?: boolean;
}

export class ListarUsuariosDto extends PaginacaoDto {
  @IsOptional()
  @IsEnum(Papel, { message: 'papel inválido' })
  papel?: Papel;

  /** Procura no nome e no e-mail */
  @IsOptional()
  @IsString()
  busca?: string;
}
