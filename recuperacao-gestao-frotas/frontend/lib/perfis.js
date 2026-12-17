// O que cada perfil enxerga no sistema. Usado pelo proxy.js (para
// bloquear a tela errada) e pelo Navbar (para montar o menu).

// tela inicial de cada perfil depois do login
export const INICIO_DO_PAPEL = {
  MOTORISTA: "/motorista",
  OPERADOR: "/operacao",
  GESTOR: "/gestao",
  MECANICO: "/oficina",
  ADMIN: "/gestao",
};

// quem pode abrir cada parte do sistema
export const AREAS = [
  { prefixo: "/motorista", papeis: ["MOTORISTA"] },
  { prefixo: "/operacao", papeis: ["OPERADOR", "GESTOR", "ADMIN"] },
  { prefixo: "/relatorios", papeis: ["OPERADOR", "GESTOR", "ADMIN"] },
  { prefixo: "/gestao", papeis: ["GESTOR", "ADMIN"] },
  { prefixo: "/oficina", papeis: ["MECANICO"] },
  { prefixo: "/admin", papeis: ["ADMIN"] },
];

const MENU_GESTAO = [
  { href: "/gestao", texto: "Painel" },
  { href: "/gestao/alertas", texto: "Alertas" },
  { href: "/operacao", texto: "Mapa" },
  { href: "/operacao/rotas", texto: "Rotas" },
  { href: "/operacao/entregas", texto: "Entregas" },
  { href: "/gestao/veiculos", texto: "Veículos" },
  { href: "/gestao/motoristas", texto: "Motoristas" },
  { href: "/gestao/manutencoes", texto: "Manutenções" },
  { href: "/gestao/abastecimentos", texto: "Abastecimentos" },
  { href: "/relatorios", texto: "Relatórios" },
];

export const MENU = {
  MOTORISTA: [
    { href: "/motorista", texto: "Minha rota" },
    { href: "/motorista/abastecimento", texto: "Abastecimento" },
    { href: "/motorista/meus-dados", texto: "Meus dados" },
  ],
  OPERADOR: [
    { href: "/operacao", texto: "Mapa" },
    { href: "/operacao/rotas", texto: "Rotas" },
    { href: "/operacao/entregas", texto: "Entregas" },
    { href: "/relatorios", texto: "Relatório" },
  ],
  GESTOR: MENU_GESTAO,
  MECANICO: [{ href: "/oficina", texto: "Manutenções" }],
  ADMIN: [
    ...MENU_GESTAO,
    { href: "/admin/usuarios", texto: "Usuários" },
    { href: "/admin/centros", texto: "Centros" },
  ],
};
