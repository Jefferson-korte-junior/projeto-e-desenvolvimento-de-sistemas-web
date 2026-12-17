/** @type {import('next').NextConfig} */
const nextConfig = {
  // o Next 16 cria sozinho um AGENTS.md na pasta do projeto,
  // estas duas opções desligam isso
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
};

module.exports = nextConfig;
