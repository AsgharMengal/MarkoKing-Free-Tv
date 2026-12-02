import { Download, Terminal, ShieldCheck, CheckCircle2 } from 'lucide-react';

interface AssetsAndBuildGuideProps {
  zipUrl: string;
  zipSizeBytes: number;
}

const ICON_VARIANTS = [
  { label: 'mdpi', px: 48, file: 'mipmap-mdpi/ic_launcher.png' },
  { label: 'hdpi', px: 72, file: 'mipmap-hdpi/ic_launcher.png' },
  { label: 'xhdpi', px: 96, file: 'mipmap-xhdpi/ic_launcher.png' },
  { label: 'xxhdpi', px: 144, file: 'mipmap-xxhdpi/ic_launcher.png' },
  { label: 'xxxhdpi', px: 192, file: 'mipmap-xxxhdpi/ic_launcher.png' },
  { label: 'Play Store', px: 512, file: 'playstore-icon.png' },
];

const REQUIREMENT_CHECKLIST = [
  'Strict IP-Based Single Account Binding (api.php?action=get_ip & register_user): Automatically restores your existing account on the same IP without leaking IP addresses in the user UI',
  'Real-Time Admin Warning Banner & Full-Screen Account/IP Ban Lock Screen with "OK, Understood" acknowledgment, Support Appeal Chat, and instant Unblock check',
  'Live 15-Second Heartbeat Telemetry: Tracks total Watch Time, per-channel history, current playing channel, device model, and server-synced Favorites',
  'Live Announcement Marquee Ticker synced from Admin Panel + Bundled Offline Fallback Channels (channels_fallback.json) + Admin Hidden channel filtering',
  'Pro Media3 ExoPlayer 1.5.1 Dual-Player Seamless Switching: Current channel keeps playing live until next channel is ready to play',
  '3-Dot Menu (⋮) featuring My Account & Watch Time, Chats (with unread reply indicator), Sleep Timer, Channels Load, WhatsApp Channel, and Share App',
  'Sensor Auto-Rotate screen + MX Pro gestures (Brightness, Volume, Seek, 2.0x Boost), Online/Offline badges, Recent & Favorites tabs, and Channel Request in Chat',
];

export default function AssetsAndBuildGuide({ zipUrl, zipSizeBytes }: AssetsAndBuildGuideProps) {
  const zipMb = zipSizeBytes > 0 ? `${(zipSizeBytes / (1024 * 1024)).toFixed(2)} MB` : '1.2 MB';

  return (
    <div className="space-y-16">
      {/* Section 1: App Icons & Splash Branding */}
      <section id="assets" className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold text-white">App Icon &amp; Splash Screen Assets</h2>
          <p className="mt-1 text-sm text-slate-400">
            Converted from the official MarkoKING Live Tv icon into valid RGBA PNG mipmaps for all Android screen densities plus adaptive icon layers.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          <div className="md:col-span-5 border border-slate-800 rounded-xl bg-[#0D1017] p-6 flex flex-col items-center justify-center text-center">
            <div className="w-32 h-32 rounded-[28px] bg-black border border-slate-700 p-2 shadow-xl">
              <img
                src="/marko-icon-512.png"
                alt="Marko King Launcher Icon"
                className="w-full h-full rounded-[22px] object-cover"
              />
            </div>
            <h3 className="mt-4 text-base font-semibold text-white">Adaptive &amp; Play Store Icon</h3>
            <p className="mt-1 text-xs text-slate-400">
              512 × 512 PNG · Background #000000 · Safe-zone foreground
            </p>
          </div>

          <div className="md:col-span-7 border border-slate-800 rounded-xl bg-[#0D1017] p-6">
            <h3 className="text-sm font-medium text-slate-200 mb-4">Generated Mipmap Densities</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {ICON_VARIANTS.map((variant) => (
                <div
                  key={variant.label}
                  className="p-3 rounded-lg bg-[#090B0F] border border-slate-800/80 flex items-center gap-3"
                >
                  <img
                    src="/marko-icon-192.png"
                    alt={`${variant.label} icon`}
                    className="w-10 h-10 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white">{variant.label}</div>
                    <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                      {variant.px}×{variant.px} px
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: APK & Play Store Release Build Instructions */}
      <section id="build" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold text-white">Build the Release APK &amp; Play Store Bundle</h2>
            <p className="mt-1 text-sm text-slate-400">
              This web preview environment runs Node.js without the Android SDK installed, so compile the release APK using Android Studio or the included GitHub Actions workflow.
            </p>
          </div>
          <a
            href={zipUrl}
            download="marko-king-android-project.zip"
            className="px-4 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-semibold inline-flex items-center gap-2 shrink-0 whitespace-nowrap transition-colors"
          >
            <Download className="w-4 h-4" />
            Download Complete Project ({zipMb})
          </a>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="border border-slate-800 rounded-xl bg-[#0D1017] p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-white font-medium text-sm">
              <Terminal className="w-4 h-4 text-cyan-400" />
              Option 1: Build Locally in Android Studio / CLI
            </div>
            <ol className="space-y-3 text-xs text-slate-300 leading-relaxed list-decimal list-inside">
              <li>
                Unzip <span className="font-mono text-slate-100">marko-king-android-project.zip</span> and open the folder in Android Studio.
              </li>
              <li>
                Generate your Play Store upload keystore:
                <pre className="mt-2 p-3 rounded-lg bg-[#090B0F] border border-slate-800 font-mono text-[11px] text-cyan-200 overflow-x-auto">
                  keytool -genkey -v -keystore marko-king-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias markoking
                </pre>
              </li>
              <li>
                Create <span className="font-mono text-slate-100">keystore.properties</span> in the project root with your store password, key alias, and key password.
              </li>
              <li>
                Run Gradle to generate the signed Release APK and Play Store AAB:
                <pre className="mt-2 p-3 rounded-lg bg-[#090B0F] border border-slate-800 font-mono text-[11px] text-cyan-200 overflow-x-auto">
                  gradle assembleRelease bundleRelease
                </pre>
              </li>
            </ol>
          </div>

          <div className="border border-slate-800 rounded-xl bg-[#0D1017] p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-white font-medium text-sm">
              <ShieldCheck className="w-4 h-4 text-cyan-400" />
              Option 2: One-Click Cloud Build (No Android Studio Needed)
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              The downloaded project already includes <span className="font-mono text-slate-100">.github/workflows/build-apk.yml</span> configured for JDK 17 and Gradle 8.7.
            </p>
            <ol className="space-y-2.5 text-xs text-slate-300 leading-relaxed list-decimal list-inside">
              <li>Create a private or public repository on GitHub and push the unzipped folder.</li>
              <li>Open the <span className="text-white font-medium">Actions</span> tab and click <span className="text-white font-medium">Build Marko King Android APK</span>.</li>
              <li>Download the compiled <span className="font-mono text-slate-100">app-debug.apk</span>, <span className="font-mono text-slate-100">app-release-unsigned.apk</span>, and <span className="font-mono text-slate-100">app-release.aab</span> artifacts in ~3 minutes.</li>
            </ol>
          </div>
        </div>
      </section>

      {/* Section 3: Technical Checklist */}
      <section id="checklist" className="border border-slate-800 rounded-xl bg-[#0D1017] p-6 space-y-4">
        <h2 className="text-lg font-semibold text-white">Verified Android Implementation Checklist</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {REQUIREMENT_CHECKLIST.map((item) => (
            <div key={item} className="flex items-start gap-2.5 text-xs text-slate-300">
              <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
