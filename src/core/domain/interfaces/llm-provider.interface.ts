/**
 * ILLMProvider Interface
 * LLM 프로바이더 추상화 인터페이스
 */

export interface LLMMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LLMResponse {
  success: boolean;
  content: string;
  error?: string;
  usage?: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    cost?: number;
  };
}

export interface LLMGenerateOptions {
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  stopSequences?: string[];
}

export interface ILLMProvider {
  /**
   * 프로바이더 이름
   */
  readonly name: string;

  /**
   * 현재 모델 ID
   */
  readonly modelId: string;

  /**
   * API 키 설정
   */
  setApiKey(apiKey: string): void;

  /**
   * 모델 설정
   */
  setModel(modelId: string, reasoningEffort?: 'none'): void;

  /**
   * 텍스트 생성
   */
  generate(
    messages: LLMMessage[],
    options?: LLMGenerateOptions
  ): Promise<LLMResponse>;

  /**
   * 간단한 텍스트 생성 (시스템 프롬프트 + 사용자 프롬프트)
   */
  simpleGenerate(
    userPrompt: string,
    systemPrompt?: string,
    options?: LLMGenerateOptions
  ): Promise<LLMResponse>;

  /**
   * 프로바이더가 사용 가능한지 확인
   */
  isAvailable(): boolean;

  /**
   * API 키 유효성 테스트
   */
  testApiKey(apiKey: string): Promise<boolean>;
}
