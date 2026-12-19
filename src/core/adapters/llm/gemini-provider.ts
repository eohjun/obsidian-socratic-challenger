/**
 * Gemini Provider — 공유 빌더/파서 사용
 */

import { BaseProvider } from './base-provider';
import type { AIProviderType } from '../../application/services/ai-service';
import type { LLMMessage, LLMResponse, LLMGenerateOptions } from '../../domain/interfaces/llm-provider.interface';
import { buildGeminiBody, parseGeminiResponse, getGeminiGenerateUrl, getGeminiHeaders } from 'obsidian-llm-shared';

export class GeminiProvider extends BaseProvider {
  readonly providerType: AIProviderType = 'gemini';
  readonly name = 'Google Gemini';

  async testApiKey(apiKey: string): Promise<boolean> {
    try {
      const json = await this.makeRequest<Record<string, unknown>>({
        url: `${this.config.endpoint}/models`,
        headers: getGeminiHeaders(apiKey),
        method: 'GET',
      });
      return Array.isArray((json as { models?: unknown }).models);
    } catch {
      return false;
    }
  }

  protected async requestCompletion(messages: LLMMessage[], options?: LLMGenerateOptions): Promise<LLMResponse> {
    try {
      const body = buildGeminiBody(messages, this.modelId, {
        maxTokens: options?.maxTokens,
        temperature: options?.temperature,
      });

      const url = getGeminiGenerateUrl(this.modelId);

      const json = await this.makeRequest<Record<string, unknown>>({
        url,
        method: 'POST',
        headers: getGeminiHeaders(this.apiKey),
        body: JSON.stringify(body),
      });

      const result = parseGeminiResponse(json);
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
