'use client';

import React, { useState } from 'react';

interface IosShortcutModalProps {
  variant?: 'button' | 'banner';
}

export default function IosShortcutModal({ variant = 'button' }: IosShortcutModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [apiUrl] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return `${window.location.origin}/api/quick-ingest`;
    }
    return '';
  });

  const handleCopyApiUrl = async () => {
    const targetUrl = apiUrl || (typeof window !== 'undefined' ? `${window.location.origin}/api/quick-ingest` : '');
    if (!targetUrl) return;
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <>
      {/* Trigger Button or Banner */}
      {variant === 'banner' ? (
        <div
          onClick={() => setIsOpen(true)}
          className="w-full bg-gradient-to-r from-blue-500/10 via-indigo-500/10 to-purple-500/10 hover:from-blue-500/15 hover:via-indigo-500/15 hover:to-purple-500/15 p-3 rounded-2xl border border-blue-200/60 flex items-center justify-between gap-3 cursor-pointer transition-all active:scale-[0.99] group shadow-xs"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center text-sm font-bold shrink-0 shadow-sm">
              ⚡
            </div>
            <div className="min-w-0 text-left">
              <span className="text-xs font-bold text-gray-900 block group-hover:text-blue-600 transition-colors">
                手把手 iPhone 捷徑建立教學
              </span>
              <span className="text-[11px] text-gray-500 block truncate">
                在 IG 或 Threads 分享面板一鍵自動解析景點
              </span>
            </div>
          </div>
          <span className="text-xs text-blue-600 font-bold px-2.5 py-1 bg-white rounded-lg border border-blue-200 shadow-2xs shrink-0">
            開啟教學 →
          </span>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-blue-50 to-indigo-50 hover:from-blue-100 hover:to-indigo-100 border border-blue-200 text-blue-700 text-xs font-bold transition-all active:scale-95 shadow-xs cursor-pointer"
        >
          <span>⚡</span>
          <span>iPhone 捷徑手把手教學</span>
        </button>
      )}

      {/* Modal Dialog */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in-up">
          <div
            className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-100 flex flex-col gap-5 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center text-lg font-bold shadow-md shadow-blue-500/20">
                  📲
                </div>
                <div>
                  <h3 className="text-base font-black text-gray-900">手把手 iPhone 捷徑建立指南</h3>
                  <p className="text-xs text-gray-500">只需 4 個動作，10 秒在社群享受一鍵解析</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 hover:text-gray-800 flex items-center justify-center text-sm font-bold transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Quick Open Shortcuts Link */}
            <div className="flex items-center justify-between bg-gradient-to-r from-blue-50 to-indigo-50 p-3.5 rounded-2xl border border-blue-200/80">
              <div className="text-xs text-blue-950 font-bold">
                準備好開始了嗎？
              </div>
              <a
                href="shortcuts://create-shortcut"
                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold rounded-xl text-xs shadow-xs transition-all flex items-center gap-1 shrink-0"
              >
                <span>開啟 iPhone 捷徑 App</span>
                <span>➔</span>
              </a>
            </div>

            {/* Step 1 */}
            <div className="bg-slate-50 p-4 rounded-2xl border border-gray-200 flex flex-col gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-gray-900">
                <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px]">1</span>
                <span>建立新捷徑並命名</span>
              </div>
              <p className="text-[11px] text-gray-600 pl-7 leading-relaxed">
                打開「捷徑」App ➔ 點右上角 <strong>「＋」</strong> ➔ 點頂部名稱選「重新命名」，輸入 <strong>「ALBO 景點萃取」</strong>。
              </p>
            </div>

            {/* Step 2 */}
            <div className="bg-slate-50 p-4 rounded-2xl border border-gray-200 flex flex-col gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-gray-900">
                <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px]">2</span>
                <span>開啟「在分享表單中顯示」</span>
              </div>
              <p className="text-[11px] text-gray-600 pl-7 leading-relaxed">
                點擊底部的 <strong>「(i) 資訊圖示」</strong> ➔ 將 <strong>「在分享表單中顯示」</strong> 開關開啟（綠色）。
              </p>
            </div>

            {/* Step 3 */}
            <div className="bg-slate-50 p-4 rounded-2xl border border-gray-200 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-gray-900">
                  <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px]">3</span>
                  <span>加入「取得 URL 內容」動作（核心）</span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyApiUrl}
                  className="px-2.5 py-1 bg-white hover:bg-gray-100 text-blue-700 border border-blue-200 rounded-lg text-xs font-bold shadow-2xs transition-all active:scale-95 cursor-pointer"
                >
                  {copied ? '✓ 已複製 API' : '複製 API 網址'}
                </button>
              </div>

              <div className="pl-7 space-y-2 text-[11px] text-gray-600">
                <div>
                  ① 在下方搜尋 <strong>「取得 URL 內容」</strong> 並加入。
                </div>
                <div>
                  ② <strong>URL 欄位</strong>：貼上剛才複製的 API 網址：
                  <div className="font-mono text-[10px] text-blue-900 bg-blue-50/70 p-2 rounded-lg border border-blue-100 mt-1 truncate">
                    {apiUrl || 'http://192.168.68.105:3000/api/quick-ingest'}
                  </div>
                </div>
                <div>
                  ③ 點展開箭頭 <strong>「&gt;」</strong>：
                  <ul className="list-disc pl-4 mt-1 space-y-1 text-gray-700">
                    <li>方法：改為 <strong>POST</strong></li>
                    <li>標頭：新增 <code>Content-Type</code> ➔ <code>application/json</code></li>
                    <li>要求內文：選 <strong>JSON</strong> ➔ 新增欄位 <code>text</code> ➔ 選 <strong>捷徑輸入</strong></li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Step 4 */}
            <div className="bg-slate-50 p-4 rounded-2xl border border-gray-200 flex flex-col gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-gray-900">
                <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px]">4</span>
                <span>加入「顯示通知」並完成！</span>
              </div>
              <p className="text-[11px] text-gray-600 pl-7 leading-relaxed">
                搜尋並加入 <strong>「顯示通知」</strong> 動作 ➔ 填入 <code>🎉 ALBO 已成功分析景點！</code> ➔ 點右上角「完成」儲存。
              </p>
            </div>

            {/* Done feedback */}
            <div className="bg-emerald-50 p-3 rounded-2xl border border-emerald-200 flex items-center gap-2 text-xs text-emerald-900 font-bold">
              <span>🚀</span>
              <span><strong>如何使用：</strong>在 IG 或 Threads 點「分享 ⎋」➔ 選「ALBO 景點萃取」即可！</span>
            </div>

            {/* Close Button */}
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="w-full py-3 rounded-2xl bg-gray-900 hover:bg-black text-white font-bold text-xs shadow-md transition-all active:scale-98 cursor-pointer"
            >
              完成教學，開始使用！
            </button>
          </div>
        </div>
      )}
    </>
  );
}
