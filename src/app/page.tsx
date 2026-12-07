import { createClient } from '@/utils/supabase/server';
import LoginButton from '@/components/LoginButton';
import Dashboard from '@/components/Dashboard';
import IosShortcutModal from '@/components/IosShortcutModal';
import { getSavedPlaces, getItineraries, type SavedPlaceRecord, type ItineraryRecord } from '@/app/actions';

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let initialPlaces: SavedPlaceRecord[] = [];
  let initialItineraries: ItineraryRecord[] = [];

  if (user) {
    [initialPlaces, initialItineraries] = await Promise.all([
      getSavedPlaces(),
      getItineraries(),
    ]);
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between p-4 sm:p-8">
      {user ? (
        <Dashboard
          userEmail={user.email || ''}
          initialPlaces={initialPlaces}
          initialItineraries={initialItineraries}
        />
      ) : (
        <div className="max-w-4xl mx-auto w-full flex flex-col items-center justify-center my-auto py-12 gap-10">
          {/* Hero Header */}
          <div className="flex flex-col items-center text-center gap-4 max-w-2xl animate-fade-in-up">
            <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white text-3xl font-black shadow-xl shadow-blue-500/25 mb-2">
              A
            </div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200/60 text-blue-700 text-xs font-bold">
              <span>✨</span>
              <span>社群貼文景點一鍵珍藏 ✕ AI 智慧排程</span>
            </div>
            <h1 className="text-4xl sm:text-5xl font-black text-slate-900 tracking-tight leading-tight">
              把社群看到的景點，
              <br />
              <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                秒變你的專屬旅遊行程
              </span>
            </h1>
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
              每次在 Instagram、Threads 看到推薦美食景點總是截圖後找不到？
              貼上文字，AI 自動為你萃取地標、查詢營業時間與地址，排好每一天的完美旅程。
            </p>
          </div>

          {/* Login Card with iPhone Shortcut Banner */}
          <div className="w-full max-w-md bg-white p-8 rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-100 flex flex-col items-center gap-5 text-center animate-fade-in-up">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">立即開始您的旅行規劃</h2>
              <p className="text-xs text-slate-500 mt-1">使用 Google 帳號登入，雲端安全同步您的私房景點庫</p>
            </div>

            <LoginButton />

            {/* iPhone Shortcut Feature Guide */}
            <div className="w-full pt-1">
              <IosShortcutModal variant="banner" />
            </div>

            <span className="text-[11px] text-slate-400">
              免註冊手續 • 登入即享完整 AI 景點萃取與行程排定
            </span>
          </div>

          {/* Feature Highlights Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 w-full mt-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex flex-col gap-2">
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-lg font-bold">
                🤖
              </div>
              <h3 className="font-bold text-slate-900 text-sm">Gemini AI 智能辨識</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                自動從落落長的社群貼文中過濾廢話，精準抓出真實店家與景點名稱。
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex flex-col gap-2">
              <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center text-lg font-bold">
                📍
              </div>
              <h3 className="font-bold text-slate-900 text-sm">Google Maps 驗證</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                自動比對真實地理座標、星級評分、完整地址與各日營業時段。
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex flex-col gap-2">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-lg font-bold">
                🗓️
              </div>
              <h3 className="font-bold text-slate-900 text-sm">多日行程時間軸</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                將珍藏的景點自由指派給第 1 天、第 2 天，時間軸一覽無遺。
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex flex-col gap-2">
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-lg font-bold">
                🗺️
              </div>
              <h3 className="font-bold text-slate-900 text-sm">地圖探索與導航</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                地圖視覺化標記所有私房點位，一鍵開啟 Google 地圖即刻出發。
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="text-center text-xs text-slate-400 py-4 mt-8">
        ALBO Spots © {new Date().getFullYear()} • 讓旅遊收藏與行程規劃變得簡單優雅
      </footer>
    </div>
  );
}
