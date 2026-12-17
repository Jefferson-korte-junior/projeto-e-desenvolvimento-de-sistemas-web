import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsNotEmpty,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Aparado } from '../../comum/validacoes';
import { CriarEntregaDto } from '../../entregas/dto/entrega.dto';

// Um pedido do ERP é uma entrega com o número do pedido de lá
export class PedidoErpDto extends CriarEntregaDto {
  /** Número do pedido no ERP (não pode repetir) */
  @Aparado()
  @IsString({ message: 'codigo deve ser um texto' })
  @IsNotEmpty({ message: 'codigo é obrigatório' })
  @MaxLength(40, { message: 'codigo deve ter no máximo 40 caracteres' })
  codigo: string;
}

export class ImportarPedidosDto {
  @IsArray({ message: 'pedidos deve ser uma lista' })
  @ArrayNotEmpty({ message: 'envie pelo menos um pedido' })
  @ArrayMaxSize(100, { message: 'no máximo 100 pedidos por envio' })
  @ValidateNested({ each: true })
  @Type(() => PedidoErpDto)
  pedidos: PedidoErpDto[];
}
