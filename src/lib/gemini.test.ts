import { describe, it, expect } from 'vitest';
import { extractPlacesFromText } from './gemini';

describe('Gemini AI Extraction', () => {
  it('should extract location names from a given social media text', async () => {
    const mockText = '昨天去吃了「阿堂鹹粥」，然後去「安平古堡」走走，超讚！';
    
    // For TDD, we expect this function to exist and return a Promise<string[]>
    // The implementation will mock the AI response in tests, but the interface should be testable.
    const places = await extractPlacesFromText(mockText);
    
    expect(places).toBeInstanceOf(Array);
    // Note: Since this is calling an AI, in a real test we'd mock the API fetch.
    // Assuming the mock is set up in the implementation file during testing.
    expect(places).toContain('阿堂鹹粥');
    expect(places).toContain('安平古堡');
  });

  it('should return an empty array if no places are found', async () => {
    const mockText = '今天天氣真好，都在家裡睡覺。';
    const places = await extractPlacesFromText(mockText);
    
    expect(places).toEqual([]);
  });
});
