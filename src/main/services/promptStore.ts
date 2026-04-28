/**
 * Custom prompt store — allows white-label deployers to add their own
 * prompts without modifying the built-in prompt library.
 *
 * Custom prompts are stored as JSON in `<userData>/custom-prompts.json`.
 * The renderer merges them with the built-in set (custom prompts appear
 * first and can override built-in ones by matching ID).
 */

import { join } from 'path';
import { existsSync } from 'fs';
import log from 'electron-log/main';
import { getDataDir } from './paths';
import { readJson, writeJsonAtomic } from './atomicJson';

export interface CustomPrompt {
  id: string;
  title: string;
  description: string;
  prompt: string;
  category: string;
  /** Optional URL or data-URI for thumbnail. */
  image?: string;
}

interface CustomPromptStore {
  prompts: CustomPrompt[];
}

function getStorePath(): string {
  return join(getDataDir(), 'custom-prompts.json');
}

export function listCustomPrompts(): CustomPrompt[] {
  const path = getStorePath();
  if (!existsSync(path)) return [];
  try {
    const store = readJson<CustomPromptStore>(path, { prompts: [] });
    return store.prompts;
  } catch (err) {
    log.warn('[promptStore] failed to read custom prompts', err);
    return [];
  }
}

export function saveCustomPrompts(prompts: CustomPrompt[]): void {
  writeJsonAtomic(getStorePath(), { prompts });
}

export function addCustomPrompt(prompt: CustomPrompt): CustomPrompt[] {
  const existing = listCustomPrompts();
  // Replace if same ID exists, otherwise append.
  const index = existing.findIndex((p) => p.id === prompt.id);
  if (index >= 0) {
    existing[index] = prompt;
  } else {
    existing.push(prompt);
  }
  saveCustomPrompts(existing);
  return existing;
}

export function deleteCustomPrompt(id: string): CustomPrompt[] {
  const existing = listCustomPrompts().filter((p) => p.id !== id);
  saveCustomPrompts(existing);
  return existing;
}
