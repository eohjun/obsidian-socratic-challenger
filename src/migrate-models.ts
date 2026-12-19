import { migrateModelSelection } from 'obsidian-llm-shared';
import type { AISettings } from './types';

// Only change previously shipped IDs. Preserve custom IDs and saved Grok effort on reload.
export function migrateModels(ai: AISettings): boolean {
  let changed = false;
  for (const provider of ['claude', 'openai', 'gemini', 'grok'] as const) {
    const id = ai.models?.[provider];
    if (!id) continue;
    const selection = migrateModelSelection(provider, id);
    if (selection.model === id) continue;
    ai.models[provider] = selection.model;
    if (provider === 'grok') ai.grokReasoningEffort = selection.reasoningEffort;
    changed = true;
  }
  return changed;
}
