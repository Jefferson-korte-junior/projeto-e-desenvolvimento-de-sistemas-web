import { UnprocessableEntityException } from '@nestjs/common';
import { IsOptional } from 'class-validator';
import { diasEntre, hojeLocal, somarDias } from '../utils/datas';
import { EhData } from '../validacoes';

// Período dos indicadores e relatórios (?de=2026-12-01&ate=2026-12-16)
export class PeriodoDto {
  /** Data inicial (AAAA-MM-DD). Sem ela, 30 dias antes da final. */
  @IsOptional()
  @EhData('de')
  de?: string;

  /** Data final (AAAA-MM-DD). Sem ela, hoje. */
  @IsOptional()
  @EhData('ate')
  ate?: string;
}

// Sem datas, o padrão são os últimos 30 dias, contando hoje
export function resolverPeriodo(dto: PeriodoDto): { de: string; ate: string } {
  const ate = dto.ate ?? hojeLocal();
  const de = dto.de ?? somarDias(ate, -29);

  if (ate < de) {
    throw new UnprocessableEntityException(
      'A data final precisa ser igual ou depois da inicial.',
    );
  }
  // período grande demais deixaria o gráfico ilegível e a consulta pesada
  if (diasEntre(de, ate) > 366) {
    throw new UnprocessableEntityException(
      'O período pode ter no máximo 1 ano.',
    );
  }

  return { de, ate };
}
