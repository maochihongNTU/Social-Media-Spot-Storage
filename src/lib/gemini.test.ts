import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockGenerateContent, mockGetGenerativeModel } = vi.hoisted(() => {
  process.env.GEMINI_API_KEY = 'test-gemini-key';
  const mockGenerateContent = vi.fn();
  const mockGetGenerativeModel = vi.fn(() => ({
    generateContent: mockGenerateContent,
  }));
  return { mockGenerateContent, mockGetGenerativeModel };
});

vi.mock('@google/generative-ai', () => {
  return {
    GoogleGenerativeAI: class {
      getGenerativeModel = mockGetGenerativeModel;
    },
  };
});

import { extractPlacesFromText, extractPlacesFromContent } from './gemini';

describe('Gemini AI Extraction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GEMINI_API_KEY = 'test-gemini-key';
  });

  it('should extract location names from a given social media text', async () => {
    mockGenerateContent.mockResolvedValueOnce({
      response: {
        text: () => JSON.stringify(['阿堂鹹粥', '安平古堡']),
      },
    });

    const mockText = '昨天去吃了「阿堂鹹粥」，然後去「安平古堡」走走，超讚！';
    const places = await extractPlacesFromText(mockText);
    
    expect(places).toBeInstanceOf(Array);
    expect(places).toContain('阿堂鹹粥');
    expect(places).toContain('安平古堡');
  });

  it('should extract structured places with recommendations and query', async () => {
    mockGenerateContent.mockResolvedValueOnce({
      response: {
        text: () => JSON.stringify([
          {
            name: '文章牛肉湯',
            query: '台南市安平區 文章牛肉湯',
            category: '美食',
            recommended_items: ['特選牛肉湯', '牛肉燥飯'],
          },
        ]),
      },
    });

    const mockText = '台南必吃文章牛肉湯，推特選牛肉湯！';
    const places = await extractPlacesFromContent(mockText);
    
    expect(places.length).toBe(1);
    expect(places[0].name).toBe('文章牛肉湯');
    expect(places[0].query).toBe('台南市安平區 文章牛肉湯');
    expect(places[0].category).toBe('美食');
    expect(places[0].recommended_items).toContain('特選牛肉湯');
  });

  it('should handle multimodal image inputs', async () => {
    mockGenerateContent.mockResolvedValueOnce({
      response: {
        text: () => JSON.stringify([
          {
            name: '神農街',
            query: '台南中西區 神農街',
            category: '景點',
            recommended_items: ['文創市集'],
          },
        ]),
      },
    });

    const fakeBase64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const places = await extractPlacesFromContent(undefined, fakeBase64, 'image/png');

    expect(places.length).toBe(1);
    expect(places[0].name).toBe('神農街');
  });

  it('should handle markdown fenced json responses cleanly', async () => {
    mockGenerateContent.mockResolvedValueOnce({
      response: {
        text: () => '```json\n["台北101", "象山步道"]\n```',
      },
    });

    const mockText = '跨年看台北101煙火，去爬象山步道。';
    const places = await extractPlacesFromText(mockText);
    
    expect(places).toEqual(['台北101', '象山步道']);
  });

  it('should return an empty array if no places are found or text is empty', async () => {
    mockGenerateContent.mockResolvedValueOnce({
      response: {
        text: () => '[]',
      },
    });

    const mockText = '今天天氣真好，都在家裡睡覺。';
    const places = await extractPlacesFromText(mockText);
    
    expect(places).toEqual([]);

    const emptyResult = await extractPlacesFromText('');
    expect(emptyResult).toEqual([]);
  });
});
