import { useEffect, useState } from 'react';
import { Check, Copy, Download, FileCode2, Server } from 'lucide-react';
import type { AndroidSourceFile } from '../types/android';

interface WebsiteFilesResponse {
  zipDownloadUrl: string;
  zipSizeBytes: number;
  files: AndroidSourceFile[];
}

export default function WebsiteCodeExplorer() {
  const [data, setData] = useState<WebsiteFilesResponse | null>(null);
  const [selectedPath, setSelectedPath] = useState('api.php');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/website-files')
      .then((r) => r.json())
      .then((res: WebsiteFilesResponse) => setData(res))
      .catch(() => {});
  }, []);

  const files = data?.files || [];
  const activeFile = files.find((f) => f.path === selectedPath) || files[0];
  const zipKb = data?.zipSizeBytes ? `${(data.zipSizeBytes / 1024).toFixed(1)} KB` : '22 KB';

  const copyFile = async (f: AndroidSourceFile) => {
    try {
      await navigator.clipboard.writeText(f.content);
      setCopiedPath(f.path);
      window.setTimeout(() => setCopiedPath(null), 1800);
    } catch {
      // Ignore clipboard restriction
    }
  };

  return (
    <section id="website-code" className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-white">Complete PHP API, Web/PC App &amp; Admin Panel Code</h2>
          <p className="mt-1 text-sm text-slate-400">
            Upload these updated PHP files to <span className="font-mono text-slate-200">markoking.free.nf/htdocs/</span> so the exact same API powers your Mobile APK, Web/PC Browser App, and Admin Panel.
          </p>
        </div>

        <a
          href={data?.zipDownloadUrl || '/marko-king-website-api-admin.zip'}
          download="marko-king-website-api-admin.zip"
          className="px-4 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-semibold inline-flex items-center gap-2 shrink-0 whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          Download Website + API ZIP ({zipKb})
        </a>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 border border-slate-800 rounded-xl bg-[#0D1017] overflow-hidden">
        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-800 divide-y divide-slate-800/60">
          {files.map((file) => {
            const active = activeFile?.path === file.path;
            return (
              <button
                key={file.path}
                type="button"
                onClick={() => setSelectedPath(file.path)}
                className={`w-full text-left px-4 py-3.5 flex items-start gap-3 transition-colors cursor-pointer ${
                  active ? 'bg-cyan-400/10 text-cyan-200' : 'hover:bg-slate-900/70 text-slate-300'
                }`}
              >
                <FileCode2 className={`w-4 h-4 mt-0.5 shrink-0 ${active ? 'text-cyan-400' : 'text-slate-500'}`} />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold">{file.path}</div>
                  <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                    {file.category} · {(file.size / 1024).toFixed(1)} KB
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-8 flex flex-col max-h-[540px]">
          {activeFile ? (
            <>
              <div className="px-4 py-3 border-b border-slate-800 bg-[#0E1219] flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 min-w-0">
                  <Server className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span className="text-xs font-mono text-slate-200 truncate">{activeFile.path}</span>
                </div>
                <button
                  type="button"
                  onClick={() => copyFile(activeFile)}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-700 hover:border-slate-500 text-slate-200 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  {copiedPath === activeFile.path ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy File
                    </>
                  )}
                </button>
              </div>
              <div className="flex-1 overflow-auto p-4 bg-[#090B0F]">
                <pre className="text-xs font-mono leading-relaxed text-slate-200 whitespace-pre">
                  <code>{activeFile.content}</code>
                </pre>
              </div>
            </>
          ) : (
            <div className="p-8 text-xs text-slate-400">Loading website PHP files…</div>
          )}
        </div>
      </div>
    </section>
  );
}
