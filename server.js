import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import OpenAI from 'openai';

const app = express();
app.use(cors());
app.use(bodyParser.json());

const OPENAI_API_KEY = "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";
const openai = new OpenAI({ apiKey: OPENAI_API_KEY });

const PORT = process.env.PORT || 5001;
app.listen(PORT, () => console.log(`AI Insight server running on port ${PORT}`));