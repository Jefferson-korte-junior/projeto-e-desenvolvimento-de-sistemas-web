import { NextResponse } from "next/server";
import { INICIO_DO_PAPEL } from "@/lib/perfis";
import { API_URL, conferirToken, NOME_DO_COOKIE } from "@/lib/sessao";

// POST /api/auth/login
// Manda e-mail e senha para a API. Se der certo, guarda o token num
// cookie httpOnly e devolve para a tela só o usuário e a tela inicial dele.
export async function POST(request) {
  const corpo = await request.json().catch(() => ({}));

  let resposta;
  try {
    resposta = await fetch(`${API_URL}/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(corpo),
      cache: "no-store",
    });
  } catch {
    return erro(503, "A API não está respondendo. Confira se o backend está ligado.");
  }

  // Se vier algo que não é JSON (uma página de erro de um proxy na frente
  // da API, por exemplo), a tela recebe uma mensagem clara em vez de quebrar.
  const json = await resposta.json().catch(() => null);
  if (!json) {
    return erro(502, "A API respondeu de um jeito inesperado. Tente de novo.");
  }
  if (!resposta.ok) {
    return NextResponse.json(json, { status: resposta.status });
  }

  const { token, expiraEm, usuario } = json.dados;

  // Se o JWT_SECRET do front for diferente do backend, o proxy.js nunca
  // aceitaria o token e a pessoa voltaria sempre para o login. Melhor avisar.
  if (!conferirToken(token)) {
    return erro(
      500,
      "O JWT_SECRET do frontend/.env.local precisa ser igual ao do backend/.env.",
    );
  }

  const saida = NextResponse.json({
    sucesso: true,
    dados: { usuario, inicio: INICIO_DO_PAPEL[usuario.papel] },
  });
  // Com HTTPS o cookie só viaja criptografado. Atrás de um proxy (Nginx,
  // por exemplo) o Next recebe a chamada em http e quem conta que o
  // navegador usou https é o cabeçalho x-forwarded-proto.
  const usandoHttps =
    request.nextUrl.protocol === "https:" ||
    request.headers.get("x-forwarded-proto")?.split(",")[0].trim() === "https";

  saida.cookies.set(NOME_DO_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: usandoHttps,
    path: "/",
    expires: new Date(expiraEm),
  });
  return saida;
}

function erro(status, mensagem) {
  return NextResponse.json(
    { sucesso: false, erro: { status, mensagem } },
    { status },
  );
}
