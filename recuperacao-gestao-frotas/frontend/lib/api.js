// Todas as telas chamam a API por esta função. O caminho é o mesmo da
// API, por exemplo api("/veiculos"), mas a chamada passa pelo Next em
// /api, que coloca o token do cookie (veja app/api/[...caminho]/route.js).
//
// Devolve só os "dados" da resposta. Se der erro, lança um Error com a
// mensagem que a API mandou, para a tela mostrar.
export async function api(caminho, { metodo = "GET", corpo } = {}) {
  const opcoes = { method: metodo, headers: {} };

  if (corpo instanceof FormData) {
    // upload de arquivo: o navegador monta o multipart sozinho
    opcoes.body = corpo;
  } else if (corpo !== undefined) {
    opcoes.headers["content-type"] = "application/json";
    opcoes.body = JSON.stringify(corpo);
  }

  const resposta = await fetch(`/api${caminho}`, opcoes);

  // a sessão venceu (o token dura 1 hora): apaga o cookie e volta para o
  // login. Sem apagar, o proxy.js mandaria de volta para a tela inicial.
  if (resposta.status === 401) {
    await fetch("/api/auth/sair", { method: "POST" });
    window.location.href = "/login";
    throw new Error("Sua sessão expirou. Entre de novo.");
  }

  if (resposta.status === 204) return null;

  const json = await resposta.json().catch(() => null);
  if (!resposta.ok) {
    const erro = new Error(json?.erro?.mensagem ?? "Algo deu errado. Tente de novo.");
    erro.detalhes = json?.erro?.detalhes ?? [];
    erro.codigo = json?.erro?.codigo;
    throw erro;
  }
  return json.dados;
}

// monta a query string só com os filtros preenchidos
// ex.: comFiltros("/veiculos", { busca: "rha", tipo: "" }) -> "/veiculos?busca=rha"
export function comFiltros(caminho, filtros) {
  const params = new URLSearchParams();
  for (const [nome, valor] of Object.entries(filtros)) {
    if (valor !== "" && valor !== undefined && valor !== null && valor !== false) {
      params.set(nome, String(valor));
    }
  }
  const query = params.toString();
  return query ? `${caminho}?${query}` : caminho;
}
