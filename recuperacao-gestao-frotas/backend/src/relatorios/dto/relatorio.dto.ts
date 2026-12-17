import { IsIn, IsOptional } from 'class-validator';
import { PeriodoDto } from '../../comum/dto/periodo.dto';

export class RelatorioDto extends PeriodoDto {
  /** json (padrão) ou csv para baixar a planilha */
  @IsOptional()
  @IsIn(['json', 'csv'], { message: 'formato deve ser json ou csv' })
  formato?: 'json' | 'csv';
}
