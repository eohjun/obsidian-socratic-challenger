import { AI_PROVIDERS as sharedProviders, migrateModelId } from 'obsidian-llm-shared';

// Preserve the dialogue tiers without mutating the shared economy defaults.
export const AI_PROVIDERS = {
  ...sharedProviders,
  claude: { ...sharedProviders.claude, defaultModel: migrateModelId('claude', 'claude-sonnet-4-6') },
  openai: { ...sharedProviders.openai, defaultModel: migrateModelId('openai', 'gpt-5.4-mini') },
};

export {
  type AIProviderType,
  type AIProviderConfig,
  type ModelConfig,
  MODEL_CONFIGS,
  getModelsByProvider,
  getModelConfig,
  getProviderConfig,
  isReasoningModel,
  getEffectiveMaxTokens,
  getThinkingConfig,
  calculateCost,
} from 'obsidian-llm-shared';
