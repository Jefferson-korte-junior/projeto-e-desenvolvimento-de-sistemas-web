import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Aparado } from '../validacoes';

// Corpo dos cancelamentos (rota, entrega e manutenção).
// Cancelar sem dizer o motivo não pode.
export class MotivoDto {
  /** Por que está sendo cancelado */
  @Aparado()
  @IsString({ message: 'motivo deve ser um texto' })
  @IsNotEmpty({ message: 'motivo é obrigatório' })
  @MaxLength(200, { message: 'motivo deve ter no máximo 200 caracteres' })
  motivo: string;
}
