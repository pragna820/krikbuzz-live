// The only file that talks to Groq. The key never leaves the server.
const DAILY_LIMIT = 90; // the free plan was about 100 requests a day per model
const used = new Map();

export async function askAI({ model, system, user, maxTokens }, fetcher = fetch) {
  if (!process.env.GROQ_API_KEY) {
    console.error('AI error: GROQ_API_KEY is not set');
    return null;
  }
  const today = `${model} ${new Date().toISOString().slice(0, 10)}`;
  if ((used.get(today) ?? 0) >= DAILY_LIMIT) {
    console.error(`AI error: the app's own daily cap for ${model} is used up`);
    return null;
  }
  used.set(today, (used.get(today) ?? 0) + 1);

  try {
    const res = await fetcher('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        max_completion_tokens: maxTokens,
        reasoning_effort: 'low',
        include_reasoning: false,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`Groq replied ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const choice = (await res.json()).choices[0];
    const answer = choice.message.content?.trim();
    if (!answer) console.error(`AI error: empty answer (finish_reason: ${choice.finish_reason})`);
    return answer || null;
  } catch (error) {
    console.error('AI error:', error.message);
    return null;
  }
}
