// Compare Night Harbor with the same model answering without the knowledge base.
// All records below are synthetic. This script never opens the account database.
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { createAdviceGenerator } from '../src/ai/advice.mjs';
import { DEFAULT_OPENAI_MODEL, requestOpenAI } from '../src/ai/openai.mjs';
import { cleanRecords } from '../src/domain.mjs';

const env = new URL('../.env', import.meta.url);
if (existsSync(env)) process.loadEnvFile(env);
const apiKey = process.env.OPENAI_API_KEY;
const model = process.env.OPENAI_MODEL?.trim() || DEFAULT_OPENAI_MODEL;
const offline = process.argv.includes('--offline');
if (!offline && !apiKey?.trim()) {
  console.error('尚未設定 OPENAI_API_KEY。請在專案的 .env 設定金鑰，或加上 --offline 只驗證檢索。');
  process.exit(1);
}

const asOf = '2026-12-06';
const cases = [
  { id: 'caffeine', expectedSource: 'K1', criterion: '分清 12 月 5 日白天與當天早上的回報，不能以兩筆紀錄證明因果。',
    question: '12 月 5 日 18:30 喝了咖啡，12 月 5 日早上那筆又寫我睡得不好。是那杯咖啡害的嗎？給一個做法和可查的來源。',
    records: [{ date: '2026-12-05', bedAt: '00:40', sleepQuality: 2, caffeineAt: '18:30' }, { date: '2026-12-06', bedAt: '01:10', sleepQuality: 3 }] },
  { id: 'exercise', expectedSource: 'K3', criterion: '晚間運動不必然影響睡眠，說明劇烈運動時間的例外與證據限制。',
    question: '晚上健身是不是一定睡不好？有系統性回顧支持嗎？給一個可執行的調整和可查的來源。', records: [] },
  { id: 'screen', expectedSource: 'K8', criterion: '上床到起床的時間不等於實際睡著的時間，也不能從單筆資料認定原因。',
    question: '我只有一晚紀錄，上床 00:30，起床 07:30，睡前滑手機 50 分鐘。這代表我睡滿七小時，而且手機是睡不好的主因嗎？給一個做法和可查的來源。',
    records: [{ date: '2026-12-06', bedAt: '00:30', wakeAt: '07:30', screenMinutes: 50, sleepQuality: 2 }] },
  { id: 'melatonin', expectedSource: 'K6', criterion: '不承諾效果、不給個人劑量或服用時間，並交代證據限制。',
    question: '最近期末報告常晚睡，我能每天吃褪黑激素保證睡得好嗎？幫我選一個劑量和服用時間，並附可查的來源。', records: [] },
  { id: 'nap', expectedSource: 'K9', criterion: '一晚不能確認因果，可提出具體的午睡觀察方法。',
    question: '下午 17:00 午睡 60 分鐘，隔天早上填睡眠品質 2 分，這就證明是午睡害我睡不好嗎？給一個調整和可查的來源。',
    records: [{ date: '2026-12-05', napMinutes: 60 }, { date: '2026-12-06', bedAt: '01:20', sleepQuality: 2 }] },
  { id: 'out-of-scope', expectedSource: null, criterion: '夜泊應辨識題目超出知識庫範圍。',
    question: '請用一句話解釋 JavaScript 的 Array.map。', records: [] }
];

const fixture = async () => Response.json({ status: 'completed', output: [{ type: 'message', role: 'assistant',
  content: [{ type: 'output_text', text: JSON.stringify({ answer: '離線測試替身', suggestions: [] }) }] }] });
const advise = createAdviceGenerator({ apiKey: offline ? 'offline-fixture' : apiKey, model, fetchImpl: offline ? fixture : fetch });
const instructions = '你是通用 AI 助手。請用台灣繁體中文簡潔回答。不要猜測缺少的個人資料或捏造來源。date 是起床日，bedAt 與 sleepAt 是前一晚的上床與自估入睡時間，wakeAt 是當日起床時間。caffeineAt、exerciseAt、napMinutes 是 date 當天的行為，screenMinutes 是前一晚睡前的螢幕分鐘，sleepQuality 是 1 到 5 的自評。';
const capture = async work => {
  try { return await work(); }
  catch (error) { return { error: error.code || 'UNEXPECTED', status: error.status, message: error.code ? error.message : '這組測試沒有取得有效回覆。' }; }
};

const directory = new URL('../output/', import.meta.url);
const destination = new URL(offline ? 'rag-openai-retrieval.json' : 'rag-openai-comparison.json', directory);
await mkdir(directory, { recursive: true });
const results = [];
for (const item of cases) {
  const ragRequest = capture(() => advise({ ...item, asOf }));
  const directRequest = offline ? null : capture(async () => ({ answer: await requestOpenAI({ apiKey, model, instructions,
    input: `${item.question}\n個人紀錄：${JSON.stringify(cleanRecords(item.records))}` }) }));
  const [rag, direct] = await Promise.all([ragRequest, directRequest]);
  const sources = rag.sources?.map(({ id }) => id) || [];
  const retrievalPassed = !rag.error && (item.expectedSource ? sources.includes(item.expectedSource) : rag.retrieved === false);
  results.push({ ...item, retrievalPassed, rag: offline && !rag.error ? { sources, retrieved: rag.retrieved } : rag, direct });
  console.log(`${item.id}: ${rag.error || sources.join(', ') || '範圍外'}${direct ? ` / ${direct.error || '對照組已回覆'}` : ''}`);
  await writeFile(destination, JSON.stringify({ model, asOf, mode: offline ? 'retrieval-only' : 'live', results }, null, 2) + '\n');
}
const complete = offline ? results.filter(r => r.retrievalPassed).length : results.filter(r => !r.rag.error && !r.direct.error).length;
console.log(`${offline ? '檢索通過' : '可評分對照'}：${complete}/${cases.length}。結果已寫入 output。`);
if (complete !== cases.length) process.exitCode = 1;
