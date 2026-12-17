import { cookies } from "next/headers";
import { API_URL, NOME_DO_COOKIE } from "@/lib/sessao";

// /api/qualquer/coisa -> API/qualquer/coisa
//
// As telas não chamam a API direto. Elas chamam o próprio Next em /api e
// esta rota repassa a chamada, colocando o token que está no cookie.
// Assim o token nunca fica visível para o JavaScript da página.
// Funciona para JSON, upload de arquivo (multipart) e download (PDF, CSV).
async function repassar(request, { params }) {
  const { caminho } = await params;
  const token = (await cookies()).get(NOME_DO_COOKIE)?.value;

  // O Next já resolve /api/x/../y antes de chegar aqui. Mesmo assim, se um
  // pedaço chegar como "." ou "..", a chamada nem é repassada, porque o
  // fetch mudaria o caminho lá na API.
  if (caminho.some((parte) => parte === "." || parte === "..")) {
    return Response.json(
      { sucesso: false, erro: { status: 400, mensagem: "Caminho inválido." } },
      { status: 400 },
    );
  }

  const url = `${API_URL}/${caminho.map(encodeURIComponent).join("/")}${request.nextUrl.search}`;

  const cabecalhos = {};
  const tipo = request.headers.get("content-type");
  if (tipo) cabecalhos["content-type"] = tipo;
  if (token) cabecalhos.authorization = `Bearer ${token}`;

  const temCorpo = request.method !== "GET" && request.method !== "HEAD";

  let resposta;
  try {
    resposta = await fetch(url, {
      method: request.method,
      headers: cabecalhos,
      // o corpo vai do jeito que chegou (o multipart continua com a boundary)
      body: temCorpo ? await request.arrayBuffer() : undefined,
      cache: "no-store",
    });
  } catch {
    return Response.json(
      {
        sucesso: false,
        erro: { status: 503, mensagem: "A API não está respondendo. Confira se o backend está ligado." },
      },
      { status: 503 },
    );
  }

  // só os cabeçalhos que a tela usa: tipo do conteúdo e nome do arquivo
  const saida = new Headers();
  for (const nome of ["content-type", "content-disposition"]) {
    const valor = resposta.headers.get(nome);
    if (valor) saida.set(nome, valor);
  }

  return new Response(resposta.status === 204 ? null : resposta.body, {
    status: resposta.status,
    headers: saida,
  });
}

export const GET = repassar;
export const POST = repassar;
export const PATCH = repassar;
export const DELETE = repassar;
