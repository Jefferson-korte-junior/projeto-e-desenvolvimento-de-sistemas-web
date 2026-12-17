// Mesma regra do backend (backend/src/motoristas/cnh.ts), usada aqui só
// para a tela de planejar rota já mostrar qual motorista não pode dirigir
// o veículo escolhido. Quem decide de verdade é a API.

export const CATEGORIAS_CNH = ["A", "B", "C", "D", "E", "AB", "AC", "AD", "AE"];

const ORDEM_CARRO = ["B", "C", "D", "E"];

export function categoriaCobre(categoriaCnh, exigida) {
  if (exigida === "A") return categoriaCnh.includes("A");

  // "AD" vira "D", "A" vira "" (só moto)
  const parteCarro = categoriaCnh.replace("A", "");
  if (!parteCarro) return false;
  return ORDEM_CARRO.indexOf(parteCarro) >= ORDEM_CARRO.indexOf(exigida);
}
