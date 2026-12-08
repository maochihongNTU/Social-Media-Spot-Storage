'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  getShortcutTokenStatusAction,
  rotateShortcutTokenAction,
} from '@/app/actions';

interface IosShortcutModalProps {
  variant?: 'button' | 'banner';
  isAuthenticated?: boolean;
}

export default function IosShortcutModal({
  variant = 'button',
  isAuthenticated = false,
}: IosShortcutModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedAuth, setCopiedAuth] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [tokenPrefix, setTokenPrefix] = useState<string | null>(null);
  const [generatedToken, setGeneratedToken] = useState<string | null>(null);
  const [tokenLoading, setTokenLoading] = useState(false);
  const [tokenError, setTokenError] = useState<string | null>(null);

  const [apiUrl] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return `${window.location.origin}/api/quick-ingest`;
    }
    return '';
  });

  useEffect(() => {
    if (!isOpen || !isAuthenticated) return;
    let active = true;
    getShortcutTokenStatusAction()
      .then((status) => {
        if (active && status.hasToken) {
          setTokenPrefix(status.tokenPrefix);
        }
      })
      .catch(() => {
        // Non-blocking status lookup
      });
    return () => {
      active = false;
    };
  }, [isOpen, isAuthenticated]);

  const handleClose = () => {
    setIsOpen(false);
    setGeneratedToken(null);
    setCopyError(null);
    setTokenError(null);
  };

  const handleCopyApiUrl = async () => {
    setCopyError(null);
    const targetUrl =
      apiUrl ||
      (typeof window !== 'undefined'
        ? `${window.location.origin}/api/quick-ingest`
        : '/api/quick-ingest');
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard API unavailable');
      }
      await navigator.clipboard.writeText(targetUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setCopiedUrl(false);
      setCopyError('瀏覽器未允許自動複製，請長按上方網址手動複製。');
    }
  };

  const handleRotateToken = async () => {
    setTokenLoading(true);
    setTokenError(null);
    setCopyError(null);
    try {
      const result = await rotateShortcutTokenAction();
      if (!result.ok) {
        setTokenError(result.error);
        return;
      }
      setGeneratedToken(result.data.rawToken);
      setTokenPrefix(result.data.tokenPrefix);
    } catch {
      setTokenError('無法產生個人捷徑金鑰，請稍後再試');
    } finally {
      setTokenLoading(false);
    }
  };

  const handleCopyAuthHeader = async () => {
    if (!generatedToken) return;
    setCopyError(null);
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard API unavailable');
      }
      await navigator.clipboard.writeText(`Bearer ${generatedToken}`);
      setCopiedAuth(true);
      setTimeout(() => setCopiedAuth(false), 2000);
    } catch {
      setCopiedAuth(false);
      setCopyError('無法自動複製金鑰，請長按下方整段 Bearer 金鑰手動複製。');
    }
  };

  const modalContent = isOpen ? (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in-up"
      onClick={handleClose}
    >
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
              <p className="text-xs text-gray-500">綁定個人安全金鑰，在社群分享即自動存進收藏庫</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 hover:text-gray-800 flex items-center justify-center text-sm font-bold transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        {copyError && (
          <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-2xl px-3.5 py-2.5">
            ⚠️ {copyError}
          </div>
        )}

        {/* Personal Security Key Section */}
        {isAuthenticated ? (
          <div className="bg-gradient-to-r from-indigo-50 to-blue-50 p-4 rounded-2xl border border-indigo-200/80 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-extrabold text-indigo-950 flex items-center gap-1.5">
                  <span>🔐</span>
                  <span>個人捷徑安全金鑰</span>
                </div>
                <p className="text-[11px] text-indigo-800/80 mt-0.5">
                  {tokenPrefix
                    ? `目前有效金鑰前綴：${tokenPrefix}（重新產生將立即撤銷舊金鑰）`
                    : '首次使用請先產生專屬金鑰，貼進捷徑標頭即可自動存檔。'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleRotateToken}
                disabled={tokenLoading}
                className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold rounded-xl text-xs shadow-xs transition-all shrink-0 cursor-pointer"
              >
                {tokenLoading
                  ? '產生中...'
                  : tokenPrefix
                    ? '重新產生金鑰'
                    : '產生個人金鑰'}
              </button>
            </div>

            {tokenError && (
              <div className="text-[11px] text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                ⚠️ {tokenError}
              </div>
            )}

            {generatedToken && (
              <div className="bg-white p-3 rounded-xl border border-indigo-200 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-amber-700">
                    ⚠️ 僅顯示這一次，請立刻複製貼到捷徑 Authorization 標頭：
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyAuthHeader}
                    className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-[11px] font-bold shrink-0 cursor-pointer"
                  >
                    {copiedAuth ? '✓ 已複製標頭值' : '複製 Bearer 金鑰'}
                  </button>
                </div>
                <div className="font-mono text-[10px] text-indigo-950 bg-slate-50 p-2 rounded-lg border border-slate-200 break-all select-all">
                  Bearer {generatedToken}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-amber-50 p-4 rounded-2xl border border-amber-200 flex items-center justify-between gap-3">
            <div className="text-xs text-amber-900">
              <strong className="font-bold block">🔐 需先登入以取得個人安全金鑰</strong>
              <span className="text-[11px] text-amber-800">
                為防止外部濫用 AI 額度，請先用 Google 登入後再產生專屬捷徑金鑰。
              </span>
            </div>
            <a
              href="/auth/login"
              className="px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-xs shrink-0"
            >
              前往登入
            </a>
          </div>
        )}

        {/* Quick Open Shortcuts Link */}
        <div className="flex items-center justify-between bg-gradient-to-r from-blue-50 to-indigo-50 p-3.5 rounded-2xl border border-blue-200/80">
          <div className="text-xs text-blue-950 font-bold">準備好開始建立了嗎？</div>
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
            <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px]">
              1
            </span>
            <span>建立新捷徑並開啟「在分享表單中顯示」</span>
          </div>
          <p className="text-[11px] text-gray-600 pl-7 leading-relaxed">
            打開「捷徑」App ➔ 點右上角 <strong>「＋」</strong> 命名為{' '}
            <strong>「ALBO 景點萃取」</strong> ➔ 點底部 <strong>(i) 資訊</strong> ➔ 開啟{' '}
            <strong>「在分享表單中顯示」</strong>。
          </p>
        </div>

        {/* Step 2 */}
        <div className="bg-slate-50 p-4 rounded-2xl border border-gray-200 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-gray-900">
              <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px]">
                2
              </span>
              <span>加入「取得 URL 內容」動作（核心）</span>
            </div>
            <button
              type="button"
              onClick={handleCopyApiUrl}
              className="px-2.5 py-1 bg-white hover:bg-gray-100 text-blue-700 border border-blue-200 rounded-lg text-xs font-bold shadow-2xs transition-all active:scale-95 cursor-pointer"
            >
              {copiedUrl ? '✓ 已複製 API' : '複製 API 網址'}
            </button>
          </div>

          <div className="pl-7 space-y-2 text-[11px] text-gray-600">
            <div>
              ① 搜尋 <strong>「取得 URL 內容」</strong> 並加入，URL 貼上：
              <div className="font-mono text-[10px] text-blue-900 bg-blue-50/70 p-2 rounded-lg border border-blue-100 mt-1 truncate select-all">
                {apiUrl || 'https://<您的網站網域>/api/quick-ingest'}
              </div>
            </div>
            <div>
              ② 點展開箭頭 <strong>「&gt;」</strong> 設定參數：
              <ul className="list-disc pl-4 mt-1 space-y-1 text-gray-700">
                <li>
                  方法：改為 <strong>POST</strong>
                </li>
                <li>
                  標頭 1：<code>Content-Type</code> ➔ <code>application/json</code>
                </li>
                <li>
                  標頭 2：<code>Authorization</code> ➔ 貼上上方複製的{' '}
                  <strong>
                    <code>Bearer &lt;個人金鑰&gt;</code>
                  </strong>
                </li>
                <li>
                  要求內文（選 <strong>JSON</strong>）：
                  <br />• 文字欄位 <code>text</code> ➔ 選 <strong>捷徑輸入</strong>
                  <br />• 布林值欄位 <code>autoSave</code> ➔ 設為 <strong>True</strong>（自動存入收藏庫）
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Step 3 */}
        <div className="bg-slate-50 p-4 rounded-2xl border border-gray-200 flex flex-col gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-gray-900">
            <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px]">
              3
            </span>
            <span>加入「取得詞典值」＋「顯示通知」（顯示真實存檔結果）</span>
          </div>
          <p className="text-[11px] text-gray-600 pl-7 leading-relaxed">
            ① 加入 <strong>「取得詞典值」</strong>：鍵填入 <code>message</code>（從「URL 的內容」取得）。
            <br />② 加入 <strong>「顯示通知」</strong>：內文選取上一步的 <strong>「詞典值」</strong>，這樣就能即時看到實際存檔筆數或錯誤提醒！
          </p>
        </div>

        {/* Done feedback */}
        <div className="bg-emerald-50 p-3 rounded-2xl border border-emerald-200 flex items-center gap-2 text-xs text-emerald-900 font-bold">
          <span>🚀</span>
          <span>
            <strong>如何使用：</strong>在 IG 或 Threads 複製貼文文字後點「分享 ⎋」➔ 選「ALBO 景點萃取」即可自動入庫！
          </span>
        </div>

        {/* Close Button */}
        <button
          type="button"
          onClick={handleClose}
          className="w-full py-3 rounded-2xl bg-gray-900 hover:bg-black text-white font-bold text-xs shadow-md transition-all active:scale-98 cursor-pointer"
        >
          完成教學，開始使用！
        </button>
      </div>
    </div>
  ) : null;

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
                在 IG 或 Threads 分享面板一鍵自動解析並存入收藏庫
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

      {/* Portal Modal to document.body so it escapes z-40 sticky header stacking context */}
      {modalContent && typeof document !== 'undefined'
        ? createPortal(modalContent, document.body)
        : null}
    </>
  );
}
