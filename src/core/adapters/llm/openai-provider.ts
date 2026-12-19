/**
 * OpenAI Provider — 공유 빌더/파서 사용
 *
 * 수정된 버그: temperature가 reasoning 모델에도 전송되던 문제 해결
 */

import { BaseProvider } from './base-provider';
import type { AIProviderType } from '../../application/services/ai-service';
import type { LLMMessage, LLMResponse, LLMGenerateOptions } from '../../domain/interfaces/llm-provider.interface';
import { buildOpenAIBody, parseOpenAIResponse, getOpenAIHeaders } from 'obsidian-llm-shared';

export class OpenAIProvider extends BaseProvider {
  readonly providerType: AIProviderType = 'openai';
  readonly name = 'OpenAI';

  async testApiKey(apiKey: string): Promise<boolean> {
    try {
      const json = await this.makeRequest<Record<string, unknown>>({
        url: `${this.config.endpoint}/models`,
        method: 'GET',
        headers: getOpenAIHeaders(apiKey),
      });
      return Array.isArray((json as { data?: unknown }).data);
    } catch {
      return false;
    }
  }

  protected async requestCompletion(messages: LLMMessage[], options?: LLMGenerateOptions): Promise<LLMResponse> {
    try {
      const body = buildOpenAIBody(messages, this.modelId, {
        maxTokens: options?.maxTokens,
        temperature: options?.temperature,
      });

      const json = await this.makeRequest<Record<string, unknown>>({
        url: `${this.config.endpoint}/chat/completions`,
        method: 'POST',
        headers: getOpenAIHeaders(this.apiKey),
        body: JSON.stringify(body),
      });

      const result = parseOpenAIResponse(json);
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
