const express = require('express');
const router = express.Router();
const { getGeminiResponse, updateSentimentHistory } = require('../model/gemini');
const { getCustomerPreferences, createCase, getCaseDetails, pool } = require('../sql');
// const { pool } = require('../index'); // Import pool from index.js

// Function to update communication channel
async function updateCommunicationChannel(userId, channel = 'chat') {
  await pool.query(
    'INSERT INTO communication_channels (user_id, channel, last_used) VALUES (?, ?, NOW()) ON DUPLICATE KEY UPDATE channel = ?, last_used = NOW()',
    [userId, channel, channel]
  );
}

router.post('/', async (req, res) => {
  const { userId, query, order } = req.body;

  if (!query) {
    return res.status(400).json({ error: 'Query is required' });
  }
  if (!userId || isNaN(userId)) {
    return res.status(400).json({ error: 'Valid User ID is required' });
  }

  try {
    // Check if user_id exists in customer_preferences
    const preferences = await getCustomerPreferences(userId);
    if (!preferences && !order) {
      await pool.query(
        'INSERT INTO customer_preferences (user_id, preferences) VALUES (?, ?)',
        [userId, '{}']
      );
      console.log(`Created default preferences for user_id: ${userId}`);
    }

    // Update communication channel
    await updateCommunicationChannel(userId);

    const prompt = order
      ? `Customer: ${userId}, Preferences: ${JSON.stringify(preferences || {})}. Order: ${order.productName} (Order ID: ${order.order_id}, Status: ${order.order_status}, Tracking: ${order.tracking_number}, Est. Delivery: ${order.estimated_delivery}). User query: "${query}". As a shopping assistant, respond to the query, and classify: 1) Primary intent (e.g., tracking, return, payment), 2) Sub-intent (e.g., refund, installation), 3) Urgency (e.g., low, medium, high), 4) Entities (order numbers, product names, error codes, dates, times), 5) Sentiment (positive, negative, neutral), 6) Frustration level (1-5). Format: "Reply: [response] | Intent: [primary/sub] | Urgency: [level] | Entities: [list] | Sentiment: [sentiment] | Frustration: [level]". Keep reply under 30 words.`
      : `Customer: ${userId}, Preferences: ${JSON.stringify(preferences || {})}. User query: "${query}". As a shopping assistant, respond, and classify: 1) Intent, 2) Sub-intent, 3) Urgency, 4) Entities, 5) Sentiment, 6) Frustration. Format as above. Keep reply under 30 words.`;

    const reply = await getGeminiResponse(prompt);
    const [initialReply, intentPart, urgencyPart, entitiesPart, sentimentPart, frustrationPart] = reply.split(' | ').map(part => part.replace(/^(Reply|Intent|Urgency|Entities|Sentiment|Frustration): /i, ''));
    const [primaryIntent, subIntent = 'N/A'] = intentPart.split('/');
    const entities = entitiesPart.split(',').map(e => e.trim()).filter(e => e);
    const sentiment = sentimentPart || 'neutral'; // Default to 'neutral' if undefined
    const frustrationLevel = parseInt(frustrationPart) || 1;

    await updateSentimentHistory(userId, sentiment, frustrationLevel);

    let responseText = initialReply;
    if ((urgencyPart.toLowerCase() === 'high' || frustrationLevel >= 4) || (primaryIntent.toLowerCase() === 'return' && sentiment.toLowerCase() === 'negative')) {
      const caseId = await createCase(userId, order ? order.order_id : null, 'Open', 'Medium');
      responseText += ` | Case ID: ${caseId}`;
    }

    res.json({
      reply: responseText,
      intent: { primary: primaryIntent, sub: subIntent },
      urgency: urgencyPart,
      entities,
      sentiment,
      frustration: frustrationLevel,
      caseId: responseText.includes('Case ID:') ? responseText.split(' | Case ID: ')[1] : null
    });
  } catch (error) {
    console.error('Error in Gemini route:', error);
    res.status(500).json({ error: 'Failed to process request' });
  }
});

module.exports = router;