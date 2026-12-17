import {
  applyDecorators,
  BadRequestException,
  ParseIntPipe,
} from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsBoolean, IsDateString, Matches } from 'class-validator';

// Decorators de validação que se repetem em vários DTOs.
// Ficam aqui para não copiar a mesma coisa em todo arquivo.

// Pipe do :id das rotas. "/veiculos/abc" responde 400 em português.
export const ParametroId = new ParseIntPipe({
  exceptionFactory: () =>
    new BadRequestException('O id na URL precisa ser um número inteiro.'),
});

// Data sem hora, no formato AAAA-MM-DD (ex.: 2026-12-16).
// O Matches confere o formato e o IsDateString confere se o dia existe.
export function EhData(campo: string) {
  return applyDecorators(
    Matches(/^\d{4}-\d{2}-\d{2}$/, {
      message: `${campo} deve estar no formato AAAA-MM-DD`,
    }),
    IsDateString(
      { strict: true },
      { message: `${campo} não é uma data válida` },
    ),
  );
}

// Na query string e no formulário com arquivo tudo chega como texto:
// "true" vira true e "false" vira false
export function EhBooleano(campo: string) {
  return applyDecorators(
    Transform(({ value }: { value: unknown }) => {
      if (value === 'true') return true;
      if (value === 'false') return false;
      return value;
    }),
    IsBoolean({ message: `${campo} deve ser true ou false` }),
  );
}

// Tira os espaços das pontas do texto
export const Aparado = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );

// Tira espaços e traços e deixa tudo maiúsculo (placa, categoria da CNH, UF)
export const Maiusculo = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string'
      ? value.replace(/[\s-]/g, '').toUpperCase()
      : value,
  );
