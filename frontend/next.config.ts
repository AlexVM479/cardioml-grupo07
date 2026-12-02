import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Evita que `next dev` cree un archivo AGENTS.md en la carpeta del proyecto
  agentRules: false,
};

export default nextConfig;
