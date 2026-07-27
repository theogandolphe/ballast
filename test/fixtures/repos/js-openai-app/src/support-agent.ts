import { generateText } from 'ai';
import { openai } from '@ai-sdk/openai';
import OpenAI from 'openai';

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export const tools = [
  {
    type: 'function',
    function: {
      name: 'lookup_order',
      description: 'Look up an order by its identifier.',
      parameters: {
        type: 'object',
        properties: { orderId: { type: 'string' } },
        required: ['orderId'],
      },
    },
  },
];

export async function answer(question: string) {
  const completion = await client.chat.completions.create({
    model: 'gpt-4o',
    messages: [{ role: 'user', content: question }],
    tools,
  });
  return completion.choices[0]?.message;
}

export async function summarize(thread: string) {
  const { text } = await generateText({
    model: openai('gpt-4o-mini'),
    prompt: `Summarize this support thread in two sentences:\n\n${thread}`,
  });
  return text;
}
