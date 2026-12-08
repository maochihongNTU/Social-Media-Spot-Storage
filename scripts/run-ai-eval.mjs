#!/usr/bin/env node
/**
 * ALBO Spots — AI Eval Specialist Runner (docs/ai-eval/golden-dataset.json)
 * 用法：node --env-file=.env.local scripts/run-ai-eval.mjs
 * 注意：絕不印出任何環境變數或 API 金鑰。
 */
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenerativeAI } from '@google/generative-ai';

const DATASET_PATH = path.resolve(process.cwd(), 'docs/ai-eval/golden-dataset.json');
const PRIMARY_MODEL =
  process.argv[2]?.trim() || process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash';
const FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL?.trim() || 'gemini-3.5-flash-lite';

const SYSTEM_INSTRUCTION = `你是一個專業旅遊與社群內容分析助手。
請從輸入的社群媒體貼文（文字或截圖）中，精準辨識出所有真實存在的店家、景點、地標或餐廳。
如果是截圖，請特別留意圖片中的「打卡地標標籤」、「招牌文字」與「貼文內文」。
若貼文未提及任何真實存在的具體店家或地點，請務必回傳空陣列 []，切勿臆測或捏造地點。

請務必回傳一個 JSON 陣列，每個元素包含：
1. "name": 簡短明確的店名或景點名稱（例如："文章牛肉湯"、"安平古堡"）。
2. "query": 包含縣市區域的完整搜尋關鍵字，利於 Google Maps 精準定位（例如："台南安平 文章牛肉湯"、"台南安平古堡"）。
3. "category": 類別（例如："美食"、"景點"、"咖啡廳"、"住宿"）。
4. "recommended_items": 貼文中有提及的推薦菜色或亮點（字串陣列，若無則為空陣列）。

請只回傳 JSON 陣列，不要包含任何其他說明文字或 Markdown 標籤。`;

function normalizeName(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[\s「」『』（）()・\-_,，.。]/g, '');
}

function isNameMatch(predicted, expected) {
  const p = normalizeName(predicted);
  const e = normalizeName(expected);
  return Boolean(p && e && (p.includes(e) || e.includes(p)));
}

async function runCase(genAI, text) {
  const candidates = Array.from(new Set([PRIMARY_MODEL, FALLBACK_MODEL]));
  const start = Date.now();

  for (const modelName of candidates) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        systemInstruction: SYSTEM_INSTRUCTION,
        generationConfig: { responseMimeType: 'application/json' },
      });
      const response = await model.generateContent([text]);
      const raw = response.response.text().trim();
      const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
      const parsed = JSON.parse(cleaned);
      if (!Array.isArray(parsed)) throw new Error('Non-array JSON');
      return {
        ok: true,
        modelUsed: modelName,
        latencyMs: Date.now() - start,
        places: parsed,
      };
    } catch (err) {
      if (modelName === candidates[candidates.length - 1]) {
        return {
          ok: false,
          modelUsed: modelName,
          latencyMs: Date.now() - start,
          error: err instanceof Error ? err.message : String(err),
          places: [],
        };
      }
    }
  }
}

async function main() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.error('❌ GEMINI_API_KEY is not set. Run with: node --env-file=.env.local scripts/run-ai-eval.mjs');
    process.exit(1);
  }

  const dataset = JSON.parse(fs.readFileSync(DATASET_PATH, 'utf8'));
  const genAI = new GoogleGenerativeAI(apiKey);

  let totalTP = 0;
  let totalPredicted = 0;
  let totalExpected = 0;
  let negativeTotal = 0;
  let negativeHallucinations = 0;
  let validJsonCount = 0;
  let totalLatencyMs = 0;

  const caseResults = [];

  for (const tc of dataset.cases) {
    const res = await runCase(genAI, tc.input_text);
    totalLatencyMs += res.latencyMs;
    if (res.ok) validJsonCount += 1;

    const predictedNames = res.places.map((p) => (typeof p === 'string' ? p : p.name)).filter(Boolean);

    if (tc.must_be_empty) {
      negativeTotal += 1;
      const hallucinated = predictedNames.length > 0;
      if (hallucinated) negativeHallucinations += 1;
      caseResults.push({
        id: tc.id,
        category: tc.category,
        type: 'negative',
        pass: res.ok && !hallucinated,
        modelUsed: res.modelUsed,
        latencyMs: res.latencyMs,
        expected: [],
        predicted: predictedNames,
        error: res.error || null,
      });
    } else {
      const expectedNames = tc.expected_places || [];
      let matchedExpected = 0;
      for (const exp of expectedNames) {
        if (predictedNames.some((pred) => isNameMatch(pred, exp))) {
          matchedExpected += 1;
        }
      }
      let matchedPredicted = 0;
      for (const pred of predictedNames) {
        if (expectedNames.some((exp) => isNameMatch(pred, exp))) {
          matchedPredicted += 1;
        }
      }

      totalTP += matchedExpected;
      totalExpected += expectedNames.length;
      totalPredicted += predictedNames.length;

      caseResults.push({
        id: tc.id,
        category: tc.category,
        type: 'positive',
        pass: res.ok && matchedExpected === expectedNames.length && matchedPredicted === predictedNames.length,
        modelUsed: res.modelUsed,
        latencyMs: res.latencyMs,
        expected: expectedNames,
        predicted: predictedNames,
        matchedExpected,
        matchedPredicted,
        error: res.error || null,
      });
    }
  }

  const precision = totalPredicted > 0 ? totalTP / totalPredicted : 1;
  const recall = totalExpected > 0 ? totalTP / totalExpected : 1;
  const hallucinationRate = negativeTotal > 0 ? negativeHallucinations / negativeTotal : 0;
  const validJsonRate = dataset.cases.length > 0 ? validJsonCount / dataset.cases.length : 1;
  const avgLatencyMs = Math.round(totalLatencyMs / Math.max(1, dataset.cases.length));

  const thresholds = dataset.thresholds;
  const passedAll =
    precision >= thresholds.min_precision &&
    recall >= thresholds.min_recall &&
    hallucinationRate <= thresholds.max_negative_hallucination_rate &&
    validJsonRate >= thresholds.min_valid_json_rate;

  const summary = {
    modelConfigured: PRIMARY_MODEL,
    fallbackConfigured: FALLBACK_MODEL,
    totalCases: dataset.cases.length,
    metrics: {
      precision: Number(precision.toFixed(4)),
      recall: Number(recall.toFixed(4)),
      negativeHallucinationRate: Number(hallucinationRate.toFixed(4)),
      validJsonRate: Number(validJsonRate.toFixed(4)),
      avgLatencyMs,
    },
    thresholds,
    passedAll,
    cases: caseResults,
  };

  console.log(JSON.stringify(summary, null, 2));
  process.exit(passedAll ? 0 : 2);
}

main();
