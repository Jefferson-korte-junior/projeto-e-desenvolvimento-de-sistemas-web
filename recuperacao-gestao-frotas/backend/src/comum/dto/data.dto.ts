import { IsOptional } from 'class-validator';
import { EhData } from '../validacoes';

// Query com um dia só (?data=2026-12-16). Sem ela, vale o dia de hoje.
export class DataDto {
  /** Dia no formato AAAA-MM-DD. Sem ele, hoje. */
  @IsOptional()
  @EhData('data')
  data?: string;
}
