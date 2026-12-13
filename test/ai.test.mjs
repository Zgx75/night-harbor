import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdviceGenerator } from '../src/ai/advice.mjs';
import { openAIReply as reply } from './helpers/openai.mjs';
test('RAG uses OpenAI Responses with a backend-only key and strict structured outputs',async()=>{
  let request;
  const generate=createAdviceGenerator({apiKey:'test-key',fetchImpl:async(url,options)=>{request={url,options};return reply({answer:'觀察咖啡因時間。',suggestions:[]});}});
  await generate({question:'咖啡因',records:[],asOf:'2026-10-15'});
  assert.equal(request.url,'https://api.openai.com/v1/responses');
  assert.equal(request.options.headers.Authorization,'Bearer test-key');
  assert.ok(!request.options.body.includes('test-key'));
  const body=JSON.parse(request.options.body);
  assert.equal(body.store,false);
  assert.equal(body.model,'gpt-4.1-mini');
  assert.equal(body.text.format.type,'json_schema');
  assert.equal(body.text.format.strict,true);
  assert.equal(body.text.format.schema.properties.suggestions.items.additionalProperties,false);
  assert.match(body.instructions,/K1/);
});

test('RAG reports missing keys, quota failures, malformed and truncated replies',async()=>{
  const input={question:'咖啡因',records:[],asOf:'2026-10-15'};
  await assert.rejects(createAdviceGenerator({apiKey:''})(input),e=>e.code==='AI_NOT_CONFIGURED');
  await assert.rejects(createAdviceGenerator({apiKey:'x',fetchImpl:async()=>new Response('{}',{status:429})})(input),e=>e.code==='AI_UNAVAILABLE');
  const quota = Response.json({error:{code:'insufficient_quota',message:'provider-only details'}},{status:429});
  await assert.rejects(createAdviceGenerator({apiKey:'x',fetchImpl:async()=>quota})(input),e=>e.status===429&&/額度不足/.test(e.message)&&!e.message.includes('provider-only'));
  const noCredits = Response.json({error:{code:'credit_balance_exhausted',type:'insufficient_quota'}},{status:429});
  await assert.rejects(createAdviceGenerator({apiKey:'x',fetchImpl:async()=>noCredits})(input),e=>e.status===429&&/預付點數已用完/.test(e.message));
  const refusal = Response.json({status:'completed',output:[{type:'message',role:'assistant',content:[{type:'refusal',refusal:'provider-only details'}]}]});
  await assert.rejects(createAdviceGenerator({apiKey:'x',fetchImpl:async()=>refusal})(input),e=>e.code==='AI_REFUSAL');
  for(const response of [reply({answer:'',suggestions:[]}),reply({answer:'x',suggestions:[]},'incomplete')]) {
    await assert.rejects(createAdviceGenerator({apiKey:'x',fetchImpl:async()=>response})(input),e=>e.code==='AI_FORMAT');
  }
});

test('RAG only accepts citations from retrieved sources',async()=>{
  const good=createAdviceGenerator({apiKey:'x',fetchImpl:async()=>reply({answer:'下午較晚的咖啡可能影響睡眠。',suggestions:[{title:'觀察咖啡因時間',detail:'先記錄飲用時間與睡眠狀況。',sourceIds:['K1']}]})});
  const r=await good({question:'咖啡因',records:[],asOf:'2026-10-15'});assert.equal(r.recordCount,0);assert.ok(r.sources.some(s=>s.id==='K1'));
  const bad=createAdviceGenerator({apiKey:'x',fetchImpl:async()=>reply({answer:'test',suggestions:[{title:'x',detail:'y',sourceIds:['FABRICATED']}]})});
  await assert.rejects(bad({question:'咖啡因',records:[],asOf:'2026-10-15'}),e=>e.code==='AI_FORMAT');
});
test('no source match avoids making a provider request',async()=>{
  const generate=createAdviceGenerator({apiKey:'x',fetchImpl:async()=>{throw new Error('must not call');}});
  const r=await generate({question:'quantum algorithm qubits',records:[],asOf:'2026-10-15'});assert.equal(r.retrieved,false);assert.deepEqual(r.sources,[]);
});
