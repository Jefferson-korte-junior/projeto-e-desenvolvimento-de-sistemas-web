import type { Request } from 'express';
import { Papel } from './papel.enum';

// O que vai dentro do JWT. Só o necessário: quem é (sub), o e-mail e o
// papel, que é o que os guards usam para decidir o que pode.
export interface UsuarioToken {
  sub: number;
  email: string;
  papel: Papel;
}

// Requisição depois de passar pelo AuthGuard
export interface RequisicaoAutenticada extends Request {
  usuario?: UsuarioToken;
}
