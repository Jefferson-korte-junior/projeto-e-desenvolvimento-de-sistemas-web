import { redirect } from "next/navigation";

// O proxy.js já manda cada perfil para a tela dele. Se por algum motivo
// alguém cair aqui, vai para o login.
export default function Inicio() {
  redirect("/login");
}
