"use client";

import { useState } from "react";
import Aviso from "./Aviso";

// Formulário pequeno para cancelar alguma coisa (entrega, rota ou
// manutenção). A API exige o motivo.
// aoConfirmar(motivo) faz a chamada. Se der erro, ele aparece aqui mesmo.
export default function FormularioMotivo({ titulo = "Motivo do cancelamento", textoBotao = "Confirmar cancelamento", aoConfirmar, aoFechar }) {
  const [motivo, setMotivo] = useState("");
  const [erro, setErro] = useState(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    if (!motivo.trim()) {
      setErro("Escreva o motivo.");
      return;
    }
    setEnviando(true);
    try {
      await aoConfirmar(motivo.trim());
    } catch (e) {
      setErro(e);
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="mt-2 rounded-md border border-red-200 bg-red-50 p-3">
      <Aviso erro={erro} />
      <label className="rotulo" htmlFor="motivo">
        {titulo}
      </label>
      <textarea
        id="motivo"
        className="campo"
        rows={2}
        maxLength={200}
        value={motivo}
        onChange={(e) => setMotivo(e.target.value)}
        placeholder="Ex.: cliente fechado, endereço não encontrado..."
      />
      <div className="mt-2 flex gap-2">
        <button type="submit" className="botao-perigo botao-pequeno" disabled={enviando}>
          {enviando ? "Enviando..." : textoBotao}
        </button>
        <button type="button" className="botao-claro botao-pequeno" onClick={aoFechar}>
          Voltar
        </button>
      </div>
    </form>
  );
}
