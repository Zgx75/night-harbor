export const openAIReply = (value, status = 'completed') => Response.json({
  status,
  output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: JSON.stringify(value) }] }]
});
