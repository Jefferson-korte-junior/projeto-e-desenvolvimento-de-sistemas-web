import "./globals.css";
// CSS do mapa (Leaflet). Fica aqui para valer em qualquer tela com mapa.
import "leaflet/dist/leaflet.css";
import Navbar from "@/components/Navbar";

export const metadata = {
  title: "Frotas e Logística",
  description: "Sistema de gerenciamento de frotas e logística",
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-slate-100 text-slate-800">
        <Navbar />
        <main className="mx-auto max-w-6xl p-4">{children}</main>
      </body>
    </html>
  );
}
