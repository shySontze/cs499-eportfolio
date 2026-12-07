import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { Model, Sequelize } from 'sequelize';

const MODEL_FILE_PATTERN = /(?:^model\..*|.*\.model)\.(?:[cm]?js|ts)$/i;
const SKIP_SEGMENTS = /node_modules|dist|\.git|docs|infrastructure|coverage|tests/i;

export async function discoverModelFiles(rootDir: string): Promise<string[]> {
  const entries = await readdir(rootDir, { withFileTypes: true }).catch(() => []);
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(rootDir, entry.name);
    if (SKIP_SEGMENTS.test(fullPath)) {
      continue;
    }

    if (entry.isDirectory()) {
      files.push(...(await discoverModelFiles(fullPath)));
      continue;
    }

    if (MODEL_FILE_PATTERN.test(entry.name)) {
      files.push(fullPath);
    }
  }

  return files;
}

export async function importModels(sequelize: Sequelize, rootDir: string): Promise<string[]> {
  const importedModels: string[] = [];
  const modelFiles = await discoverModelFiles(rootDir);

  for (const file of modelFiles) {
    try {
      const loadedModule = await import(file);
      const candidates = [
        loadedModule.default,
        ...Object.values(loadedModule),
      ].filter(Boolean);

      let imported = false;
      for (const exported of candidates) {
        if (typeof exported === 'function' && typeof (exported as any).initModel === 'function') {
          (exported as any).initModel(sequelize);
          importedModels.push(path.basename(file));
          imported = true;
          break;
        }

        if (typeof exported === 'function' && !(exported.prototype instanceof Model)) {
          await (exported as any)(sequelize);
          importedModels.push(path.basename(file));
          imported = true;
          break;
        }

        if (typeof exported === 'function' && exported.prototype instanceof Model) {
          const maybeModel = exported as typeof Model & { initModel?: (db: Sequelize) => void };
          if (typeof maybeModel.initModel === 'function') {
            maybeModel.initModel(sequelize);
            importedModels.push(path.basename(file));
            imported = true;
            break;
          }
        }

        if (exported && typeof exported === 'object' && 'sequelize' in exported && 'rawAttributes' in exported) {
          importedModels.push(path.basename(file));
          imported = true;
          break;
        }
      }
    } catch (err) {
      console.error(`Failed to load model from ${file}:`, err);
    }
  }

  return importedModels;
}
