"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "./api";

// Hook que busca dados da API quando a tela abre e de novo toda vez que
// o caminho muda (por exemplo quando troca um filtro ou a página da lista).
// recarregar() busca de novo depois de salvar alguma coisa.
export function useRequisicao(caminho) {
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    if (!caminho) return;

    let ignorar = false;
    setCarregando(true);

    api(caminho)
      .then((resposta) => {
        if (ignorar) return;
        setDados(resposta);
        setErro("");
      })
      .catch((e) => {
        if (!ignorar) setErro(e.message);
      })
      .finally(() => {
        if (!ignorar) setCarregando(false);
      });

    // cleanup: se o caminho mudar antes da resposta chegar, a resposta
    // velha é ignorada (senão ela poderia sobrescrever a nova)
    return () => {
      ignorar = true;
    };
  }, [caminho, versao]);

  const recarregar = useCallback(() => setVersao((v) => v + 1), []);

  return { dados, erro, carregando, recarregar };
}
