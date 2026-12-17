"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { rotulo } from "@/lib/formatos";
import { MENU } from "@/lib/perfis";

// Barra de cima com o nome de quem entrou e o menu do perfil dele.
// Na tela de login ela não aparece.
export default function Navbar() {
  const pathname = usePathname();
  const [usuario, setUsuario] = useState(null);
  const [alertas, setAlertas] = useState(0);

  useEffect(() => {
    if (pathname === "/login" || usuario) return;
    api("/auth/eu")
      .then(setUsuario)
      .catch(() => {});
  }, [pathname, usuario]);

  // RF10: o número de alertas aparece do lado de "Alertas" no menu.
  // Busca de novo a cada troca de página, porque o gestor pode ter
  // acabado de renovar um seguro ou uma CNH
  const vePainelDeAlertas = usuario?.papel === "GESTOR" || usuario?.papel === "ADMIN";
  useEffect(() => {
    if (!vePainelDeAlertas) return;
    api("/alertas")
      .then((dados) => setAlertas(dados.resumo.total))
      .catch(() => {});
  }, [vePainelDeAlertas, pathname]);

  if (pathname === "/login") return null;

  const menu = usuario ? MENU[usuario.papel] ?? [] : [];

  // o item marcado é o que mais combina com o endereço atual
  // (em /gestao/veiculos/3 fica marcado "Veículos" e não "Painel")
  const ativo = menu
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  async function sair() {
    await fetch("/api/auth/sair", { method: "POST" });
    window.location.href = "/login";
  }

  return (
    <header className="bg-blue-800 text-white shadow print:hidden">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <span className="text-lg font-bold">Frotas e Logística</span>

        {usuario && (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span>
              {usuario.nome}{" "}
              <span className="text-blue-200">({rotulo(usuario.papel)})</span>
            </span>
            <Link href="/senha" className="text-blue-100 hover:underline">
              Trocar senha
            </Link>
            <button onClick={sair} className="cursor-pointer rounded bg-blue-950 px-3 py-1 hover:bg-black">
              Sair
            </button>
          </div>
        )}
      </div>

      {menu.length > 0 && (
        <nav className="bg-blue-700">
          <div className="mx-auto flex max-w-6xl flex-wrap gap-1 px-4 py-1.5">
            {menu.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={
                  item.href === ativo
                    ? "rounded bg-white px-3 py-1.5 text-sm font-semibold text-blue-800"
                    : "rounded px-3 py-1.5 text-sm text-blue-50 hover:bg-blue-600"
                }
              >
                {item.texto}
                {item.href === "/gestao/alertas" && alertas > 0 && (
                  <span className="ml-1.5 rounded-full bg-red-600 px-1.5 py-0.5 text-xs font-bold text-white">
                    {alertas}
                  </span>
                )}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
