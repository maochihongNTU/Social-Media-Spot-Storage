'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { analyzeSocialMediaPostAction, savePlaces } from '../app/actions';
import type { GooglePlaceData } from '../lib/google-places';

interface IngestionFormProps {
  onPlacesSaved?: () => void;
}

const DRAFT_STORAGE_KEY = 'albo_ai_extracted_draft_v1';

const SAMPLE_POSTS = {
  tainan: `【台南必吃私房美食清單】
昨天去台南玩了一整天，推薦這幾家超讚的店：
1. 早餐必吃 阿堂鹹粥 ，料多味美
2. 中午去 安平古堡 拍照散步，古色古香
3. 傍晚去 神農街 喝咖啡逛文創市集
4. 晚餐吃 文章牛肉湯 ，推薦特選牛肉湯和牛肉燥飯！`,
  taipei: `【台北文青放鬆一日散策】
週末跟朋友的台北私房小旅行：
早上去 榕錦時光生活園區 散步喝咖啡，
中午去 永康街 尋找道地美食，
下午到 華山1914文創園區 看展覽，
晚上在 寧夏夜市 大啖排隊小吃！`,
};

function getInitialDraft() {
  if (typeof window === 'undefined') {
    return { places: [], text: '', hasDraft: false };
  }
  try {
    const savedDraft = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (savedDraft) {
      const parsed = JSON.parse(savedDraft);
      if (parsed && Array.isArray(parsed.places) && parsed.places.length > 0) {
        return {
          places: parsed.places as GooglePlaceData[],
          text: (parsed.text as string) || '',
          hasDraft: true,
        };
      }
    }
  } catch (e) {
    console.warn('Could not restore AI draft:', e);
  }
  return { places: [], text: '', hasDraft: false };
}

