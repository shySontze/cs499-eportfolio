import dotenv from 'dotenv';
import { existsSync } from 'node:fs';
import path from 'node:path';
import type { ParameterProvider } from '@/infrastructure/env/schema';

function resolveDefaultEnvFile(): string | undefined {
  const candidates = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), 'backend/.env'),
  ];

  return candidates.find((candidate) => existsSync(candidate));
}

export function loadDotenv(envFilePath?: string): NodeJS.ProcessEnv {
  const resolvedPath = envFilePath ?? resolveDefaultEnvFile();
  dotenv.config(resolvedPath ? { path: resolvedPath } : undefined);
  return process.env;
}

export function createEnvParameterProvider(envSource: NodeJS.ProcessEnv): ParameterProvider {
  return {
    async get(name: string): Promise<string | undefined> {
      return envSource[name];
    },
  };
}

