const { GoogleGenerativeAI } = require('@google/generative-ai');
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

async function run() {
  try {
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
      systemInstruction: '你是一個旅遊助手。請從輸入的社群媒體文字中，萃取出真實存在的景點、餐廳或地標名稱。請務必只回傳一個 JSON 字串陣列，不要包含任何其他說明文字或 Markdown 標籤。範例：["台北101", "士林夜市"]',
      generationConfig: {
        responseMimeType: 'application/json',
      }
    });
    const result = await model.generateContent("新竹在地人推薦10間必吃美食\n\n📍一碗\n🗺️ 新竹市北區頂福里中山路634號1樓");
    console.log(result.response.text());
  } catch (e) {
    console.error("error:", e);
  }
}
run();
