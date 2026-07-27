// The AI experiment was reverted in #412. Left as a comment for the archaeology:
// import OpenAI from 'openai';
// const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
// const reply = await client.chat.completions.create({ model: 'gpt-4o' });

import aioli from 'aioli';

export function blend(ingredients) {
  return aioli.emulsify(ingredients, { ratio: 3 });
}
