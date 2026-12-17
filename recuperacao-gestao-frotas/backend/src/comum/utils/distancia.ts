export interface Ponto {
  latitude: number;
  longitude: number;
}

const RAIO_DA_TERRA_KM = 6371;

function emRadianos(graus: number): number {
  return (graus * Math.PI) / 180;
}

// Distância em linha reta entre dois pontos do mapa (fórmula de Haversine).
// A distância pela estrada é sempre um pouco maior, então o "km previsto"
// da rota é uma estimativa.
export function distanciaKm(a: Ponto, b: Ponto): number {
  const dLat = emRadianos(b.latitude - a.latitude);
  const dLon = emRadianos(b.longitude - a.longitude);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(emRadianos(a.latitude)) *
      Math.cos(emRadianos(b.latitude)) *
      Math.sin(dLon / 2) ** 2;

  return 2 * RAIO_DA_TERRA_KM * Math.asin(Math.sqrt(h));
}

// Soma das distâncias de um ponto até o próximo, na ordem da lista
export function distanciaDoTrajeto(pontos: Ponto[]): number {
  let total = 0;
  for (let i = 1; i < pontos.length; i++) {
    total += distanciaKm(pontos[i - 1], pontos[i]);
  }
  return total;
}
