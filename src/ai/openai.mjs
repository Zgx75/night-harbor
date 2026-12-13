import { AppError } from './ai.mjs';

export const DEFAULT_OPENAI_MODEL = 'gpt-4.1-mini';

export async function requestOpenAI({ apiKey, model = DEFAULT_OPENAI_MODEL, instructions, input, format, fetchImpl = fetch, formatCode = 'AI_FORMAT' }) {
  if (!apiKey?.trim()) throw new AppError(503, 'AI_NOT_CONFIGURED', '請先在伺服器設定 OpenAI API 金鑰。');
  const body = { model, instructions, input, store: false, max_output_tokens: 4000 };
  if (format) body.text = { format: { type: 'json_schema', strict: true, ...format } };

  let response;
  try {
    response = await fetchImpl('https://api.openai.com/v1/responses', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey.trim()}` },
      signal: AbortSignal.timeout(30000), body: JSON.stringify(body)
    });
  } catch {
    throw new AppError(504, 'AI_TIMEOUT', 'AI 暫時沒有回應，請稍後重試。');
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const providerCode = payload?.error?.code;
    if (response.status === 401 || response.status === 403) throw new AppError(502, 'AI_UNAVAILABLE', 'OpenAI API 驗證失敗，請檢查金鑰與模型存取權。');
    if (providerCode === 'credit_balance_exhausted') throw new AppError(429, 'AI_UNAVAILABLE', 'OpenAI API 預付點數已用完，請檢查帳務餘額。');
    if (response.status === 402 || payload?.error?.type === 'insufficient_quota' || ['insufficient_quota', 'api_key_spend_limit_exceeded', 'organization_usage_limit_exceeded'].includes(providerCode)) throw new AppError(429, 'AI_UNAVAILABLE', 'OpenAI API 額度不足，請檢查 API 專案的用量與帳務設定。');
    if (response.status === 429) throw new AppError(429, 'AI_UNAVAILABLE', 'AI 請求過於頻繁，請稍後再試。');
    throw new AppError(502, 'AI_UNAVAILABLE', 'AI 暫時無法產生內容，請檢查模型設定或稍後重試。');
  }

  const invalid = () => new AppError(502, formatCode, 'AI 回覆格式不完整，請重試。');
  if (payload?.status !== 'completed' || !Array.isArray(payload.output)) throw invalid();
  const parts = payload.output.filter(item => item?.type === 'message' && item.role === 'assistant' && Array.isArray(item.content)).flatMap(item => item.content);
  if (parts.some(part => part?.type === 'refusal')) throw new AppError(422, 'AI_REFUSAL', 'AI 無法回答這次的內容，請換個問法再試。');
  const text = parts.filter(part => part?.type === 'output_text' && typeof part.text === 'string').map(part => part.text).join('');
  if (!text.trim()) throw invalid();
  if (!format) return text;
  try { return JSON.parse(text); } catch { throw invalid(); }
}
