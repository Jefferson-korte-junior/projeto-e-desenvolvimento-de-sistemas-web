import { NextResponse } from "next/server";
import { AREAS, INICIO_DO_PAPEL } from "./lib/perfis";
import { conferirToken, NOME_DO_COOKIE } from "./lib/sessao";

// Roda antes de abrir qualquer tela (no Next 16 o antigo "middleware"
// se chama proxy). Confere o token do cookie e manda cada perfil para as
// telas dele. Quem não entrou vai para o /login.
//
// Isso só organiza a navegação. A segurança de verdade fica na API, que
// confere o token e o papel em toda requisição.
export function proxy(request) {
  const { pathname } = request.nextUrl;
  const usuario = conferirToken(request.cookies.get(NOME_DO_COOKIE)?.value);

  if (pathname === "/login") {
    return usuario
      ? redirecionar(request, INICIO_DO_PAPEL[usuario.papel])
      : NextResponse.next();
  }

  if (!usuario) {
    const resposta = redirecionar(request, "/login");
    // token vencido ou adulterado não fica no navegador
    resposta.cookies.delete(NOME_DO_COOKIE);
    return resposta;
  }

  const area = AREAS.find(
    (a) => pathname === a.prefixo || pathname.startsWith(`${a.prefixo}/`),
  );
  if (pathname === "/" || (area && !area.papeis.includes(usuario.papel))) {
    return redirecionar(request, INICIO_DO_PAPEL[usuario.papel]);
  }

  return NextResponse.next();
}

function redirecionar(request, caminho) {
  return NextResponse.redirect(new URL(caminho, request.url));
}

export const config = {
  // todas as telas, menos /api, os arquivos do Next e os arquivos estáticos
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
