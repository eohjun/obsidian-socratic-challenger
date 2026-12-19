/**
 * Plugin Settings Types
 */

import { AI_PROVIDERS } from './core/domain/constants/model-configs';
import type { AIProviderType } from './core/application/services/ai-service';
import { IntensityLevelEnum } from './core/domain/value-objects/intensity-level';
import { QuestionTypeEnum } from './core/domain/value-objects/question-type';

export interface AISettings {
  provider: AIProviderType;
  apiKeys: Partial<Record<AIProviderType, string>>;
  models: Partial<Record<AIProviderType, string>>;
  budgetLimit?: number;
  grokReasoningEffort?: 'none';
  monthlyUsage?: { month: string; spend: number; incomplete?: boolean };
}

export interface DialogueSettings {
  defaultIntensity: IntensityLevelEnum;
  defaultQuestionTypes: QuestionTypeEnum[];
  defaultQuestionCount: number;
  autoSaveDialogue: boolean;
}

export interface SocraticChallengerSettings {
  ai: AISettings;
  dialogue: DialogueSettings;
}

export const DEFAULT_SETTINGS: SocraticChallengerSettings = {
  ai: {
    provider: 'claude',
    apiKeys: {},
    models: {
      claude: AI_PROVIDERS.claude.defaultModel,
      openai: AI_PROVIDERS.openai.defaultModel,
      gemini: AI_PROVIDERS.gemini.defaultModel,
      grok: AI_PROVIDERS.grok.defaultModel,
    },
    budgetLimit: undefined,
  },
  dialogue: {
    defaultIntensity: IntensityLevelEnum.MODERATE,
    defaultQuestionTypes: [
      QuestionTypeEnum.ASSUMPTION,
      QuestionTypeEnum.PERSPECTIVE,
      QuestionTypeEnum.EXPANSION,
    ],
    defaultQuestionCount: 3,
    autoSaveDialogue: true,
  },
};
