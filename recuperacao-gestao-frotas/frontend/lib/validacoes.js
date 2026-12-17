import { z } from "zod";

// Pedaços de validação (zod) usados nos formulários.
// Os campos do formulário chegam sempre como texto, então aqui o texto
// vira número e o campo vazio vira undefined (e não vai para a API).
// A API valida tudo de novo: isto aqui é só para avisar antes de enviar.

const vazioParaUndefined = (valor) =>
  valor === "" || valor === null || valor === undefined ? undefined : valor;

// texto obrigatório
export function texto(mensagem, maximo = 200) {
  return z
    .string()
    .trim()
    .min(1, mensagem)
    .max(maximo, `No máximo ${maximo} caracteres.`);
}

// texto que pode ficar vazio
export function textoOpcional(maximo = 200) {
  return z.preprocess(
    (valor) => vazioParaUndefined(typeof valor === "string" ? valor.trim() : valor),
    z.string().max(maximo, `No máximo ${maximo} caracteres.`).optional(),
  );
}

// número obrigatório, com mínimo e máximo
export function numero(mensagem, { minimo = 0, maximo, inteiro = false } = {}) {
  let esquema = z.number({ error: mensagem });
  if (inteiro) esquema = esquema.int("Use um número inteiro.");
  esquema = esquema.min(minimo, `O mínimo é ${minimo}.`);
  if (maximo !== undefined) esquema = esquema.max(maximo, `O máximo é ${maximo}.`);

  return z.preprocess((valor) => {
    const limpo = vazioParaUndefined(valor);
    return limpo === undefined ? undefined : Number(limpo);
  }, esquema);
}

// número que pode ficar vazio
export function numeroOpcional({ minimo = 0, maximo, inteiro = false } = {}) {
  let esquema = z.number({ error: "Digite um número." });
  if (inteiro) esquema = esquema.int("Use um número inteiro.");
  esquema = esquema.min(minimo, `O mínimo é ${minimo}.`);
  if (maximo !== undefined) esquema = esquema.max(maximo, `O máximo é ${maximo}.`);

  return z.preprocess((valor) => {
    const limpo = vazioParaUndefined(valor);
    return limpo === undefined ? undefined : Number(limpo);
  }, esquema.optional());
}

// data do <input type="date"> (AAAA-MM-DD)
export function data(mensagem) {
  return z.string().regex(/^\d{4}-\d{2}-\d{2}$/, mensagem);
}

export function dataOpcional() {
  return z.preprocess(
    vazioParaUndefined,
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.").optional(),
  );
}
