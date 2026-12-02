import { WASTE_CLASSIFICATION_PROMPT, buildWastePrediction } from './predictionHelper.js';
import {
  REPORT_QUALITY_PROMPT,
  buildReportReviewUserMessage,
  buildReportQualityAssessment
} from './reportQualityHelper.js';

/**
 * OpenAI Vision Provider implementation using Chat Completions REST API.
 */
export class OpenAIProvider {
  constructor(apiKey, model = 'gpt-4o-mini') {
    this.apiKey = apiKey;
    this.model = model;
    this.name = 'openai';
  }

  isConfigured() {
    return Boolean(
      this.apiKey &&
      !this.apiKey.includes('placeholder') &&
      !this.apiKey.includes('your-') &&
      this.apiKey.trim().length > 10
    );
  }

  async classifyImage({ buffer, mimeType, timeoutMs = 20000 }) {
    if (!this.isConfigured()) {
      throw new Error('OpenAI API key is unconfigured or invalid.');
    }

    const base64Data = buffer.toString('base64');
    const dataUrl = `data:${mimeType};base64,${base64Data}`;
    const endpoint = 'https://api.openai.com/v1/chat/completions';

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`
        },
        body: JSON.stringify({
          model: this.model,
          response_format: { type: 'json_object' },
          temperature: 0.2,
          messages: [
            {
              role: 'system',
              content: WASTE_CLASSIFICATION_PROMPT
            },
            {
              role: 'user',
              content: [
                { type: 'text', text: 'Classify the waste shown in this photograph.' },
                {
                  type: 'image_url',
                  image_url: { url: dataUrl }
                }
              ]
            }
          ]
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw new Error(`OpenAI API returned status ${response.status}: ${errText.slice(0, 200)}`);
      }

      const result = await response.json();
      const rawText = result.choices?.[0]?.message?.content;

      if (!rawText) {
        throw new Error('OpenAI API returned an empty prediction.');
      }

      return buildWastePrediction(rawText, { provider: 'openai', model: this.model });
    } catch (err) {
      clearTimeout(timeoutId);
      if (err.name === 'AbortError') {
        throw new Error('AI analysis timed out. The model took too long to respond.');
      }
      throw err;
    }
  }

  async reviewReportQuality({ signals, buffer = null, mimeType = null, timeoutMs = 20000 }) {
    if (!this.isConfigured()) {
      throw new Error('OpenAI API key is unconfigured or invalid.');
    }

    const userText = buildReportReviewUserMessage({
      title: signals.cleanTitle,
      description: signals.cleanDesc,
      category: signals.cleanCat,
      locationAddress: signals.cleanLoc,
      ward: signals.cleanWard,
      hasImage: Boolean(buffer && mimeType)
    });

    const userContent = [{ type: 'text', text: userText }];
    if (buffer && mimeType) {
      userContent.push({
        type: 'image_url',
        image_url: { url: `data:${mimeType};base64,${buffer.toString('base64')}` }
      });
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`
        },
        body: JSON.stringify({
          model: this.model,
          response_format: { type: 'json_object' },
          temperature: 0.25,
          messages: [
            { role: 'system', content: REPORT_QUALITY_PROMPT },
            { role: 'user', content: userContent }
          ]
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw new Error(`OpenAI API returned status ${response.status}: ${errText.slice(0, 200)}`);
      }

      const result = await response.json();
      const rawText = result.choices?.[0]?.message?.content;

      if (!rawText) {
        throw new Error('OpenAI API returned an empty prediction.');
      }

      return buildReportQualityAssessment(rawText, signals, {
        provider: 'openai',
        model: this.model
      });
    } catch (err) {
      clearTimeout(timeoutId);
      if (err.name === 'AbortError') {
        throw new Error('AI analysis timed out. The model took too long to respond.');
      }
      throw err;
    }
  }
}
