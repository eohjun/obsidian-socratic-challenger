/**
 * Socratic Challenger Plugin
 * AI dialogue partner that asks Socratic questions to deepen thinking
 */

import { Plugin, Notice, TFile } from 'obsidian';
import type { ILLMProvider } from './core/domain/interfaces/llm-provider.interface';
import { AIService, type AIProviderType, initializeAIService, resetAIService } from './core/application/services/ai-service';
import { ClaudeProvider, OpenAIProvider, GeminiProvider, GrokProvider } from './core/adapters/llm';
import { AI_PROVIDERS } from './core/domain/constants/model-configs';
import { migrateModels } from './migrate-models';
import { MonthlyBudget } from './core/application/services/monthly-budget';
import { DialogueModal, SocraticChallengerSettingTab } from './views';
import { DEFAULT_SETTINGS, type SocraticChallengerSettings } from './types';

export default class SocraticChallengerPlugin extends Plugin {
  declare settings: SocraticChallengerSettings;
  private aiService: AIService | null = null;

  async onload(): Promise<void> {
    await this.loadSettings();

    // Initialize AI Service
    this.initializeAIService();

    // Register command
    this.addCommand({
      id: 'start-socratic-dialogue',
      name: 'Start Socratic Dialogue',
      callback: () => this.startDialogue(),
    });

    // Add ribbon icon
    this.addRibbonIcon('message-circle', 'Socratic Challenger', () => {
      this.startDialogue();
    });

    // Add settings tab
    this.addSettingTab(new SocraticChallengerSettingTab(this.app, this));

    // Log successful load
    console.log('Socratic Challenger plugin loaded');
  }

  async onunload(): Promise<void> {
    console.log('Socratic Challenger plugin unloaded');
    if (this.aiService) {
      for (const type of this.aiService.getAvailableProviders()) {
        this.aiService.getProvider(type)?.setApiKey('');
      }
    }
    resetAIService();
    this.aiService = null;
  }

  async loadSettings(): Promise<void> {
    const loaded = await this.loadData();

    if (loaded?.ai && migrateModels(loaded.ai)) await this.saveData(loaded);
    this.settings = {
      ...DEFAULT_SETTINGS,
      ...loaded,
      ai: {
        ...DEFAULT_SETTINGS.ai,
        ...loaded?.ai,
        apiKeys: { ...loaded?.ai?.apiKeys },
        models: { ...DEFAULT_SETTINGS.ai.models, ...loaded?.ai?.models },
      },
      dialogue: {
        ...DEFAULT_SETTINGS.dialogue,
        defaultQuestionTypes: [...DEFAULT_SETTINGS.dialogue.defaultQuestionTypes],
        ...loaded?.dialogue,
      },
    };
    for (const provider of ['claude', 'openai'] as const) {
      if (!this.settings.ai.models[provider]?.trim()) {
        this.settings.ai.models[provider] = AI_PROVIDERS[provider].defaultModel;
      }
    }
  }

  private pendingSave = Promise.resolve();

  async saveSettings(): Promise<void> {
    this.updateAIService();
    const write = this.pendingSave.then(() => this.saveData(this.settings));
    this.pendingSave = write.catch(() => {});
    return write;
  }

  private initializeAIService(): void {
    this.aiService = initializeAIService(this.settings.ai);

    const budget = new MonthlyBudget(this.settings.ai, () => this.saveSettings());
    const providers: [AIProviderType, ILLMProvider][] = [
      ['claude', new ClaudeProvider(budget)],
      ['openai', new OpenAIProvider(budget)],
      ['gemini', new GeminiProvider(budget)],
      ['grok', new GrokProvider(budget)],
    ];

    for (const [type, provider] of providers) {
      this.aiService.registerProvider(type, provider);
    }
    this.updateAIService();
  }

  private updateAIService(): void {
    const service = this.aiService;
    if (!service) return;
    service.updateSettings(this.settings.ai);
    for (const type of service.getAvailableProviders()) {
      const provider = service.getProvider(type);
      provider?.setApiKey(this.settings.ai.apiKeys[type] ?? '');
      provider?.setModel(
        this.settings.ai.models[type] || AI_PROVIDERS[type].defaultModel,
        type === 'grok' ? this.settings.ai.grokReasoningEffort : undefined
      );
    }
  }

  getCurrentProvider(): ILLMProvider | undefined {
    return this.aiService?.getCurrentProvider();
  }

  private async startDialogue(): Promise<void> {
    const activeFile = this.app.workspace.getActiveFile();

    if (!activeFile) {
      new Notice('Please open a note first.');
      return;
    }

    await this.startDialogueForFile(activeFile);
  }

  private async startDialogueForFile(file: TFile): Promise<void> {
    // Check if AI is configured
    if (!this.aiService?.isAvailable()) {
      new Notice('Please configure AI settings first. (Settings → Socratic Challenger)');
      return;
    }

    try {
      const content = await this.app.vault.read(file);

      if (!content.trim()) {
        new Notice('Note content is empty.');
        return;
      }

      const modal = new DialogueModal(
        this.app,
        this,
        content,
        file.path
      );
      modal.open();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to read note.';
      new Notice(`Error: ${message}`);
    }
  }
}
