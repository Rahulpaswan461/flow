import path from "node:path";
import type { NextConfig } from "next";

// Next only reads .env files from apps/web. Also read the monorepo root .env, so keys
// like GROQ_API_KEY can live in one place. Values already set (including apps/web/.env*) win.
for (const file of [
  path.resolve(process.cwd(), "../../.env"),
  path.resolve(process.cwd(), ".env"),
]) {
  try {
    process.loadEnvFile(file);
  } catch {
    // Missing file: nothing to load.
  }
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
};

export default nextConfig;
