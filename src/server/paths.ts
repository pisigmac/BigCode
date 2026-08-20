import os from 'os';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

/**
 * Returns the central .bigcode directory in the user's home directory (~/.bigcode).
 * Automatically creates the directory if it does not exist.
 */
export function getBigCodeDir(): string {
  const dataDir = process.env.BIGCODE_DATA_DIR || path.join(os.homedir(), '.bigcode');
  if (!fs.existsSync(dataDir)) {
    try {
      fs.mkdirSync(dataDir, { recursive: true });
    } catch (e) {
      // Fallback to process.cwd() if homedir is unwritable
      return process.cwd();
    }
  }
  return dataDir;
}

/**
 * Returns the absolute path for a named file inside the central ~/.bigcode directory.
 */
export function getBigCodeFilePath(filename: string): string {
  return path.join(getBigCodeDir(), filename);
}

/**
 * Returns the absolute path to the project root directory (repository root).
 */
export function getProjectRootDir(): string {
  const currentFile = fileURLToPath(import.meta.url);
  return path.resolve(path.dirname(currentFile), '../../');
}
