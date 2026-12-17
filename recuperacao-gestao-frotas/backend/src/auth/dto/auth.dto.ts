import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { EmailNormalizado } from '../../usuarios/dto/usuario.dto';

export class LoginDto {
  /** Ex.: gestor@frotas.com */
  @EmailNormalizado()
  @IsEmail({}, { message: 'email deve ser um e-mail válido' })
  email: string;

  @IsString({ message: 'senha deve ser um texto' })
  @IsNotEmpty({ message: 'senha é obrigatória' })
  @MaxLength(72)
  senha: string;
}

export class TrocarSenhaDto {
  @IsString({ message: 'senhaAtual deve ser um texto' })
  @IsNotEmpty({ message: 'senhaAtual é obrigatória' })
  @MaxLength(72)
  senhaAtual: string;

  @IsString({ message: 'novaSenha deve ser um texto' })
  @MinLength(8, { message: 'novaSenha deve ter no mínimo 8 caracteres' })
  @MaxLength(72, { message: 'novaSenha deve ter no máximo 72 caracteres' })
  novaSenha: string;
}
