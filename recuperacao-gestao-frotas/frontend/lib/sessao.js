import { createHmac, timingSafeEqual } from "node:crypto";

// Coisas da sessão que só rodam no servidor do Next (proxy.js e as rotas
// de app/api). Este arquivo nunca vai para o navegador.

// O token fica num cookie httpOnly: o JavaScript da página não consegue
// ler, então um script malicioso não rouba a sessão.
export const NOME_DO_COOKIE = "frotas_token";

export const API_URL = process.env.API_URL || "http://localhost:3001";

// Confere o JWT que a API gerou: a assinatura (HMAC SHA-256 com o mesmo
// JWT_SECRET do backend) e se ainda está na validade.
// Devolve o conteúdo do token ({ sub, email, papel }) ou null.
export function conferirToken(token) {
  const segredo = process.env.JWT_SECRET;
  if (!token || !segredo) return null;

  const [cabecalho, conteudo, assinatura] = token.split(".");
  if (!cabecalho || !conteudo || !assinatura) return null;

  const esperada = createHmac("sha256", segredo)
    .update(`${cabecalho}.${conteudo}`)
    .digest("base64url");

  // timingSafeEqual compara sem deixar o tempo da comparação mostrar
  // quantos caracteres batem
  const recebida = Buffer.from(assinatura);
  const certa = Buffer.from(esperada);
  if (recebida.length !== certa.length || !timingSafeEqual(recebida, certa)) {
    return null;
  }

  try {
    const dados = JSON.parse(Buffer.from(conteudo, "base64url").toString("utf8"));
    if (typeof dados.exp !== "number" || dados.exp * 1000 <= Date.now()) {
      return null;
    }
    return dados;
  } catch {
    return null;
  }
}
