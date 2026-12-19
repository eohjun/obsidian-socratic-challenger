/**
 * Grok Provider — 공유 빌더/파서 사용
 *
 * 추가: Reasoning 모델 지원 (grok-4-1-fast)
 */

import { BaseProvider } from './base-provider';
import type { AIProviderType } from '../../application/services/ai-service';
import type { LLMMessage, LLMResponse, LLMGenerateOptions } from '../../domain/interfaces/llm-provider.interface';
import { buildGrokBody, parseGrokResponse, getGrokHeaders } from 'obsidian-llm-shared';

export class GrokProvider extends BaseProvider {
  readonly providerType: AIProviderType = 'grok';
  readonly name = 'xAI Grok';

  async testApiKey(apiKey: string): Promise<boolean> {
    try {
      const json = await this.makeRequest<Record<string, unknown>>({
        url: `${this.config.endpoint}/models`,
        method: 'GET',
        headers: getGrokHeaders(apiKey),
      });
      return Array.isArray((json as { data?: unknown }).data);
    } catch {
      return false;
    }
  }

  protected async requestCompletion(messages: LLMMessage[], options?: LLMGenerateOptions): Promise<LLMResponse> {
    try {
      const body = buildGrokBody(messages, this.modelId, {
        maxTokens: options?.maxTokens,
        reasoningEffort: this.reasoningEffort,
        temperature: options?.temperature,
      });

      const json = await this.makeRequest<Record<string, unknown>>({
        url: `${this.config.endpoint}/chat/completions`,
        method: 'POST',
        headers: getGrokHeaders(this.apiKey),
        body: JSON.stringify(body),
      });

      const result = parseGrokResponse(json);
      if (!result.success) {
        return { success: false, content: '', error: result.error, usage: result.usage };
      }

      return {
        success: true,
        content: result.text,
        usage: result.usage,
      };
    } catch (error) {
      return this.handleError(error);
    }
  }
}
