import { useMemo, useState } from 'react';
import { Check, Copy, FileCode2, FolderTree, Search } from 'lucide-react';
import type { AndroidSourceFile } from '../types/android';

interface SourceExplorerProps {
  files: AndroidSourceFile[];
  loading: boolean;
}

export default function SourceExplorer({ files, loading }: SourceExplorerProps) {
  const [selectedPath, setSelectedPath] = useState<string>('app/src/main/java/com/markoking/livetv/MainActivity.kt');
  const [category, setCategory] = useState<string>('All');
  const [query, setQuery] = useState('');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(files.map((f) => f.category)));
    return ['All', ...unique];
  }, [files]);

  const filteredFiles = useMemo(() => {
    return files.filter((file) => {
      const matchesCat = category === 'All' || file.category === category;
      const matchesQuery =
        !query.trim() ||
        file.path.toLowerCase().includes(query.toLowerCase()) ||
        file.content.toLowerCase().includes(query.toLowerCase());
      return matchesCat && matchesQuery;
    });
  }, [files, category, query]);

  const activeFile = useMemo(() => {
    return files.find((f) => f.path === selectedPath) || filteredFiles[0] || files[0];
  }, [files, filteredFiles, selectedPath]);

  const handleCopy = async (file: AndroidSourceFile) => {
    try {
      await navigator.clipboard.writeText(file.content);
      setCopiedPath(file.path);
      window.setTimeout(() => setCopiedPath(null), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <section id="source" className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-white">Complete Android Source Code</h2>
          <p className="mt-1 text-sm text-slate-400">
            Inspect every Kotlin, Manifest, Gradle, XML layout, and CI workflow file in the project.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#0E1219] border border-slate-800 rounded-lg">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                category === cat ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 border border-slate-800 rounded-xl bg-[#0D1017] overflow-hidden">
        {/* Left File Tree */}
        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-800 flex flex-col max-h-[560px]">
          <div className="p-3 border-b border-slate-800">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter files or symbols…"
                className="w-full pl-8 pr-3 py-2 text-xs bg-[#090B0F] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-800/50">
            {loading ? (
              <div className="p-4 text-xs text-slate-400">Loading project files…</div>
            ) : filteredFiles.length === 0 ? (
              <div className="p-4 text-xs text-slate-400">No files match "{query}".</div>
            ) : (
              filteredFiles.map((file) => {
                const isActive = activeFile?.path === file.path;
                const fileName = file.path.split('/').pop() || file.path;
                const folder = file.path.includes('/') ? file.path.slice(0, file.path.lastIndexOf('/')) : 'root';
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setSelectedPath(file.path)}
                    className={`w-full text-left px-3.5 py-2.5 flex items-start gap-2.5 transition-colors cursor-pointer ${
                      isActive ? 'bg-cyan-400/10 text-cyan-200' : 'hover:bg-slate-900/80 text-slate-300'
                    }`}
                  >
                    <FileCode2 className={`w-4 h-4 mt-0.5 shrink-0 ${isActive ? 'text-cyan-400' : 'text-slate-500'}`} />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium truncate">{fileName}</div>
                      <div className="text-[11px] font-mono text-slate-500 truncate">
                        {folder} · {(file.size / 1024).toFixed(1)} KB
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Code Viewer */}
        <div className="lg:col-span-8 flex flex-col max-h-[560px]">
          {activeFile ? (
            <>
              <div className="px-4 py-3 border-b border-slate-800 bg-[#0E1219] flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 min-w-0">
                  <FolderTree className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span className="text-xs font-mono text-slate-200 truncate">{activeFile.path}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(activeFile)}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-700 hover:border-slate-500 text-slate-200 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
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
            <div className="p-8 text-sm text-slate-400">Select a file from the left tree to inspect.</div>
          )}
        </div>
      </div>
    </section>
  );
}