export default function IngestionForm({ onPlacesSaved }: IngestionFormProps) {
  const initialDraft = getInitialDraft();

  const [text, setText] = useState<string>(() => initialDraft.text);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<{ base64: string; mimeType: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [places, setPlaces] = useState<GooglePlaceData[]>(() => initialDraft.places);
  const [selectedPlaceIds, setSelectedPlaceIds] = useState<Set<string>>(
    () => new Set(initialDraft.places.map((p) => p.place_id))
  );
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [copiedFeedback, setCopiedFeedback] = useState(false);
  const [hasRestoredDraft, setHasRestoredDraft] = useState<boolean>(() => initialDraft.hasDraft);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const clearDraft = useCallback(() => {
    setPlaces([]);
    setSelectedPlaceIds(new Set());
    setText('');
    setImagePreview(null);
    setImageFile(null);
    setHasRestoredDraft(false);
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {}
  }, []);

  const handleImageSelected = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('請上傳圖片格式檔案（PNG, JPG, WebP 等）！');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      setImagePreview(result);
      setImageFile({
        base64: result,
        mimeType: file.type,
      });
      setError('');
    };
    reader.readAsDataURL(file);
  }, []);

  // Listen for clipboard paste events (e.g. Cmd+V screenshot from IG/Threads)
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          const file = items[i].getAsFile();
          if (file) {
            handleImageSelected(file);
            break;
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [handleImageSelected]);

  const handleRemoveImage = () => {
    setImagePreview(null);
    setImageFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleImageSelected(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const hasText = Boolean(text.trim().length > 0);
    const hasImage = Boolean(imageFile);

    if (!hasText && !hasImage) {
      setError('請先輸入貼文文字或上傳截圖，也可以點擊上方「+ 填入台南美食範例」快速試用！');
      return;
    }

    // Check if the text is ONLY a URL without image
    const urlPattern = /^(https?:\/\/[^\s]+)$/i;
    if (hasText && !hasImage && urlPattern.test(text.trim())) {
      setError('由於社群媒體(如 IG, Threads) 具有防爬蟲機制，系統無法直接讀取網址內容。建議您直接「螢幕截圖」並按 Cmd+V 貼上，或複製貼文文字！');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess(false);
    setPlaces([]);
    setSelectedPlaceIds(new Set());
    setHasRestoredDraft(false);

    try {
      const actionResult = await analyzeSocialMediaPostAction(
        text,
        imageFile?.base64,
        imageFile?.mimeType
      );
      if (!actionResult.ok) {
        setError(actionResult.error);
        return;
      }
      const results = actionResult.places;
      setPlaces(results);
      setSelectedPlaceIds(new Set(results.map((r) => r.place_id)));
      if (results.length === 0) {
        setError('找不到對應的地點，請嘗試提供更多描述或更清晰的截圖。');
      } else {
        // Save to local storage draft to prevent token waste
        try {
          localStorage.setItem(
            DRAFT_STORAGE_KEY,
            JSON.stringify({ text, places: results, timestamp: Date.now() })
          );
        } catch {}
      }
    } catch {
      setError('解析過程中發生錯誤，請稍後再試。');
    } finally {
      setLoading(false);
    }
  };

  const toggleSelection = (placeId: string) => {
    const newSelected = new Set(selectedPlaceIds);
    if (newSelected.has(placeId)) {
      newSelected.delete(placeId);
    } else {
      newSelected.add(placeId);
    }
    setSelectedPlaceIds(newSelected);
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      const placesToSave = places.filter((p) => selectedPlaceIds.has(p.place_id));
      await savePlaces(placesToSave, text || '截圖辨識貼文');
      setSuccess(true);
      clearDraft();
      if (onPlacesSaved) {
        onPlacesSaved();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '儲存失敗，請稍後再試。';
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleLoadPreset = (preset: 'tainan' | 'taipei') => {
    setText(SAMPLE_POSTS[preset]);
    handleRemoveImage();
    setError('');
    setSuccess(false);
    setCopiedFeedback(true);
    setTimeout(() => setCopiedFeedback(false), 2000);
  };

  return (
    <div className="w-full max-w-xl mx-auto flex flex-col gap-6">
      {success && (
        <div className="p-4 bg-emerald-50 text-emerald-800 rounded-2xl border border-emerald-200 flex items-center justify-between gap-3 shadow-sm animate-fade-in-up">
          <div className="flex items-center gap-2 text-sm font-medium">
            <span className="text-base">🎉</span>
            <span>成功儲存地點！已同步至您的景點收藏庫。</span>
          </div>
          <button
            onClick={() => setSuccess(false)}
            className="text-emerald-600 hover:text-emerald-900 text-xs font-semibold cursor-pointer"
          >
            關閉
          </button>
        </div>
      )}

      {hasRestoredDraft && places.length > 0 && (
        <div className="p-3.5 bg-blue-50/90 text-blue-900 rounded-2xl border border-blue-200 flex items-center justify-between gap-2 shadow-sm animate-fade-in-up text-xs">
          <div className="flex items-center gap-2">
            <span className="text-base">💾</span>
            <span>已為您自動保留上次 AI 解析的 <strong>{places.length}</strong> 個景點，切換分頁不會遺失！</span>
          </div>
          <button
            onClick={clearDraft}
            className="text-blue-700 hover:text-red-600 font-bold px-2 py-1 bg-white rounded-lg border border-blue-200 shadow-xs transition-colors shrink-0 cursor-pointer"
          >
            清空重試
          </button>
        </div>
      )}

      <div className="bg-white p-5 sm:p-7 rounded-3xl border border-gray-100 shadow-sm flex flex-col gap-4">
        {/* Tips Banner */}
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-3.5 rounded-2xl border border-blue-100 flex items-start gap-2.5 text-xs text-blue-900 leading-relaxed">
          <span className="text-base shrink-0">💡</span>
          <div>
            <strong className="font-bold">支援截圖與文字解析：</strong>
            在 IG 或 Threads 上截圖後，直接點擊下方「📸 選擇或拍攝截圖」或按 <kbd className="bg-white px-1.5 py-0.5 rounded border border-blue-200 font-mono text-[10px] font-bold">Cmd+V</kbd> 貼上即可辨識！
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <label htmlFor="post-content" className="text-sm font-bold text-gray-800 flex items-center gap-2">
              <span>📝</span>
              <span>貼文文字或截圖上傳</span>
            </label>

            {/* Quick Preset Buttons */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleLoadPreset('tainan')}
                className="text-xs text-blue-700 hover:text-blue-800 bg-blue-50 active:bg-blue-200 hover:bg-blue-100 px-3 py-1.5 rounded-xl font-bold transition-all active:scale-95 flex items-center gap-1 cursor-pointer"
              >
                <span>{copiedFeedback ? '✓' : '+'}</span>
                <span>填入台南美食範例</span>
              </button>
              <button
                type="button"
                onClick={() => handleLoadPreset('taipei')}
                className="text-xs text-indigo-700 hover:text-indigo-800 bg-indigo-50 active:bg-indigo-200 hover:bg-indigo-100 px-3 py-1.5 rounded-xl font-bold transition-all active:scale-95 flex items-center gap-1 cursor-pointer hidden sm:inline-flex"
              >
                <span>+</span>
                <span>台北文青範例</span>
              </button>
            </div>
          </div>

          {/* Textarea (iOS 16px font standard) */}
          <textarea
            id="post-content"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="複製 Instagram、Threads 或 Facebook 上的景點貼文文字並貼在此處，或直接點選下方上傳截圖..."
            className="w-full border border-gray-200 p-4 rounded-2xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all min-h-[120px] text-[16px] sm:text-sm text-gray-800 resize-y bg-gray-50/60 focus:bg-white placeholder:text-gray-400 shadow-inner"
          />

          {/* Image Dropzone / Preview */}
          {imagePreview ? (
            <div className="relative rounded-2xl border border-indigo-200 bg-indigo-50/40 p-3 flex items-center justify-between gap-3 animate-fade-in-up">
              <div className="flex items-center gap-3 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imagePreview}
                  alt="貼文截圖預覽"
                  className="w-16 h-16 object-cover rounded-xl border border-indigo-200 shadow-sm"
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-indigo-950 flex items-center gap-1">
                    <span>📸</span>
                    <span>已載入截圖</span>
                  </div>
                  <p className="text-[11px] text-indigo-700 truncate">
                    Gemini AI 將自動辨識打卡標籤與店名
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleRemoveImage}
                className="text-gray-400 hover:text-red-600 text-xs font-bold p-2 transition-colors shrink-0 active:scale-90 cursor-pointer"
              >
                移除 ✕
              </button>
            </div>
          ) : (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-center gap-3 cursor-pointer transition-all active:scale-[0.99] ${
                isDragging
                  ? 'border-blue-500 bg-blue-50/60 scale-[1.01]'
                  : 'border-gray-200 hover:border-blue-400 hover:bg-gray-50/60'
              }`}
            >
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-xl shrink-0">
                📸
              </div>
              <div className="text-center sm:text-left">
                <span className="text-xs font-bold text-gray-700 block">
                  點擊選擇照片 / 截圖 或拍攝照片
                </span>
                <span className="text-[11px] text-gray-400">
                  支援相簿選擇、拍照或剪貼簿貼上
                </span>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    handleImageSelected(e.target.files[0]);
                  }
                }}
              />
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 active:scale-95 text-white font-bold py-3.5 px-5 rounded-2xl shadow-md hover:shadow-lg disabled:opacity-60 transition-all flex justify-center items-center gap-2 text-sm cursor-pointer"
          >
            {loading ? (
              <>
                <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span>AI 智慧分析景點中...</span>
              </>
            ) : (
              <>
                <span>✨</span>
                <span>開始 AI 分析萃取景點</span>
              </>
            )}
          </button>
        </form>
      </div>

      {error && (
        <div className="p-4 bg-red-50 text-red-700 rounded-2xl border border-red-200 text-sm flex items-start gap-2 shadow-sm animate-fade-in-up">
          <span className="text-base shrink-0">⚠️</span>
          <span>{error}</span>
        </div>
      )}

      {places.length > 0 && (
        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex flex-col gap-4 animate-fade-in-up">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
              <span>🎯</span>
              <span>解析結果（共發現 {places.length} 個地點）</span>
            </h3>
            <span className="text-xs text-gray-500 font-medium">已選取 {selectedPlaceIds.size} 項</span>
          </div>

          <div className="flex flex-col gap-3">
            {places.map((place) => (
              <label
                key={place.place_id}
                className={`flex items-start p-4 border rounded-2xl transition-all cursor-pointer gap-3.5 active:scale-[0.99] ${
                  selectedPlaceIds.has(place.place_id)
                    ? 'border-blue-500 bg-blue-50/40 shadow-sm'
                    : 'border-gray-200 hover:border-gray-300 bg-white'
                }`}
              >
                <input
                  type="checkbox"
                  className="mt-1 w-5 h-5 text-blue-600 rounded-lg focus:ring-blue-500 shrink-0"
                  checked={selectedPlaceIds.has(place.place_id)}
                  onChange={() => toggleSelection(place.place_id)}
                />
                <div className="flex flex-col flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-bold text-gray-900 text-sm truncate">{place.name || '未知名稱'}</span>
                      {place.category && (
                        <span className="text-[10px] font-semibold bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded shrink-0">
                          {place.category}
                        </span>
                      )}
                    </div>
                    {place.rating ? (
                      <span className="text-xs font-semibold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200 shrink-0">
                        ⭐ {place.rating.toFixed(1)}
                      </span>
                    ) : null}
                  </div>

                  <span className="text-xs text-gray-500 mt-1 line-clamp-2">{place.formatted_address}</span>

                  {/* Recommended Dishes / Highlights */}
                  {place.recommended_items && place.recommended_items.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] text-indigo-700 font-bold">必點/亮點:</span>
                      {place.recommended_items.map((dish, i) => (
                        <span
                          key={i}
                          className="bg-indigo-50 text-indigo-700 text-[10px] px-2 py-0.5 rounded-full font-medium border border-indigo-100"
                        >
                          {dish}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </label>
            ))}
          </div>

          <button
            onClick={handleSave}
            disabled={saving || selectedPlaceIds.size === 0}
            className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 active:scale-95 disabled:from-gray-300 disabled:to-gray-300 text-white font-bold py-3.5 px-5 rounded-2xl shadow-md hover:shadow-lg disabled:shadow-none transition-all flex justify-center items-center gap-2 text-sm mt-1 cursor-pointer"
          >
            {saving ? '儲存中...' : `確認儲存所選的 ${selectedPlaceIds.size} 個地點`}
          </button>
        </div>
      )}
    </div>
  );
}
