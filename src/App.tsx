import { useEffect, useState } from 'react';
import { Download, Monitor, Smartphone } from 'lucide-react';
import AdminPanel from './components/AdminPanel';
import AssetsAndBuildGuide from './components/AssetsAndBuildGuide';
import DevicePreview from './components/DevicePreview';
import SourceExplorer from './components/SourceExplorer';
import WebPcPlayer from './components/WebPcPlayer';
import WebsiteCodeExplorer from './components/WebsiteCodeExplorer';
import type { AndroidProjectResponse } from './types/android';

export default function App() {
  const [project, setProject] = useState<AndroidProjectResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [playerMode, setPlayerMode] = useState<'web-pc' | 'mobile-sim'>('web-pc');
  const [theme, setTheme] = useState<'midnight' | 'emerald' | 'crimson' | 'light'>(() => {
    const saved = localStorage.getItem('mk_studio_theme');
    if (saved === 'emerald' || saved === 'crimson' || saved === 'light' || saved === 'midnight') {
      return saved;
    }
    return 'midnight';
  });
  const [refreshSignal, setRefreshSignal] = useState(0);

  useEffect(() => {
    fetch('/api/android-files')
      .then((res) => res.json())
      .then((data: AndroidProjectResponse) => {
        setProject(data);
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
  }, []);

  const handleThemeChange = (next: 'midnight' | 'emerald' | 'crimson' | 'light') => {
    setTheme(next);
    localStorage.setItem('mk_studio_theme', next);
  };

  const [mobileSection, setMobileSection] = useState<'tv' | 'admin' | 'code'>('tv');

  const rootBg =
    theme === 'emerald'
      ? 'bg-[#050C09]'
      : theme === 'crimson'
      ? 'bg-[#0C0609]'
      : 'bg-[#000000]';

  return (
    <div className={`min-h-screen ${rootBg} text-slate-100 transition-colors`}>
      {/* Top App Bar (56px Native Mobile Bar on phones, Broadcast Studio Bar on PC) */}
      <header className="sticky top-0 z-50 bg-[#111318]/95 backdrop-blur-md border-b border-[#2E3545]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-3 sm:gap-8">
          <a href="#web-tv" className="flex items-center gap-2.5 min-w-0 shrink-0">
            <img src="/marko-icon-192.png" alt="MarkoKING" className="w-8 h-8 rounded-lg object-cover shrink-0" />
            <span className="text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap truncate">
              MarkoKING Live Tv
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
            <a href="#web-tv" className="hover:text-[#00FFFF] transition-colors whitespace-nowrap shrink-0">
              Web &amp; PC TV
            </a>
            <a href="#admin" className="hover:text-[#00FFFF] transition-colors whitespace-nowrap shrink-0">
              Admin Panel
            </a>
            <a href="#website-code" className="hover:text-[#00FFFF] transition-colors whitespace-nowrap shrink-0">
              Website PHP Code
            </a>
            <a href="#source" className="hover:text-[#00FFFF] transition-colors whitespace-nowrap shrink-0">
              Android App
            </a>
          </nav>

          {/* Compact Mobile Mode Switcher (< md) */}
          <div className="flex md:hidden items-center gap-1 p-0.5 rounded-lg bg-[#1E232D] border border-[#2E3545]">
            <button
              type="button"
              onClick={() => setMobileSection('tv')}
              className={`px-2 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                mobileSection === 'tv' ? 'bg-[#00FFFF] text-[#031518]' : 'text-slate-300'
              }`}
            >
              TV
            </button>
            <button
              type="button"
              onClick={() => setMobileSection('admin')}
              className={`px-2 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                mobileSection === 'admin' ? 'bg-[#00FFFF] text-[#031518]' : 'text-slate-300'
              }`}
            >
              Admin
            </button>
            <button
              type="button"
              onClick={() => setMobileSection('code')}
              className={`px-2 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                mobileSection === 'code' ? 'bg-[#00FFFF] text-[#031518]' : 'text-slate-300'
              }`}
            >
              ZIP
            </button>
          </div>

          <a
            href="/marko-king-website-api-admin.zip"
            download="marko-king-website-api-admin.zip"
            className="hidden sm:inline-flex px-4 py-2 text-xs font-semibold text-[#031518] bg-[#00FFFF] rounded-lg hover:bg-cyan-300 transition-colors items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Download Website + API ZIP
          </a>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-2 sm:px-6 py-3 sm:py-10 space-y-16">
        {/* Workspace 1: Web/PC Live TV App + Mobile App Simulator */}
        <section id="web-tv" className={`${mobileSection === 'tv' ? 'block' : 'hidden md:block'} space-y-4 sm:space-y-6`}>
          <div className="hidden md:flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white [text-wrap:balance]">
                MarkoKING Live Tv — Web, PC &amp; Mobile Broadcast App
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                Smart Dual-Player Live TV with keyboard shortcuts, multi-theme support, auto HD adaptation, and unified API sync.
              </p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-[#111318] border border-[#2E3545] rounded-lg shrink-0">
              <button
                type="button"
                onClick={() => setPlayerMode('web-pc')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  playerMode === 'web-pc' ? 'bg-[#00FFFF] text-[#031518] font-semibold' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                Web &amp; PC Player
              </button>
              <button
                type="button"
                onClick={() => setPlayerMode('mobile-sim')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  playerMode === 'mobile-sim' ? 'bg-[#00FFFF] text-[#031518] font-semibold' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                Android Phone Preview
              </button>
            </div>
          </div>

          {playerMode === 'web-pc' ? (
            <WebPcPlayer
              theme={theme}
              onThemeChange={handleThemeChange}
              refreshSignal={refreshSignal}
            />
          ) : (
            <DevicePreview />
          )}
        </section>

        {/* Workspace 2: Complete Admin Control Panel */}
        <div className={mobileSection === 'admin' ? 'block pb-16 md:pb-0' : 'hidden md:block'}>
          <AdminPanel
            onDataUpdated={() => setRefreshSignal((s) => s + 1)}
            onThemeApplied={handleThemeChange}
          />
        </div>

        {/* Workspace 3: Complete Hosting PHP Code (api.php + index.php + admin.php) */}
        <div className={mobileSection === 'code' ? 'block pb-16 md:pb-0 space-y-12' : 'hidden md:block space-y-20'}>
          <WebsiteCodeExplorer />

          {/* Workspace 4: Android APK Source & Direct APK Release */}
          <SourceExplorer files={project?.files || []} loading={loading} />
          <AssetsAndBuildGuide
            zipUrl={project?.zipDownloadUrl || '/marko-king-android-project.zip'}
            zipSizeBytes={project?.zipSizeBytes || 0}
          />
        </div>
      </main>

      <footer className="hidden md:block border-t border-[#2E3545] py-8 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span>MarkoKING Live Tv · Web, PC, Admin Panel &amp; Android (com.markoking.livetv)</span>
          <a
            href="https://github.com/AsgharMengal/MarkoKing-Free-Tv/releases/download/v2.0.1-4/MarkoKING-LiveTV-v2.0.1.apk"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#00FFFF] hover:underline"
          >
            Direct Android APK v2.0.1
          </a>
        </div>
      </footer>
    </div>
  );
}
