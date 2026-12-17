import { NextResponse } from "next/server";
import { NOME_DO_COOKIE } from "@/lib/sessao";

// POST /api/auth/sair
// Apaga o cookie com o token. O token em si vence sozinho em 1 hora.
export async function POST() {
  const resposta = NextResponse.json({ sucesso: true, dados: null });
  resposta.cookies.delete(NOME_DO_COOKIE);
  return resposta;
}
