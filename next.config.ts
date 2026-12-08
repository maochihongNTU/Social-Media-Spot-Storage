import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

export const SERVER_ACTION_BODY_SIZE_LIMIT = "8mb" as const;

function parseOriginList(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

export function createNextConfig(phase: string): NextConfig {
  const isDevServer = phase === PHASE_DEVELOPMENT_SERVER;

  if (isDevServer) {
    const devOrigins = Array.from(
      new Set([
        "localhost:3000",
        "127.0.0.1:3000",
        ...parseOriginList(process.env.DEV_ALLOWED_ORIGINS),
      ])
    );

    return {
      allowedDevOrigins: devOrigins,
      experimental: {
        serverActions: {
          bodySizeLimit: SERVER_ACTION_BODY_SIZE_LIMIT,
          allowedOrigins: devOrigins,
        },
      },
    };
  }

  const prodAllowedOrigins = parseOriginList(
    process.env.SERVER_ACTIONS_ALLOWED_ORIGINS
  );

  return {
    experimental: {
      serverActions: {
        bodySizeLimit: SERVER_ACTION_BODY_SIZE_LIMIT,
        ...(prodAllowedOrigins.length > 0
          ? { allowedOrigins: prodAllowedOrigins }
          : {}),
      },
    },
  };
}

export default createNextConfig;
