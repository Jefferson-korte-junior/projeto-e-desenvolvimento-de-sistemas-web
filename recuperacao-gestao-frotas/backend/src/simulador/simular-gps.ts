import { distanciaKm, Ponto } from '../comum/utils/distancia';

// npm run simular-gps (com a API ligada em outro terminal)
//
// Faz o papel do rastreador GPS que fica dentro de cada veículo (RF5).
// A cada 3 segundos pergunta para a API quais rotas estão em andamento e
// manda uma posição nova de cada veículo, um pouco mais perto da próxima
// entrega. Quando chega no endereço ele fica parado até o motorista
// registrar a entrega no sistema, aí segue para a próxima.
//
// É uma simulação acelerada: anda 250 m a cada 3 segundos para dar para
// ver o veículo se mexendo no mapa durante a apresentação.

const INTERVALO_MS = 3000;
const PASSO_KM = 0.25;

interface RotaParaSimular {
  rotaId: number;
  placa: string;
  posicaoAtual: Ponto;
  destino: Ponto & { nome: string };
}

try {
  process.loadEnvFile('.env');
} catch {
  // sem .env: valem os valores padrão abaixo
}

const API = `http://localhost:${process.env.PORT ?? 3001}`;
const CHAVE = process.env.CHAVE_RASTREADOR;

if (!CHAVE) {
  console.error('Defina CHAVE_RASTREADOR no .env (a mesma que a API usa).');
  process.exit(1);
}

const cabecalhos = {
  'content-type': 'application/json',
  'x-chave-integracao': CHAVE,
};

// Anda PASSO_KM em linha reta na direção do destino.
// Se o destino está mais perto que isso, chega nele.
function proximoPonto(atual: Ponto, destino: Ponto): Ponto {
  const falta = distanciaKm(atual, destino);
  if (falta <= PASSO_KM) {
    return { latitude: destino.latitude, longitude: destino.longitude };
  }

  const fracao = PASSO_KM / falta;
  return {
    latitude: atual.latitude + (destino.latitude - atual.latitude) * fracao,
    longitude: atual.longitude + (destino.longitude - atual.longitude) * fracao,
  };
}

// velocidade de mentira entre 45 e 80 km/h, só para aparecer no mapa
function velocidadeAleatoria(): number {
  return Math.round(45 + Math.random() * 35);
}

async function rodada() {
  const resposta = await fetch(`${API}/rastreamento/simulador/rotas`, {
    headers: cabecalhos,
  });
  if (!resposta.ok) {
    console.error(
      `A API respondeu ${resposta.status}. Confira a CHAVE_RASTREADOR do .env.`,
    );
    return;
  }

  const corpo = (await resposta.json()) as { dados: RotaParaSimular[] };
  const rotas = corpo.dados;
  if (rotas.length === 0) {
    console.log(
      'Nenhuma rota em andamento. Esperando um motorista iniciar uma rota...',
    );
    return;
  }

  for (const rota of rotas) {
    const parado = distanciaKm(rota.posicaoAtual, rota.destino) < 0.01;
    const ponto = parado
      ? rota.posicaoAtual
      : proximoPonto(rota.posicaoAtual, rota.destino);

    const envio = await fetch(`${API}/rastreamento/posicoes`, {
      method: 'POST',
      headers: cabecalhos,
      body: JSON.stringify({
        placa: rota.placa,
        latitude: ponto.latitude,
        longitude: ponto.longitude,
        velocidade: parado ? 0 : velocidadeAleatoria(),
      }),
    });

    if (!envio.ok) {
      const erro = (await envio.json().catch(() => null)) as {
        erro?: { mensagem?: string };
      } | null;
      console.error(
        `${rota.placa}: posição recusada (${envio.status}) ${erro?.erro?.mensagem ?? ''}`,
      );
      continue;
    }

    const falta = distanciaKm(ponto, rota.destino);
    const situacao = parado
      ? `parado em ${rota.destino.nome}, esperando o motorista registrar`
      : `indo para ${rota.destino.nome}, faltam ${falta.toFixed(1)} km`;
    console.log(`${rota.placa} (rota ${rota.rotaId}): ${situacao}`);
  }
}

async function simular() {
  console.log(
    `Simulador de GPS mandando posições para ${API} a cada ${INTERVALO_MS / 1000} s. Ctrl+C para parar.`,
  );

  // uma rodada de cada vez: a próxima só começa depois que a anterior acabar
  while (true) {
    try {
      await rodada();
    } catch {
      console.error(
        `Não consegui falar com a API em ${API}. Ela está ligada? Tentando de novo...`,
      );
    }
    await new Promise((fim) => setTimeout(fim, INTERVALO_MS));
  }
}

void simular();
