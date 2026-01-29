
import express from 'express';
import fetch from 'node-fetch';

const app = express();
app.use(express.json());

const OPENROUTER_API_KEY = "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";

app.post('/api/ai-insights', async (req, res) => {
  const { messages } = req.body;
  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${OPENROUTER_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "openai/gpt-4o-mini",
        messages,
        max_tokens: 200
      })
    });
    const data = await response.json();
    if (data.error) {
      return res.status(500).json({ error: data.error });
    }
    res.json({ result: data.choices[0].message.content });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(3001, () => console.log('Server running on port 3001'));