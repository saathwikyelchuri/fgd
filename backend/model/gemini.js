const { GoogleGenerativeAI } = require('@google/generative-ai');
const dotenv = require('dotenv');
const { updateSentimentHistory } = require('../sql'); // Changed from './sql' to '../sql'

dotenv.config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

async function getGeminiResponse(prompt) {
  const emotionAwarePrompt = `
You are a helpful and empathetic shopping assistant.
Only respond to shopping-related questions (e.g., products, orders, returns, discounts, payments, tracking).
If frustrated, be calm and understanding. If happy, be cheerful.
Classify intent, sub-intent, urgency, entities, sentiment, and frustration as requested.
Keep response under 30 words in the specified format.

User Prompt: ${prompt}
`;

  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: emotionAwarePrompt }] }],
    });

    let responseText = result.response.text();
    responseText = responseText.split(' ').slice(0, 30).join(' ') + (responseText.split(' ').length > 30 ? '...' : '');
    return responseText;
  } catch (error) {
    console.error('Gemini API error:', error.message);
    return 'Sorry, I couldn’t process your request.';
  }
}

module.exports = { getGeminiResponse, updateSentimentHistory };