import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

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

import {
  extractPlacesFromText,
  extractPlacesFromContent,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_GEMINI_FALLBACK_MODEL,
} from './gemini';

describe('Gemini AI Extraction (Issue #2 Guardrails)', () => {
  const originalModel = process.env.GEMINI_MODEL;
  const originalFallback = process.env.GEMINI_FALLBACK_MODEL;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GEMINI_API_KEY = 'test-gemini-key';
    delete process.env.GEMINI_MODEL;
    delete process.env.GEMINI_FALLBACK_MODEL;
  });

  afterEach(() => {
    if (originalModel !== undefined) process.env.GEMINI_MODEL = originalModel;
    else delete process.env.GEMINI_MODEL;
    if (originalFallback !== undefined) process.env.GEMINI_FALLBACK_MODEL = originalFallback;
    else delete process.env.GEMINI_FALLBACK_MODEL;
  });

  it('defaults to live-verified gemini-3.5-flash when GEMINI_MODEL env var is unset', async () => {
    mockGenerateContent.mockResolvedValueOnce({
      response: {
        text: () => JSON.stringify([{ name: '文章牛肉湯', query: '台南 文章牛肉湯' }]),
      },
    });

    await extractPlacesFromContent('台南文章牛肉湯好好喝');

    expect(mockGetGenerativeModel).toHaveBeenCalledTimes(1);
    expect(mockGetGenerativeModel).toHaveBeenCalledWith(
      expect.objectContaining({
        model: DEFAULT_GEMINI_MODEL,
      })
    );
    expect(DEFAULT_GEMINI_MODEL).toBe('gemini-3.5-flash');
    expect(DEFAULT_GEMINI_FALLBACK_MODEL).toBe('gemini-3.5-flash-lite');
  });

  it('falls back to backup model when primary model fails', async () => {
    mockGenerateContent
      .mockRejectedValueOnce(new Error('503 Service Unavailable'))
      .mockResolvedValueOnce({
        response: {
          text: () =>
            JSON.stringify([
              { name: '安平古堡', query: '台南安平區 安平古堡', category: '景點' },
            ]),
        },
      });

    const places = await extractPlacesFromContent('來去台南安平古堡散步');

    expect(places.length).toBe(1);
    expect(places[0].name).toBe('安平古堡');
    expect(mockGetGenerativeModel).toHaveBeenCalledTimes(2);
    expect(mockGetGenerativeModel).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ model: DEFAULT_GEMINI_MODEL })
    );
    expect(mockGetGenerativeModel).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ model: DEFAULT_GEMINI_FALLBACK_MODEL })
    );
  });

  it('does NOT trigger fallback when primary legitimately returns an empty array (FinOps guard)', async () => {
    mockGenerateContent.mockResolvedValueOnce({
      response: {
        text: () => '[]',
      },
    });

    const places = await extractPlacesFromContent('今天下雨好不想出門上班，只想窩在家追劇。');

    expect(places).toEqual([]);
    expect(mockGetGenerativeModel).toHaveBeenCalledTimes(1);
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
        text: () =>
          JSON.stringify([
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
        text: () =>
          JSON.stringify([
            {
              name: '神農街',
              query: '台南中西區 神農街',
              category: '景點',
              recommended_items: ['文創市集'],
            },
          ]),
      },
    });

    const fakeBase64 =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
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

  it('should return an empty array if text and image are empty', async () => {
    const emptyResult = await extractPlacesFromText('');
    expect(emptyResult).toEqual([]);
    expect(mockGetGenerativeModel).not.toHaveBeenCalled();
  });
});
