import { GoogleGenerativeAI } from '@google/generative-ai';

export interface ExtractedPlace {
  name: string;
  query: string;
  category?: string;
  recommended_items?: string[];
}

export async function extractPlacesFromContent(
  text?: string,
  imageBase64?: string,
  mimeType: string = 'image/jpeg'
): Promise<ExtractedPlace[]> {
  const hasText = Boolean(text && text.trim().length > 0);
  const hasImage = Boolean(imageBase64 && imageBase64.trim().length > 0);

  if (!hasText && !hasImage) {
    return [];
  }

  const apiKey = process.env.GEMINI_API_KEY || '';
  if (!apiKey) {
    console.warn('GEMINI_API_KEY is not configured in environment variables.');
    return [];
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const modelName = process.env.GEMINI_MODEL || 'gemini-3.5-flash';
    const model = genAI.getGenerativeModel({
      model: modelName,
      systemInstruction: `你是一個專業旅遊與社群內容分析助手。
請從輸入的社群媒體貼文（文字或截圖）中，精準辨識出所有真實存在的店家、景點、地標或餐廳。
如果是截圖，請特別留意圖片中的「打卡地標標籤」、「招牌文字」與「貼文內文」。

請務必回傳一個 JSON 陣列，每個元素包含：
1. "name": 簡短明確的店名或景點名稱（例如："文章牛肉湯"、"安平古堡"）。
2. "query": 包含縣市區域的完整搜尋關鍵字，利於 Google Maps 精準定位（例如："台南安平 文章牛肉湯"、"台南安平古堡"）。
3. "category": 類別（例如："美食"、"景點"、"咖啡廳"、"住宿"）。
4. "recommended_items": 貼文中有提及的推薦菜色或亮點（字串陣列，若無則為空陣列）。

範例輸出：
[
  {
    "name": "文章牛肉湯",
    "query": "台南市安平區 文章牛肉湯",
    "category": "美食",
    "recommended_items": ["特選牛肉湯", "牛肉燥飯"]
  }
]
請只回傳 JSON 陣列，不要包含任何其他說明文字或 Markdown 標籤。`,
      generationConfig: {
        responseMimeType: 'application/json',
      },
    });

    const parts: Array<string | { inlineData: { data: string; mimeType: string } }> = [];

    if (hasImage && imageBase64) {
      // Strip data URL prefix if present
      const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');
      parts.push({
        inlineData: {
          data: cleanBase64,
          mimeType,
        },
      });
    }

    if (hasText && text) {
      parts.push(text.trim());
    } else if (!hasText && hasImage) {
      parts.push('請從這張社群貼文截圖中辨識所有景點、餐廳或地標。');
    }

    const response = await model.generateContent(parts);
    const rawText = response.response.text().trim();

    // Defensive cleanup in case LLM outputs markdown block
    const cleanedText = rawText.replace(/^```json\s*/i, '').replace(/\s*```$/i, '').trim();

    const parsed = JSON.parse(cleanedText);

    if (Array.isArray(parsed)) {
      return parsed
        .filter((item) => {
          if (typeof item === 'string') return item.trim().length > 0;
          return item && typeof item.name === 'string' && item.name.trim().length > 0;
        })
        .map((item) => {
          if (typeof item === 'string') {
            return {
              name: item.trim(),
              query: item.trim(),
              category: '景點',
              recommended_items: [],
            };
          }
          return {
            name: item.name.trim(),
            query: (item.query && typeof item.query === 'string' ? item.query : item.name).trim(),
            category: item.category || '景點',
            recommended_items: Array.isArray(item.recommended_items)
              ? item.recommended_items.filter((r: unknown) => typeof r === 'string' && r.trim().length > 0)
              : [],
          };
        });
    }

    return [];
  } catch (error) {
    console.error('Failed to extract places using Gemini:', error);
    return [];
  }
}

// Backwards-compatible helper
export async function extractPlacesFromText(text: string): Promise<string[]> {
  const structured = await extractPlacesFromContent(text);
  return structured.map((p) => p.name);
}
