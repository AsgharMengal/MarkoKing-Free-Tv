import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import AssetsAndBuildGuide from './components/AssetsAndBuildGuide';
import DevicePreview from './components/DevicePreview';
import SourceExplorer from './components/SourceExplorer';
import type { AndroidProjectResponse } from './types/android';

export default function App() {
  const [project, setProject] = useState<AndroidProjectResponse | null>(null);
  const [loading, setLoading] = useState(true);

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

  return (
    <div className="min-h-screen bg-[#090B0F] text-slate-100">
      {/* Three-Zone Top Bar */}
      <header className="sticky top-0 z-50 bg-[#090B0F]/90 backdrop-blur-md border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a href="#preview" className="text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
            Marko King
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
            <a href="#preview" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Live Preview
            </a>
            <a href="#source" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Source Files
            </a>
            <a href="#assets" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Icons &amp; Splash
            </a>
            <a href="#build" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Build APK
            </a>
          </nav>

          <a
            href={project?.zipDownloadUrl || '/marko-king-android-project.zip'}
            download="marko-king-android-project.zip"
            className="px-4 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 rounded-lg hover:bg-cyan-300 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Download Project ZIP
          </a>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-20">
        <DevicePreview />
        <SourceExplorer files={project?.files || []} loading={loading} />
        <AssetsAndBuildGuide
          zipUrl={project?.zipDownloadUrl || '/marko-king-android-project.zip'}
          zipSizeBytes={project?.zipSizeBytes || 0}
        />
      </main>

      <footer className="border-t border-slate-800/80 py-8 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span>Marko King Android Project · com.markoking.livetv</span>
          <span>Target URL: https://markoking.free.nf/</span>
        </div>
      </footer>
    </div>
  );
}
