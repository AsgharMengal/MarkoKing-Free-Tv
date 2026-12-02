<?php
/**
 * MarkoKING Live Tv — Mobile App Theme + PC Smart TV Broadcast Suite (v4.5)
 * Auto-detects Mobile vs PC:
 *  - Mobile Browser -> Native MarkoKING Android App Theme (#000000 / #111318 / #00FFFF / #E50914)
 *  - PC Browser     -> Cinema Widescreen PC Smart TV Mode
 * Includes First-Time Account Registration with Live IP Capture + Real-Time Watch Time Tracking.
 */
?><!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  <meta name="theme-color" content="#000000" />
  <title>MarkoKING Live Tv · Live Sports, News &amp; Entertainment</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;600;700&family=Outfit:wght@600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <script src="https://cdn.jsdelivr.net/npm/hls.js@1.5.15/dist/hls.min.js"></script>
  <style>
    /* =====================================================================
       EXACT MARKOKING ANDROID APP PALETTE (#000000 / #111318 / #00FFFF)
       ===================================================================== */
    :root {
      --bg: #000000;
      --surface: #111318;
      --surface-2: #1E232D;
      --border: #2E3545;
      --text: #FFFFFF;
      --muted: #94A3B8;
      --accent: #00FFFF;
      --accent-soft: rgba(0, 255, 255, 0.12);
      --accent-fg: #031518;
      --red: #E50914;
      --green: #22C55E;
      --amber: #F59E0B;
    }
    [data-theme="emerald"] {
      --bg: #030907;
      --surface: #0C1612;
      --surface-2: #14241E;
      --border: #203A31;
      --accent: #10B981;
      --accent-soft: rgba(16, 185, 129, 0.14);
      --accent-fg: #03140E;
    }
    [data-theme="crimson"] {
      --bg: #090305;
      --surface: #150B0E;
      --surface-2: #221217;
      --border: #3B1E28;
      --accent: #FB7185;
      --accent-soft: rgba(251, 113, 133, 0.15);
      --accent-fg: #1F050A;
    }
    [data-theme="light"] {
      --bg: #F1F5F9;
      --surface: #FFFFFF;
      --surface-2: #E2E8F0;
      --border: #CBD5E1;
      --text: #0F172A;
      --muted: #475569;
      --accent: #0284C7;
      --accent-soft: rgba(2, 132, 199, 0.12);
      --accent-fg: #FFFFFF;
    }

    * { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
    html, body { height: 100%; }
    body {
      background: var(--bg);
      color: var(--text);
      font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif;
      min-height: 100vh;
      min-height: 100dvh;
      overflow-x: hidden;
    }
    .font-display { font-family: "Outfit", "Plus Jakarta Sans", sans-serif; }
    .font-mono { font-family: "JetBrains Mono", ui-monospace, monospace; font-variant-numeric: tabular-nums; }

    /* =====================================================================
       NATIVE TOP APP BAR (56px Android Material / Clean PC Broadcast Bar)
       ===================================================================== */
    .topbar {
      position: sticky;
      top: 0;
      z-index: 45;
      height: 56px;
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 0 14px;
    }
    .brand { display: flex; align-items: center; gap: 10px; min-width: 0; }
    .brand-logo {
      width: 32px;
      height: 32px;
      border-radius: 9px;
      flex-shrink: 0;
      background: linear-gradient(135deg, #00FFFF 0%, #0EA5E9 55%, #6366F1 100%);
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: "Outfit", sans-serif;
      font-weight: 800;
      font-size: 13px;
      color: #021116;
      letter-spacing: -0.02em;
    }
    .brand-title {
      font-family: "Outfit", sans-serif;
      font-size: 17px;
      font-weight: 700;
      color: var(--text);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .brand-sub {
      font-size: 11px;
      color: var(--muted);
      white-space: nowrap;
    }

    .top-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 7px 12px;
      border-radius: 10px;
      border: 1px solid var(--border);
      background: var(--surface-2);
      color: var(--text);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      text-decoration: none;
      white-space: nowrap;
      transition: border-color .15s, background .15s, opacity .15s;
    }
    .btn:hover { border-color: var(--accent); }
    .btn-outline-cyan {
      background: transparent;
      border: 1px solid var(--accent);
      color: var(--accent);
      border-radius: 10px;
      height: 34px;
      padding: 0 12px;
      font-size: 12px;
      font-weight: 700;
    }
    .btn-accent {
      background: var(--accent);
      color: var(--accent-fg);
      border-color: transparent;
    }
    .btn-sm { padding: 5px 10px; font-size: 11px; border-radius: 8px; }
    .icon-btn {
      position: relative;
      width: 38px;
      height: 38px;
      border-radius: 10px;
      border: none;
      background: transparent;
      color: var(--text);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }
    .icon-btn:hover { background: var(--surface-2); }
    .notif-badge {
      position: absolute;
      top: 4px;
      right: 4px;
      min-width: 15px;
      height: 15px;
      padding: 0 4px;
      border-radius: 999px;
      background: var(--red);
      color: #FFFFFF;
      font-size: 9px;
      font-weight: 800;
      display: none;
      align-items: center;
      justify-content: center;
    }
    .notif-badge.show { display: flex; }

    /* Broadcast / Sponsor Ticker */
    .ticker-strip {
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      padding: 6px 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      font-size: 11.5px;
      color: var(--muted);
    }
    .ticker-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .sponsor-bar {
      display: none;
      margin: 10px 16px 0;
      padding: 9px 14px;
      border-radius: 12px;
      background: var(--accent-soft);
      border: 1px solid var(--accent);
      font-size: 12px;
      font-weight: 600;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .sponsor-bar.show { display: flex; }

    /* =====================================================================
       PC SMART TV MODE WORKSPACE (Default when opened on Desktop / PC)
       ===================================================================== */
    .workspace {
      max-width: 1520px;
      margin: 0 auto;
      padding: 16px 18px 26px;
      display: grid;
      grid-template-columns: minmax(0, 1.82fr) minmax(350px, 1fr);
      gap: 16px;
      align-items: start;
    }
    .workspace.theatre { grid-template-columns: 1fr; }
    .workspace.theatre .guide-panel { height: auto; max-height: 440px; }
    .workspace.theatre .grid { grid-template-columns: repeat(auto-fill, minmax(122px, 1fr)); }

    .player-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 16px;
      overflow: hidden;
    }
    .stage {
      position: relative;
      width: 100%;
      aspect-ratio: 16 / 9;
      background: #000000;
      overflow: hidden;
    }
    video {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: contain;
      background: transparent;
      transition: opacity .15s ease;
    }

    /* Animated Colorful Bubbles Backdrop (MarkoLiveBackdropView) */
    .bubbles {
      position: absolute;
      inset: 0;
      background: radial-gradient(circle at 25% 20%, #09172E 0%, #020408 60%, #100720 100%);
      overflow: hidden;
      pointer-events: none;
      z-index: 0;
    }
    .bubble {
      position: absolute;
      bottom: -36px;
      border-radius: 999px;
      opacity: 0;
      animation: floatUp var(--dur, 7s) linear infinite;
      animation-delay: var(--delay, 0s);
    }
    @keyframes floatUp {
      0%   { transform: translateY(0) scale(.6); opacity: 0; }
      18%  { opacity: .65; }
      82%  { opacity: .4; }
      100% { transform: translateY(-460px) scale(1.15); opacity: 0; }
    }

    /* MX Player Style Floating Overlay Inside Video Stage */
    .mx-hud {
      position: absolute;
      inset: 0;
      z-index: 25;
      background: linear-gradient(180deg, rgba(0,0,0,0.68) 0%, rgba(0,0,0,0.12) 45%, rgba(0,0,0,0.78) 100%);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 10px 12px;
      opacity: 0;
      transition: opacity .2s ease;
      pointer-events: none;
    }
    .stage:hover .mx-hud,
    .stage.hud-open .mx-hud {
      opacity: 1;
      pointer-events: auto;
    }
    .mx-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .mx-title { font-size: 13.5px; font-weight: 700; color: #FFFFFF; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .mx-center { display: flex; align-items: center; justify-content: center; gap: 18px; }
    .mx-circle {
      width: 44px; height: 44px; border-radius: 50%;
      background: rgba(0, 0, 0, 0.58); border: 1px solid rgba(255,255,255,0.22);
      color: #FFFFFF; font-size: 13px; font-weight: 700; cursor: pointer;
      display: inline-flex; align-items: center; justify-content: center;
    }
    .mx-circle.big { width: 56px; height: 56px; border-color: rgba(0,255,255,0.55); font-size: 15px; }
    .mx-bottom { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .live-pill { font-size: 11px; font-weight: 800; color: var(--red); letter-spacing: .04em; }
    .speed-chip {
      padding: 2px 8px; border-radius: 6px;
      background: rgba(0, 0, 0, 0.72); border: 1px solid rgba(0, 255, 255, 0.45);
      font-family: "JetBrains Mono", monospace; font-size: 10.5px; font-weight: 700; color: var(--accent);
    }

    /* Loader Overlay */
    .loader-overlay {
      position: absolute;
      inset: 0;
      z-index: 20;
      background: rgba(4, 7, 16, 0.42);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 16px;
    }
    .loader-overlay.hidden { display: none; }
    .ring {
      width: 60px; height: 60px; border-radius: 50%;
      border: 3px solid rgba(0, 255, 255, 0.2);
      border-top-color: #00FFFF;
      border-right-color: #22C55E;
      animation: spin .95s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .loader-brand {
      margin-top: 10px;
      padding: 3px 14px;
      border-radius: 999px;
      background: linear-gradient(90deg, #059669, #0891B2, #7C3AED);
      color: #FFFFFF;
      font-size: 11.5px;
      font-weight: 800;
      letter-spacing: .04em;
    }
    .loader-ch { margin-top: 6px; font-size: 13.5px; font-weight: 700; color: #FFFFFF; }
    .loader-pct {
      margin-top: 4px; padding: 3px 10px; border-radius: 8px;
      background: rgba(0,0,0,0.75); border: 1px solid rgba(0,255,255,0.3);
      font-size: 11px; font-family: "JetBrains Mono", monospace; color: var(--accent);
    }

    .switch-pill {
      position: absolute; top: 10px; left: 50%; transform: translateX(-50%); z-index: 30;
      padding: 5px 12px; border-radius: 999px; background: rgba(0,0,0,0.86);
      border: 1px solid var(--accent); font-size: 11px; font-weight: 700; color: var(--accent);
      white-space: nowrap; display: none;
    }
    .switch-pill.show { display: block; }

    .jump-osd {
      position: absolute; top: 14px; right: 14px; z-index: 35;
      padding: 6px 12px; border-radius: 8px; background: rgba(0,0,0,0.88);
      border: 1px solid var(--accent); font-family: "JetBrains Mono", monospace;
      font-size: 16px; font-weight: 800; color: var(--accent); display: none;
    }
    .jump-osd.show { display: block; }

    /* PC Controls Footer Below Stage */
    .controls {
      padding: 10px 14px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      border-top: 1px solid var(--border);
      background: var(--surface);
    }
    .now-info { min-width: 140px; flex: 1; }
    .now-title { font-size: 14px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .now-meta { font-size: 11px; font-family: "JetBrains Mono", monospace; color: var(--muted); }
    .ctrl-group { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
    .vol-range { width: 74px; accent-color: var(--accent); cursor: pointer; }
    .shortcuts {
      padding: 7px 14px;
      font-size: 11px;
      color: var(--muted);
      border-top: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      gap: 8px;
      font-family: "JetBrains Mono", monospace;
    }

    /* Channel Guide Panel */
    .guide-panel {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      height: 625px;
    }
    .now-search-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .guide-heading { font-size: 14.5px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .search-pill {
      display: flex;
      align-items: center;
      gap: 6px;
      background: var(--surface-2);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 0 10px;
      height: 36px;
      flex: 1;
      max-width: 240px;
    }
    .search-pill:focus-within { border-color: var(--accent); }
    .search-pill input {
      width: 100%;
      min-width: 0;
      background: transparent;
      border: none;
      color: var(--text);
      font-size: 12.5px;
      outline: none;
    }
    .pc-tools { display: flex; gap: 6px; align-items: center; }

    .cats {
      display: flex;
      gap: 6px;
      overflow-x: auto;
      padding-bottom: 2px;
      scrollbar-width: none;
    }
    .cats::-webkit-scrollbar { display: none; }
    .cat {
      padding: 6px 12px;
      border-radius: 999px;
      font-size: 11.5px;
      font-weight: 600;
      background: var(--surface-2);
      border: 1px solid var(--border);
      color: var(--muted);
      cursor: pointer;
      white-space: nowrap;
      text-transform: capitalize;
    }
    .cat.active { background: var(--accent); color: var(--accent-fg); border-color: transparent; font-weight: 700; }

    .grid-wrap { flex: 1; overflow-y: auto; padding-right: 2px; }
    .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
    .grid.list-mode { grid-template-columns: 1fr; }

    /* Exact Android item_channel_card.xml Card Design */
    .ch-card {
      position: relative;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 10px 7px 9px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      cursor: pointer;
      text-align: center;
      transition: border-color .15s, background .15s, transform .12s;
    }
    .ch-card:hover { border-color: var(--accent); }
    .ch-card:active { transform: scale(0.98); }
    .ch-card.active {
      border-color: var(--accent);
      background: var(--accent-soft);
    }

    .grid.list-mode .ch-card {
      flex-direction: row;
      text-align: left;
      padding: 8px 11px;
      gap: 10px;
    }
    .grid.list-mode .ch-logo { width: 54px; height: 38px; flex-shrink: 0; }
    .grid.list-mode .ch-text { flex: 1; min-width: 0; }
    .grid.list-mode .ch-name,
    .grid.list-mode .ch-cat { text-align: left; }
    .grid.list-mode .fav-btn { position: static; order: 4; }

    .ch-num {
      position: absolute;
      top: 5px;
      right: 7px;
      font-size: 9px;
      font-family: "JetBrains Mono", monospace;
      color: var(--muted);
    }
    .playing-badge {
      position: absolute;
      top: 5px;
      right: 5px;
      padding: 2px 6px;
      border-radius: 5px;
      background: var(--red);
      color: #FFFFFF;
      font-size: 8px;
      font-weight: 800;
      letter-spacing: .04em;
    }
    .fav-btn {
      position: absolute;
      top: 5px;
      left: 6px;
      background: none;
      border: none;
      color: var(--muted);
      font-size: 14px;
      cursor: pointer;
      line-height: 1;
      z-index: 2;
    }
    .fav-btn.on { color: var(--accent); }

    .ch-logo {
      position: relative;
      width: 100%;
      height: 54px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .ch-logo img { max-width: 100%; max-height: 44px; object-fit: contain; border-radius: 6px; }
    .status-pill {
      position: absolute;
      bottom: 0;
      right: 0;
      padding: 2px 5px;
      border-radius: 5px;
      background: rgba(0, 0, 0, 0.85);
      border: 1px solid rgba(255, 255, 255, 0.12);
      font-size: 8px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      gap: 3px;
    }
    .st-on { color: var(--green); }
    .st-off { color: var(--red); }
    .st-pk { color: var(--accent); }
    .st-chk { color: var(--amber); }

    .ch-text { width: 100%; }
    .ch-name {
      width: 100%;
      font-size: 11.5px;
      font-weight: 700;
      color: var(--text);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .ch-cat {
      width: 100%;
      font-size: 9.5px;
      color: var(--muted);
      text-transform: capitalize;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      margin-top: 1px;
    }

    .mobile-bottom-nav { display: none; }
    .pc-only { display: inline-flex; }
    .mobile-only { display: none; }

    /* Modals */
    .modal {
      position: fixed;
      inset: 0;
      z-index: 80;
      background: rgba(0, 0, 0, 0.82);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }
    .modal.open { display: flex; }
    .modal-box {
      width: 100%;
      max-width: 440px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 18px;
      padding: 20px;
    }
    .sheet-box {
      width: 100%;
      max-width: 460px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 20px 20px 0 0;
      padding: 20px;
      align-self: flex-end;
    }
    .field-input {
      width: 100%;
      padding: 10px 12px;
      border-radius: 10px;
      border: 1px solid var(--border);
      background: var(--surface-2);
      color: var(--text);
      font-size: 13px;
      outline: none;
    }
    .field-input:focus { border-color: var(--accent); }
    .ip-box {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      background: var(--surface-2);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 10px 12px;
      margin: 12px 0;
      font-size: 11.5px;
    }
    .chat-box {
      height: 230px;
      overflow-y: auto;
      background: var(--surface-2);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 10px;
      margin: 10px 0;
      font-size: 12px;
      display: flex;
      flex-direction: column;
      gap: 7px;
    }
    .maint {
      position: fixed; inset: 0; z-index: 90; background: rgba(0,0,0,0.96);
      display: none; flex-direction: column; align-items: center; justify-content: center;
      text-align: center; padding: 24px;
    }
    .maint.open { display: flex; }
    .toast {
      position: fixed; bottom: 72px; right: 16px; z-index: 95;
      background: var(--surface); border: 1px solid var(--accent); color: var(--text);
      padding: 9px 14px; border-radius: 10px; font-size: 12px; font-weight: 600; display: none;
    }
    .toast.show { display: block; }

    /* =====================================================================
       MOBILE APP MODE (Automatically Active on Mobile Phones < 768px)
       Matches Android activity_main.xml 1:1
       ===================================================================== */
    body[data-view="mobile"] .pc-only { display: none !important; }
    body[data-view="mobile"] .mobile-only { display: inline-flex; }
    body[data-view="mobile"] {
      height: 100dvh;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      background: var(--bg);
    }
    body[data-view="mobile"] .topbar {
      height: 54px;
      padding: 0 12px;
      flex-shrink: 0;
    }
    body[data-view="mobile"] .brand-title { font-size: 15.5px; }
    body[data-view="mobile"] .brand-sub { display: none; }
    body[data-view="mobile"] .ticker-strip { display: none; }
    body[data-view="mobile"] .sponsor-bar {
      margin: 6px 10px 0;
      padding: 6px 10px;
      font-size: 11px;
      flex-shrink: 0;
    }
    body[data-view="mobile"] .workspace {
      flex: 1;
      min-height: 0;
      width: 100%;
      padding: 0 0 56px 0;
      display: flex;
      flex-direction: column;
      gap: 0;
    }
    body[data-view="mobile"] .player-card {
      border-radius: 0;
      border-left: 0;
      border-right: 0;
      border-top: 0;
      flex-shrink: 0;
    }
    body[data-view="mobile"] .controls { display: none; }
    body[data-view="mobile"] .shortcuts { display: none; }
    body[data-view="mobile"] .guide-panel {
      flex: 1;
      min-height: 0;
      height: auto;
      background: var(--bg);
      border: 0;
      border-radius: 0;
      padding: 10px 10px 4px;
      gap: 8px;
    }
    body[data-view="mobile"] .search-pill { max-width: 168px; height: 34px; }
    body[data-view="mobile"] .grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; }
    body[data-view="mobile"] .ch-card { padding: 8px 5px 8px; }
    body[data-view="mobile"] .ch-logo { height: 46px; }
    body[data-view="mobile"] .ch-logo img { max-height: 38px; }
    body[data-view="mobile"] .mobile-bottom-nav {
      position: fixed;
      bottom: 0;
      left: 0;
      right: 0;
      height: 56px;
      background: var(--surface);
      border-top: 1px solid var(--border);
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      z-index: 60;
      padding-bottom: env(safe-area-inset-bottom);
    }
    .mnav-btn {
      background: none;
      border: none;
      color: var(--muted);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 3px;
      font-size: 10px;
      font-weight: 600;
      cursor: pointer;
    }
    .mnav-btn.active { color: var(--accent); }
    .mnav-ico { font-size: 14px; line-height: 1; }
  </style>
</head>
<body data-theme="midnight" data-view="pc">
  <!-- Top App Bar (Matches Android activity_main.xml) -->
  <header class="topbar">
    <div class="brand">
      <div class="brand-logo">MK</div>
      <div style="min-width:0;">
        <div class="brand-title" id="appNameTitle">MarkoKING Live Tv</div>
        <div class="brand-sub" id="statsLine">Syncing channels…</div>
      </div>
    </div>

    <div class="top-actions">
      <button class="btn-outline-cyan" id="netBtn" type="button">Jazz TV</button>

      <button class="btn btn-sm pc-only" id="accountChipBtn" type="button" title="Your Account, IP & Watch Time">
        <span id="userChipLabel">Account</span>
      </button>

      <select class="btn btn-sm pc-only" id="themeSelect" aria-label="Theme">
        <option value="midnight">Theme: Mobile Black</option>
        <option value="emerald">Theme: Emerald</option>
        <option value="crimson">Theme: Crimson</option>
        <option value="light">Theme: Light</option>
      </select>

      <button class="btn btn-sm pc-only" id="theatreBtn" type="button" title="Theatre Mode (L)">Theatre</button>

      <button class="icon-btn" id="notifBellBtn" type="button" title="Notifications">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
        <span class="notif-badge" id="notifBadge">0</span>
      </button>

      <button class="btn btn-sm pc-only" id="chatBtn" type="button">Chat</button>
      <a class="btn btn-sm btn-accent pc-only" id="apkBtn" href="#" target="_blank" rel="noopener">APK</a>
      <a class="btn btn-sm pc-only" href="admin.php">Admin</a>

      <button class="icon-btn mobile-only" id="mMoreBtn" type="button" title="Menu">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>
      </button>
    </div>
  </header>

  <div class="ticker-strip">
    <div class="ticker-text" id="tickerText">Welcome to MarkoKING Live Tv · Watch Live Sports, News &amp; Entertainment</div>
    <span class="font-mono" id="pcWatchPill" style="color:var(--accent);font-weight:700;white-space:nowrap;">Watch: 0m 00s</span>
  </div>

  <div class="sponsor-bar" id="sponsorBar">
    <span id="sponsorText"></span>
    <a id="sponsorLink" href="#" target="_blank" rel="noopener" class="btn btn-sm btn-accent">Open</a>
  </div>

  <main class="workspace" id="workspace">
    <!-- MX-Style Video Player Stage -->
    <section class="player-card">
      <div class="stage" id="stage">
        <div class="bubbles" aria-hidden="true">
          <div class="bubble" style="left:8%;width:26px;height:26px;background:rgba(0,255,255,0.45);border:1px solid #00FFFF;--dur:7s;--delay:0s;"></div>
          <div class="bubble" style="left:22%;width:20px;height:20px;background:rgba(34,197,94,0.45);border:1px solid #22C55E;--dur:6s;--delay:-1.7s;"></div>
          <div class="bubble" style="left:38%;width:34px;height:34px;background:rgba(168,85,247,0.45);border:1px solid #C084FC;--dur:8.5s;--delay:-3.1s;"></div>
          <div class="bubble" style="left:55%;width:24px;height:24px;background:rgba(56,189,248,0.45);border:1px solid #38BDF8;--dur:6.8s;--delay:-0.9s;"></div>
          <div class="bubble" style="left:72%;width:30px;height:30px;background:rgba(245,158,11,0.42);border:1px solid #F59E0B;--dur:8s;--delay:-4.2s;"></div>
          <div class="bubble" style="left:88%;width:22px;height:22px;background:rgba(244,114,182,0.45);border:1px solid #F472B6;--dur:7.2s;--delay:-2.5s;"></div>
        </div>

        <video id="videoA" playsinline webkit-playsinline style="z-index:2;opacity:1;"></video>
        <video id="videoB" playsinline webkit-playsinline style="z-index:1;opacity:0;pointer-events:none;"></video>

        <div class="switch-pill" id="switchPill">Preparing stream…</div>
        <div class="jump-osd" id="jumpOsd">CH 01</div>

        <!-- MX-Player Overlay HUD (Works inside stage on both Mobile tap & PC hover) -->
        <div class="mx-hud" id="mxHud">
          <div class="mx-top">
            <div class="mx-title" id="mxTitle">Select a Live Channel</div>
            <div style="display:flex;gap:6px;align-items:center;">
              <select class="btn btn-sm" id="mQualitySelect" aria-label="Stream Quality" style="padding:3px 7px;font-size:10.5px;">
                <option value="-1">Auto</option>
              </select>
              <button class="btn btn-sm" id="mAspectBtn" type="button" style="padding:3px 8px;font-size:10.5px;">Fit</button>
            </div>
          </div>
          <div class="mx-center">
            <button class="mx-circle" id="mxPrevBtn" type="button" title="Previous">◀◀</button>
            <button class="mx-circle big" id="mxPlayBtn" type="button" title="Play / Pause">❚❚</button>
            <button class="mx-circle" id="mxNextBtn" type="button" title="Next">▶▶</button>
          </div>
          <div class="mx-bottom">
            <div style="display:flex;align-items:center;gap:8px;">
              <button class="btn btn-sm" id="mxMuteBtn" type="button" style="padding:3px 8px;font-size:10.5px;">Audio</button>
              <span class="live-pill">● LIVE</span>
              <span class="speed-chip" id="mxSpeedChip">↓ 0 KB/s</span>
            </div>
            <button class="btn btn-sm" id="mxFsBtn" type="button" style="padding:3px 8px;font-size:10.5px;">Full</button>
          </div>
        </div>

        <div class="loader-overlay" id="loader">
          <div class="ring"></div>
          <div class="loader-brand" id="loaderBrand">MarkoKING Live TV</div>
          <div class="loader-ch" id="loaderCh">Tap a channel to watch live</div>
          <div class="loader-pct" id="loaderPct">Fast-Play Engine Ready</div>
          <button class="btn btn-sm btn-accent" id="loaderTapPlayBtn" type="button" style="margin-top:10px;display:none;">▶ Tap to Play Live</button>
        </div>
        <button class="btn btn-sm btn-accent" id="unmuteBannerBtn" type="button" style="position:absolute;bottom:12px;left:50%;transform:translateX(-50%);z-index:28;display:none;box-shadow:0 4px 16px rgba(0,0,0,0.6);">🔇 Tap to Unmute Sound</button>
      </div>

      <!-- PC Smart TV Controls Strip (Hidden on Mobile App View) -->
      <div class="controls">
        <div class="now-info">
          <div class="now-title" id="nowTitle">No Channel Selected</div>
          <div class="now-meta" id="nowMeta">Auto (Full HD) · ↓ 0 KB/s</div>
        </div>

        <div class="ctrl-group">
          <button class="btn btn-sm" id="prevBtn" type="button">Prev</button>
          <button class="btn btn-sm btn-accent" id="playBtn" type="button">Play</button>
          <button class="btn btn-sm" id="nextBtn" type="button">Next</button>

          <button class="btn btn-sm" id="muteBtn" type="button">Vol</button>
          <input class="vol-range" id="volRange" type="range" min="0" max="100" value="85" aria-label="Volume" />

          <select class="btn btn-sm" id="qualitySelect" aria-label="Quality">
            <option value="-1">Auto</option>
          </select>

          <select class="btn btn-sm" id="speedSelect" aria-label="Speed">
            <option value="1">1.0x</option>
            <option value="0.75">0.75x</option>
            <option value="1.25">1.25x</option>
            <option value="1.5">1.5x</option>
            <option value="2">2.0x</option>
          </select>

          <button class="btn btn-sm" id="aspectBtn" type="button">Fit</button>
          <button class="btn btn-sm" id="sleepBtn" type="button">Timer</button>
          <button class="btn btn-sm" id="pipBtn" type="button">PiP</button>
          <button class="btn btn-sm" id="fsBtn" type="button">Full</button>
        </div>
      </div>

      <div class="shortcuts">
        <span>PC Smart Keys: ↑/↓ Zap · 0-9 Jump · Space Play · M Mute · F Full · L Theatre · / Search</span>
        <span id="viewModeLabel">PC Smart TV Mode</span>
      </div>
    </section>

    <!-- Scrollable Channel Guide -->
    <aside class="guide-panel">
      <div class="now-search-row">
        <div class="guide-heading" id="guideHeading">Channels</div>
        <div class="search-pill">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          <input id="searchInput" type="search" placeholder="Search channel…" />
        </div>
        <div class="pc-tools pc-only">
          <button class="btn btn-sm" id="onlineOnlyBtn" type="button">Online</button>
          <button class="btn btn-sm" id="layoutBtn" type="button">List</button>
          <button class="btn btn-sm" id="syncBtn" type="button">Sync</button>
        </div>
      </div>

      <div class="cats" id="catsBar"></div>

      <div class="grid-wrap">
        <div class="grid" id="channelGrid"></div>
      </div>
    </aside>
  </main>

  <!-- Native Bottom Navigation Bar (Mobile App Only) -->
  <nav class="mobile-bottom-nav" aria-label="Mobile Navigation">
    <button class="mnav-btn active" data-mtab="live" type="button">
      <span class="mnav-ico">TV</span>
      <span>Live TV</span>
    </button>
    <button class="mnav-btn" data-mtab="fav" type="button">
      <span class="mnav-ico">★</span>
      <span>Favorites</span>
    </button>
    <button class="mnav-btn" data-mtab="search" type="button">
      <span class="mnav-ico">⌕</span>
      <span>Search</span>
    </button>
    <button class="mnav-btn" data-mtab="account" type="button">
      <span class="mnav-ico">👤</span>
      <span>Account</span>
    </button>
    <button class="mnav-btn" data-mtab="menu" type="button">
      <span class="mnav-ico">☰</span>
      <span>Menu</span>
    </button>
  </nav>

  <!-- First-Time Account Registration Modal (Captures IP Address & Device) -->
  <div class="modal" id="registerModal">
    <form class="modal-box" id="registerForm">
      <div style="font-size:18px;font-weight:800;color:var(--accent);" class="font-display" id="regWelcomeTitle">Welcome to MarkoKING Live Tv</div>
      <p style="font-size:12.5px;color:var(--muted);margin-top:6px;line-height:1.45;">
        Create your free viewer profile to unlock channels, track your live watch time, and sync with the Admin Panel.
      </p>

      <div class="ip-box">
        <div>
          <div style="color:var(--muted);font-size:10px;">DETECTED IP ADDRESS</div>
          <div class="font-mono" id="regIpVal" style="color:var(--accent);font-weight:700;margin-top:2px;">Detecting…</div>
        </div>
        <div>
          <div style="color:var(--muted);font-size:10px;">DEVICE MODE</div>
          <div class="font-mono" id="regDeviceVal" style="color:var(--text);font-weight:700;margin-top:2px;">Detecting…</div>
        </div>
      </div>

      <label style="display:block;font-size:11px;color:var(--muted);margin-bottom:4px;">Your Name (min 3 letters)</label>
      <input class="field-input" id="regName" type="text" minlength="3" required placeholder="e.g. Asghar Mengal" style="margin-bottom:10px;" />

      <label style="display:block;font-size:11px;color:var(--muted);margin-bottom:4px;">WhatsApp / Phone (Optional)</label>
      <input class="field-input" id="regWa" type="text" placeholder="e.g. 03001234567" style="margin-bottom:14px;" />

      <div style="display:grid;gap:8px;">
        <button class="btn btn-accent" type="submit" style="width:100%;height:42px;font-size:13px;">Create Account &amp; Watch Live</button>
        <button class="btn" id="regSkipBtn" type="button" style="width:100%;height:36px;font-size:12px;">Continue as Guest</button>
      </div>
    </form>
  </div>

  <!-- User Profile & Watch Time Sheet/Modal -->
  <div class="modal" id="accountModal">
    <div class="modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong style="font-size:16px;" class="font-display">Your Viewer Profile</strong>
        <button class="btn btn-sm" id="closeAccountBtn" type="button">Close</button>
      </div>
      <div class="ip-box">
        <div>
          <div style="color:var(--muted);font-size:10px;">NAME &amp; ID</div>
          <div id="profName" style="font-weight:700;margin-top:2px;">—</div>
        </div>
        <div>
          <div style="color:var(--muted);font-size:10px;">DEVICE</div>
          <div id="profDev" style="font-weight:700;margin-top:2px;">—</div>
        </div>
        <div>
          <div style="color:var(--muted);font-size:10px;">SAVED IP ADDRESS</div>
          <div class="font-mono" id="profIp" style="color:var(--accent);font-weight:700;margin-top:2px;">—</div>
        </div>
        <div>
          <div style="color:var(--muted);font-size:10px;">TOTAL WATCH TIME</div>
          <div class="font-mono" id="profWatch" style="color:var(--green);font-weight:700;margin-top:2px;">0m 00s</div>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px;">
        <button class="btn" id="openChatFromProf" type="button">Support Chat</button>
        <button class="btn" id="editAccountBtn" type="button">Edit Profile</button>
      </div>
    </div>
  </div>

  <!-- Mobile Slide-Up App Menu Sheet -->
  <div class="modal" id="menuModal">
    <div class="sheet-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong style="font-size:15.5px;" class="font-display" id="welcomeTitleEl">MarkoKING Live Tv</strong>
        <button class="btn btn-sm" id="closeMenuBtn" type="button">Close</button>
      </div>
      <p style="font-size:12px;color:var(--muted);margin-bottom:12px;" id="welcomeMsgEl">
        Mobile App Experience · Fast-Play HLS Player
      </p>
      <div style="display:grid;gap:8px;">
        <label style="font-size:12px;color:var(--muted);">App Theme
          <select class="btn" id="mThemeSelect" style="width:100%;margin-top:4px;justify-content:flex-start;">
            <option value="midnight">Mobile Black &amp; Cyan (Default)</option>
            <option value="emerald">Emerald Broadcast</option>
            <option value="crimson">Crimson Cinema</option>
            <option value="light">Clean Light</option>
          </select>
        </label>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:4px;">
          <a class="btn btn-accent" id="mApkLink" href="#" target="_blank" rel="noopener">Download APK</a>
          <a class="btn" id="mWaLink" href="#" target="_blank" rel="noopener">WhatsApp Channel</a>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button class="btn" id="mChatBtn" type="button">Admin Chat</button>
          <a class="btn" href="admin.php">Admin Panel</a>
        </div>
      </div>
    </div>
  </div>

  <!-- Admin Broadcast Popup Modal -->
  <div class="modal" id="popupModal">
    <div class="modal-box">
      <div style="font-size:11px;font-weight:700;color:var(--accent);margin-bottom:6px;">ADMIN ANNOUNCEMENT</div>
      <img id="popupImg" src="" alt="" style="width:100%;max-height:170px;object-fit:cover;border-radius:10px;margin-bottom:10px;display:none;" />
      <p id="popupMsg" style="font-size:13px;line-height:1.5;margin-bottom:14px;"></p>
      <div style="display:flex;justify-content:flex-end;gap:8px;">
        <a id="popupLink" class="btn btn-accent" href="#" target="_blank" rel="noopener" style="display:none;">Open Link</a>
        <button id="popupClose" class="btn" type="button">Got It</button>
      </div>
    </div>
  </div>

  <!-- Support Chat Modal -->
  <div class="modal" id="chatModal">
    <div class="modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <strong style="font-size:14px;">Support Chat <span id="chatUidLabel" style="font-size:11px;color:var(--muted);"></span></strong>
        <button class="btn btn-sm" id="closeChatBtn" type="button">Close</button>
      </div>
      <div class="chat-box" id="chatBox"></div>
      <div style="display:flex;gap:8px;">
        <input id="chatInput" type="text" placeholder="Message Admin…" class="field-input" />
        <button class="btn btn-accent" id="sendChatBtn" type="button">Send</button>
      </div>
    </div>
  </div>

  <div class="maint" id="maintOverlay">
    <h2 style="font-size:22px;margin-bottom:8px;">Server Maintenance</h2>
    <p id="maintMsg" style="max-width:420px;color:#94A3B8;font-size:14px;"></p>
  </div>

  <div class="toast" id="toast"></div>

  <script>
    (function () {
      const CATS = ['all', 'favorites', 'sports', 'news', 'drama', 'entertainment', 'islamic', 'movies', 'music', 'others'];
      const uid = localStorage.getItem('mk_uid') || (() => {
        const v = String(Math.floor(100000 + Math.random() * 899999));
        localStorage.setItem('mk_uid', v);
        return v;
      })();

      const isMobileDevice = () => {
        return window.innerWidth < 768 || /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent);
      };

      function applyAutoViewportMode() {
        const mobile = isMobileDevice();
        document.body.setAttribute('data-view', mobile ? 'mobile' : 'pc');
        const lbl = document.getElementById('viewModeLabel');
        if (lbl) lbl.textContent = mobile ? 'Mobile App Mode' : 'PC Smart TV Mode';
      }
      applyAutoViewportMode();
      window.addEventListener('resize', applyAutoViewportMode);

      const state = {
        channels: [],
        settings: {},
        network: 'jazz_tv',
        category: 'all',
        search: '',
        onlineOnly: false,
        listLayout: false,
        theatre: false,
        favorites: (() => { try { return JSON.parse(localStorage.getItem('mk_favs') || '[]'); } catch (e) { return []; } })(),
        statuses: {},
        verifiedAt: {},
        active: null,
        slot: 0,
        hls: [null, null],
        aspectIdx: 0,
        bytesThisSec: 0,
        lastBps: 0,
        kbPerSec: 0,
        sleepTimer: null,
        sleepMins: 0,
        jumpDigits: '',
        jumpTimer: null,
        userName: localStorage.getItem('mk_uname') || '',
        userWa: localStorage.getItem('mk_uwa') || '',
        userIp: localStorage.getItem('mk_uip') || 'Detecting…',
        watchSeconds: parseInt(localStorage.getItem('mk_watch_sec') || '0', 10) || 0,
        pendingWatchSec: 0,
        popups: []
      };

      const el = (id) => document.getElementById(id);
      const vid = (s) => el(s === 0 ? 'videoA' : 'videoB');

      function fmtWatch(totalSec) {
        const s = Math.max(0, Math.floor(totalSec));
        const h = Math.floor(s / 3600);
        const m = Math.floor((s % 3600) / 60);
        const rem = s % 60;
        if (h > 0) return h + 'h ' + String(m).padStart(2, '0') + 'm ' + String(rem).padStart(2, '0') + 's';
        return m + 'm ' + String(rem).padStart(2, '0') + 's';
      }

      function updateWatchDisplays() {
        const str = fmtWatch(state.watchSeconds);
        el('pcWatchPill').textContent = 'Watch: ' + str;
        el('profWatch').textContent = str;
        el('userChipLabel').textContent = state.userName ? state.userName + ' · ' + str : 'Create Account';
      }

      function toast(msg) {
        const t = el('toast');
        t.textContent = msg;
        t.classList.add('show');
        clearTimeout(t._tm);
        t._tm = setTimeout(() => t.classList.remove('show'), 2500);
      }

      function applyTheme(t) {
        const valid = ['midnight', 'emerald', 'crimson', 'light'].includes(t) ? t : 'midnight';
        document.body.setAttribute('data-theme', valid);
        el('themeSelect').value = valid;
        el('mThemeSelect').value = valid;
        localStorage.setItem('mk_theme', valid);
      }

      function escHtml(s) {
        return String(s || '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
      }

      function orderedUrls(ch) {
        const b = (ch.base_link || '').trim();
        const m = (ch.main_link || '').trim();
        const f = (ch.fast_link || '').trim();
        const hUrl = b && !b.endsWith('.m3u8') ? b + 'H/chunks.m3u8' : (m || b);
        const mUrl = b && !b.endsWith('.m3u8') ? b + 'M/chunks.m3u8' : (m || b);
        const lUrl = b && !b.endsWith('.m3u8') ? b + 'L/chunks.m3u8' : (m || b);
        const list = [];
        const seen = new Set();
        const push = (u, tier) => {
          const c = (u || '').trim();
          if (c && !seen.has(c)) { seen.add(c); list.push({ url: c, tier: tier }); }
        };
        if (state.kbPerSec <= 0 || state.kbPerSec >= 220) push(hUrl, 'Full HD');
        else if (state.kbPerSec >= 90) push(mUrl, 'Normal');
        else push(lUrl, 'Low');
        push(f, 'Fast');
        push(mUrl, 'Normal');
        push(hUrl, 'Full HD');
        push(lUrl, 'Low');
        return list;
      }

      function destroySlot(s) {
        if (state.hls[s]) {
          state.hls[s].destroy();
          state.hls[s] = null;
        }
        const v = vid(s);
        v.pause();
        v.removeAttribute('src');
        v.load();
      }

      function filteredList() {
        return state.channels
          .filter((c) => c.network === state.network)
          .filter((c) => {
            if (state.category === 'all') return true;
            if (state.category === 'favorites') return state.favorites.includes(c.id);
            return (c.main_category || '').toLowerCase() === state.category;
          })
          .filter((c) => {
            if (!state.onlineOnly) return true;
            const st = state.statuses[c.network + '_' + c.id];
            return st === 'online' || st === 'geo_blocked';
          })
          .filter((c) => !state.search.trim() || c.name.toLowerCase().includes(state.search.trim().toLowerCase()))
          .sort((a, b) => (state.favorites.includes(a.id) ? 0 : 1) - (state.favorites.includes(b.id) ? 0 : 1));
      }

      function renderCats() {
        el('catsBar').innerHTML = CATS.map((c) =>
          '<button class="cat ' + (state.category === c ? 'active' : '') + '" data-cat="' + c + '" type="button">' +
          (c === 'favorites' ? '★ Favorites' : c) + '</button>'
        ).join('');
      }

      function renderGrid() {
        const list = filteredList();
        const grid = el('channelGrid');
        grid.className = 'grid' + (state.listLayout && !isMobileDevice() ? ' list-mode' : '');
        if (!list.length) {
          grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:36px 12px;color:var(--muted);font-size:12px;">No channels found matching your filter.</div>';
          return;
        }
        grid.innerHTML = list.map((ch, idx) => {
          const k = ch.network + '_' + ch.id;
          const st = state.statuses[k] || 'checking';
          const badgeTxt = st === 'online' ? 'Online' : st === 'geo_blocked' ? 'PK' : st === 'offline' ? 'Offline' : 'Check';
          const badgeCls = st === 'online' ? 'st-on' : st === 'geo_blocked' ? 'st-pk' : st === 'offline' ? 'st-off' : 'st-chk';
          const isAct = state.active && state.active.id === ch.id && state.active.network === ch.network;
          const isFav = state.favorites.includes(ch.id);
          return (
            '<div class="ch-card ' + (isAct ? 'active' : '') + '" data-id="' + escHtml(ch.id) + '" data-net="' + escHtml(ch.network) + '">' +
              (isAct ? '<span class="playing-badge">PLAYING</span>' : '<span class="ch-num">' + String(idx + 1).padStart(2, '0') + '</span>') +
              '<button class="fav-btn ' + (isFav ? 'on' : '') + '" data-fav="' + escHtml(ch.id) + '" type="button">★</button>' +
              '<div class="ch-logo">' +
                '<img src="' + escHtml(ch.logo) + '" alt="' + escHtml(ch.name) + '" loading="lazy" referrerpolicy="no-referrer" style="' + (st === 'offline' ? 'opacity:.42' : '') + '" />' +
                '<span class="status-pill ' + badgeCls + '">● ' + badgeTxt + '</span>' +
              '</div>' +
              '<div class="ch-text">' +
                '<div class="ch-name">' + escHtml(ch.name) + '</div>' +
                '<div class="ch-cat">' + escHtml(ch.main_category || 'Live') + '</div>' +
              '</div>' +
            '</div>'
          );
        }).join('');
      }

      function updateMeta(tier) {
        const kb = state.kbPerSec;
        const sp = kb >= 1024 ? (kb / 1024).toFixed(2) + ' MB/s' : Math.round(kb) + ' KB/s';
        el('nowMeta').textContent = (tier || 'Auto') + ' · ↓ ' + sp;
        el('mxSpeedChip').textContent = '↓ ' + sp;
      }

      function syncQualityOptions(levels, tier) {
        const opts = ['<option value="-1">Auto (' + tier + ')</option>'];
        (levels || []).forEach((l, li) => {
          if (l.height) opts.push('<option value="' + li + '">' + l.height + 'p</option>');
        });
        const html = opts.join('');
        el('qualitySelect').innerHTML = html;
        el('mQualitySelect').innerHTML = html;
      }

      function loadDirect(ch) {
        const slot = state.slot;
        const v = vid(slot);
        destroySlot(1 - slot);
        const queue = orderedUrls(ch);
        if (!queue.length) return;

        let idx = 0;
        const key = ch.network + '_' + ch.id;
        state.active = ch;
        renderGrid();
        el('nowTitle').textContent = ch.name;
        el('mxTitle').textContent = ch.name;
        el('guideHeading').textContent = ch.name;
        el('loader').classList.remove('hidden');
        el('loaderCh').textContent = ch.name;
        el('loaderPct').textContent = 'Connecting… 20%';

        function startVideoPlayback(videoEl) {
          el('loaderTapPlayBtn').style.display = 'none';
          el('unmuteBannerBtn').style.display = 'none';
          videoEl.play().then(function () {
            el('loader').classList.add('hidden');
            el('playBtn').textContent = 'Pause';
            el('mxPlayBtn').textContent = '❚❚';
            if (videoEl.muted) {
              el('unmuteBannerBtn').style.display = 'inline-flex';
              el('muteBtn').textContent = 'Muted';
              el('mxMuteBtn').textContent = 'Muted';
            }
          }).catch(function () {
            videoEl.muted = true;
            videoEl.play().then(function () {
              el('loader').classList.add('hidden');
              el('playBtn').textContent = 'Pause';
              el('mxPlayBtn').textContent = '❚❚';
              el('muteBtn').textContent = 'Muted';
              el('mxMuteBtn').textContent = 'Muted';
              el('unmuteBannerBtn').style.display = 'inline-flex';
            }).catch(function () {
              el('loaderPct').textContent = 'Tap Play to start stream';
              el('loaderTapPlayBtn').style.display = 'inline-flex';
              el('playBtn').textContent = 'Play';
              el('mxPlayBtn').textContent = '▶';
            });
          });
        }

        function tryAt(i) {
          destroySlot(slot);
          const item = queue[i];
          updateMeta(item.tier);
          if (window.Hls && Hls.isSupported() && item.url.indexOf('.m3u8') !== -1) {
            const h = new Hls({ enableWorker: true, startLevel: -1, liveSyncDurationCount: 2 });
            state.hls[slot] = h;
            h.loadSource(item.url);
            h.attachMedia(v);
            h.on(Hls.Events.MANIFEST_PARSED, function (_e, data) {
              syncQualityOptions(data.levels, item.tier);
              state.verifiedAt[key] = Date.now();
              state.statuses[key] = 'online';
              renderGrid();
              v.playbackRate = Number(el('speedSelect').value || 1);
              startVideoPlayback(v);
            });
            h.on(Hls.Events.FRAG_LOADED, function (_e, d) {
              const tot = d && d.frag && d.frag.stats ? d.frag.stats.total : 0;
              if (tot > 0) state.bytesThisSec += tot;
            });
            h.on(Hls.Events.ERROR, function (_e, d) {
              if (d.fatal) {
                if (idx + 1 < queue.length) { idx += 1; tryAt(idx); }
                else el('loaderPct').textContent = 'Stream unavailable — tap another channel';
              }
            });
          } else {
            v.src = item.url;
            v.playbackRate = Number(el('speedSelect').value || 1);
            startVideoPlayback(v);
          }
        }
        tryAt(0);
      }

      function switchChannel(ch) {
        const curV = vid(state.slot);
        if (!state.active || curV.paused) { loadDirect(ch); return; }
        if (state.active.id === ch.id && state.active.network === ch.network) return;

        const queue = orderedUrls(ch);
        if (!queue.length) return;
        const oldSlot = state.slot;
        const nextSlot = 1 - oldSlot;
        const nv = vid(nextSlot);
        const key = ch.network + '_' + ch.id;
        let idx = 0;

        el('switchPill').textContent = 'Preparing ' + ch.name + '…';
        el('switchPill').classList.add('show');

        function promote(tier, levels) {
          nv.muted = vid(oldSlot).muted;
          nv.volume = vid(oldSlot).volume;
          nv.playbackRate = Number(el('speedSelect').value || 1);
          nv.style.zIndex = '2'; nv.style.opacity = '1'; nv.style.pointerEvents = 'auto';
          vid(oldSlot).style.zIndex = '1'; vid(oldSlot).style.opacity = '0'; vid(oldSlot).style.pointerEvents = 'none';
          state.slot = nextSlot;
          state.active = ch;
          state.verifiedAt[key] = Date.now();
          state.statuses[key] = 'online';
          el('nowTitle').textContent = ch.name;
          el('mxTitle').textContent = ch.name;
          el('guideHeading').textContent = ch.name;
          updateMeta(tier);
          el('switchPill').classList.remove('show');
          el('loader').classList.add('hidden');
          el('playBtn').textContent = 'Pause';
          el('mxPlayBtn').textContent = '❚❚';
          syncQualityOptions(levels, tier);
          renderGrid();
          destroySlot(oldSlot);
        }

        function tryNext(i) {
          destroySlot(nextSlot);
          const item = queue[i];
          if (window.Hls && Hls.isSupported() && item.url.indexOf('.m3u8') !== -1) {
            const h = new Hls({ enableWorker: true, startLevel: -1, liveSyncDurationCount: 2 });
            state.hls[nextSlot] = h;
            nv.muted = true;
            h.loadSource(item.url);
            h.attachMedia(nv);
            h.on(Hls.Events.MANIFEST_PARSED, function (_e, data) {
              nv.play().then(function () { promote(item.tier, data.levels); }).catch(function () { promote(item.tier, data.levels); });
            });
            h.on(Hls.Events.FRAG_LOADED, function (_e, d) {
              const tot = d && d.frag && d.frag.stats ? d.frag.stats.total : 0;
              if (tot > 0) state.bytesThisSec += tot;
            });
            h.on(Hls.Events.ERROR, function (_e, d) {
              if (d.fatal) {
                if (idx + 1 < queue.length) { idx += 1; tryNext(idx); }
                else { destroySlot(nextSlot); el('switchPill').classList.remove('show'); toast(ch.name + ' unavailable'); }
              }
            });
          } else {
            nv.muted = true;
            nv.src = item.url;
            nv.play().then(function () { promote(item.tier, []); }).catch(function () {
              if (idx + 1 < queue.length) { idx += 1; tryNext(idx); }
              else { destroySlot(nextSlot); el('switchPill').classList.remove('show'); toast(ch.name + ' unavailable'); }
            });
          }
        }
        tryNext(0);
      }

      async function clientCorsProbe(url) {
        try {
          const ctrl = new AbortController();
          setTimeout(() => ctrl.abort(), 2800);
          const res = await fetch(url, { mode: 'cors', signal: ctrl.signal });
          if (res.status >= 200 && res.status < 300) return 'online';
          if (res.status === 403) return 'geo_blocked';
        } catch (e) {}
        return 'unknown';
      }

      async function probeVisible() {
        const list = state.channels.filter((c) => c.network === state.network).slice(0, 28);
        for (const ch of list) {
          const k = ch.network + '_' + ch.id;
          if (Date.now() - (state.verifiedAt[k] || 0) < 300000) continue;
          const u = ch.main_link || ch.fast_link || (ch.base_link ? ch.base_link + 'H/chunks.m3u8' : '');
          if (!u) continue;
          try {
            const r = await fetch('api.php?action=probe_channel&url=' + encodeURIComponent(u));
            const d = await r.json();
            let status = d.status || 'unknown';
            if (status === 'unknown' || status === 'offline') {
              const br = await clientCorsProbe(u);
              if (br === 'online' || br === 'geo_blocked') status = br;
            }
            if (status === 'online') state.verifiedAt[k] = Date.now();
            if (status !== 'unknown') state.statuses[k] = status;
          } catch (e) {}
        }
        renderGrid();
      }

      async function initWhoAmI() {
        const plat = isMobileDevice() ? 'mobile_web' : 'pc_web';
        el('regDeviceVal').textContent = isMobileDevice() ? 'Mobile Browser' : 'PC / Desktop';
        try {
          const r = await fetch('api.php?action=whoami&userid=' + encodeURIComponent(uid) + '&platform=' + plat + '&t=' + Date.now());
          const d = await r.json();
          if (d.ip) {
            state.userIp = d.ip;
            localStorage.setItem('mk_uip', d.ip);
            el('regIpVal').textContent = d.ip;
            el('profIp').textContent = d.ip;
          }
          if (d.user) {
            if (d.user.username && !state.userName) {
              state.userName = d.user.username;
              localStorage.setItem('mk_uname', state.userName);
            }
            if (typeof d.user.watch_seconds === 'number' && d.user.watch_seconds > state.watchSeconds) {
              state.watchSeconds = d.user.watch_seconds;
              localStorage.setItem('mk_watch_sec', String(state.watchSeconds));
            }
          }
          updateWatchDisplays();
        } catch (e) {}

        if (!localStorage.getItem('mk_account_saved')) {
          el('registerModal').classList.add('open');
        }
      }

      async function flushWatchSeconds(useBeacon) {
        if (state.pendingWatchSec <= 0) return;
        const sec = state.pendingWatchSec;
        state.pendingWatchSec = 0;
        const params = new URLSearchParams({
          action: 'track_watch',
          userid: uid,
          username: state.userName || 'Guest',
          platform: isMobileDevice() ? 'mobile_web' : 'pc_web',
          channel_name: state.active ? state.active.name : '',
          seconds: String(sec)
        });
        if (useBeacon && navigator.sendBeacon) {
          navigator.sendBeacon('api.php', params);
          return;
        }
        try {
          const r = await fetch('api.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: params.toString()
          });
          const d = await r.json();
          if (d && typeof d.watch_seconds === 'number') {
            state.watchSeconds = Math.max(state.watchSeconds, d.watch_seconds);
            localStorage.setItem('mk_watch_sec', String(state.watchSeconds));
            updateWatchDisplays();
          }
          if (d && d.ip) {
            state.userIp = d.ip;
            localStorage.setItem('mk_uip', d.ip);
          }
        } catch (e) {}
      }

      async function safeJsonFetch(url, fallback) {
        try {
          const r = await fetch(url, { credentials: 'same-origin' });
          const txt = await r.text();
          return JSON.parse(txt);
        } catch (e) {
          return fallback;
        }
      }

      async function syncAll(notice) {
        try {
          const [chsRaw, ver, usr, pop] = await Promise.all([
            safeJsonFetch('api.php?action=get_channels&t=' + Date.now(), []),
            safeJsonFetch('api.php?action=check_version&t=' + Date.now(), {}),
            safeJsonFetch('api.php?t=' + Date.now(), {}),
            safeJsonFetch('api.php?action=check_popups&userid=' + encodeURIComponent(uid) + '&t=' + Date.now(), { popups: [] })
          ]);
          const chs = Array.isArray(chsRaw) ? chsRaw : (chsRaw && Array.isArray(chsRaw.channels) ? chsRaw.channels : []);
          if (chs.length) state.channels = chs;
          state.settings = ver || {};

          el('appNameTitle').textContent = ver.app_name || 'MarkoKING Live Tv';
          el('loaderBrand').textContent = ver.app_name || 'MarkoKING Live Tv';
          el('welcomeTitleEl').textContent = ver.welcome_title || ver.app_name || 'MarkoKING Live Tv';
          el('regWelcomeTitle').textContent = ver.welcome_title || 'Welcome to MarkoKING Live Tv';
          el('welcomeMsgEl').textContent = ver.welcome_message || 'Mobile App Theme & PC Smart TV';
          el('tickerText').textContent = ver.ticker_text || 'Welcome to MarkoKING Live Tv';
          el('statsLine').textContent = state.channels.length + ' Channels · ' + (usr.total_users || 0) + ' Users';

          const apkHref = ver.apk_url || ver.download_url || '#';
          el('apkBtn').href = apkHref;
          el('mApkLink').href = apkHref;
          el('mWaLink').href = ver.whatsapp_url || '#';

          if (ver.sponsor_banner_text) {
            el('sponsorText').textContent = ver.sponsor_banner_text;
            el('sponsorLink').href = ver.sponsor_banner_link || '#';
            el('sponsorLink').style.display = ver.sponsor_banner_link ? 'inline-flex' : 'none';
            el('sponsorBar').classList.add('show');
          } else {
            el('sponsorBar').classList.remove('show');
          }

          if (!localStorage.getItem('mk_theme') && ver.theme) applyTheme(ver.theme);
          if (ver.maintenance_mode) {
            el('maintMsg').textContent = ver.maintenance_message || 'Maintenance in progress.';
            el('maintOverlay').classList.add('open');
          } else {
            el('maintOverlay').classList.remove('open');
          }

          state.popups = (pop && Array.isArray(pop.popups)) ? pop.popups : [];
          if (state.popups.length) {
            el('notifBadge').textContent = state.popups.length;
            el('notifBadge').classList.add('show');
          } else {
            el('notifBadge').classList.remove('show');
          }

          renderCats();
          renderGrid();
          if (!state.active) {
            const list = filteredList();
            if (list.length) loadDirect(list[0]);
          }
          probeVisible();
          if (notice) toast('Synced ' + state.channels.length + ' channels');
        } catch (e) {
          if (notice) toast('Sync failed — check connection');
        }
      }

      // First-Time Registration Form Submit
      el('registerForm').onsubmit = async (e) => {
        e.preventDefault();
        const name = el('regName').value.trim();
        const wa = el('regWa').value.trim();
        if (name.length < 3) return;
        const plat = isMobileDevice() ? 'mobile_web' : 'pc_web';
        try {
          const r = await fetch('api.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
              action: 'register_user',
              userid: uid,
              username: name,
              wa: wa,
              platform: plat
            })
          });
          const d = await r.json();
          if (d.ip) {
            state.userIp = d.ip;
            localStorage.setItem('mk_uip', d.ip);
          }
        } catch (e) {}
        state.userName = name;
        state.userWa = wa;
        localStorage.setItem('mk_uname', name);
        localStorage.setItem('mk_uwa', wa);
        localStorage.setItem('mk_account_saved', '1');
        el('registerModal').classList.remove('open');
        updateWatchDisplays();
        toast('Account saved! IP: ' + state.userIp);
      };

      function openAccountModal() {
        el('profName').textContent = (state.userName || 'Guest') + ' (#' + uid + ')';
        el('profDev').textContent = isMobileDevice() ? 'Mobile' : 'PC';
        el('profIp').textContent = state.userIp || '—';
        el('profWatch').textContent = fmtWatch(state.watchSeconds);
        el('accountModal').classList.add('open');
      }
      el('accountChipBtn').onclick = openAccountModal;
      el('closeAccountBtn').onclick = () => el('accountModal').classList.remove('open');
      el('editAccountBtn').onclick = () => {
        el('accountModal').classList.remove('open');
        el('regName').value = state.userName;
        el('regWa').value = state.userWa;
        el('registerModal').classList.add('open');
      };
      el('openChatFromProf').onclick = () => {
        el('accountModal').classList.remove('open');
        openChat();
      };

      el('notifBellBtn').onclick = () => {
        if (!state.popups.length) { toast('No new announcements'); return; }
        const p = state.popups[0];
        el('popupMsg').textContent = p.msg || '';
        if (p.media_url) { el('popupImg').src = p.media_url; el('popupImg').style.display = 'block'; }
        else el('popupImg').style.display = 'none';
        if (p.link) { el('popupLink').href = p.link; el('popupLink').style.display = 'inline-flex'; }
        else el('popupLink').style.display = 'none';
        el('popupModal').dataset.pid = p.id || '';
        el('popupModal').classList.add('open');
      };

      el('regSkipBtn').onclick = () => {
        localStorage.setItem('mk_account_saved', '1');
        el('registerModal').classList.remove('open');
      };

      el('loaderTapPlayBtn').onclick = () => {
        const v = vid(state.slot);
        v.muted = false;
        v.play().then(() => {
          el('loader').classList.add('hidden');
          el('loaderTapPlayBtn').style.display = 'none';
          el('playBtn').textContent = 'Pause';
          el('mxPlayBtn').textContent = '❚❚';
        }).catch(() => {});
      };

      el('unmuteBannerBtn').onclick = () => {
        const v = vid(state.slot);
        v.muted = false;
        v.volume = Number(el('volRange').value || 85) / 100;
        el('unmuteBannerBtn').style.display = 'none';
        el('muteBtn').textContent = 'Vol';
        el('mxMuteBtn').textContent = 'Audio';
      };

      // Tap inside stage toggles MX HUD cleanly on Mobile
      let hudTimer = null;
      el('stage').onclick = (e) => {
        if (e.target.closest('button, select, input, a')) return;
        const v = vid(state.slot);
        if (v && v.paused && state.active) {
          v.play().then(() => {
            el('loader').classList.add('hidden');
            el('loaderTapPlayBtn').style.display = 'none';
            el('playBtn').textContent = 'Pause';
            el('mxPlayBtn').textContent = '❚❚';
          }).catch(() => {});
        }
        el('stage').classList.toggle('hud-open');
        clearTimeout(hudTimer);
        if (el('stage').classList.contains('hud-open')) {
          hudTimer = setTimeout(() => el('stage').classList.remove('hud-open'), 4000);
        }
      };

      el('netBtn').onclick = function () {
        state.network = state.network === 'jazz_tv' ? 'zong_tv' : 'jazz_tv';
        el('netBtn').textContent = state.network === 'jazz_tv' ? 'Jazz TV' : 'Zong TV';
        state.category = 'all';
        state.active = null;
        renderCats();
        renderGrid();
        const list = filteredList();
        if (list.length) loadDirect(list[0]);
        probeVisible();
      };

      el('themeSelect').onchange = (e) => applyTheme(e.target.value);
      el('mThemeSelect').onchange = (e) => applyTheme(e.target.value);
      el('theatreBtn').onclick = () => {
        state.theatre = !state.theatre;
        el('workspace').classList.toggle('theatre', state.theatre);
        el('theatreBtn').classList.toggle('btn-accent', state.theatre);
      };
      el('onlineOnlyBtn').onclick = () => {
        state.onlineOnly = !state.onlineOnly;
        el('onlineOnlyBtn').classList.toggle('btn-accent', state.onlineOnly);
        renderGrid();
      };
      el('layoutBtn').onclick = () => {
        state.listLayout = !state.listLayout;
        el('layoutBtn').textContent = state.listLayout ? 'Grid' : 'List';
        renderGrid();
      };
      el('catsBar').onclick = (e) => {
        const b = e.target.closest('[data-cat]');
        if (!b) return;
        state.category = b.dataset.cat;
        renderCats(); renderGrid();
      };
      el('searchInput').oninput = (e) => { state.search = e.target.value; renderGrid(); };
      el('syncBtn').onclick = () => syncAll(true);

      el('channelGrid').onclick = (e) => {
        const fav = e.target.closest('[data-fav]');
        if (fav) {
          e.stopPropagation();
          const fid = fav.dataset.fav;
          const idx = state.favorites.indexOf(fid);
          if (idx >= 0) state.favorites.splice(idx, 1);
          else state.favorites.push(fid);
          localStorage.setItem('mk_favs', JSON.stringify(state.favorites));
          renderGrid();
          return;
        }
        const card = e.target.closest('.ch-card');
        if (!card) return;
        const ch = state.channels.find((c) => c.id === card.dataset.id && c.network === card.dataset.net);
        if (ch) switchChannel(ch);
      };

      function zap(delta) {
        const list = filteredList();
        if (!list.length) return;
        const idx = state.active ? list.findIndex((c) => c.id === state.active.id && c.network === state.active.network) : -1;
        const next = idx === -1 ? 0 : (idx + delta + list.length) % list.length;
        switchChannel(list[next]);
      }

      function togglePlayPause() {
        const v = vid(state.slot);
        if (v.paused) {
          v.play().then(() => {
            el('playBtn').textContent = 'Pause';
            el('mxPlayBtn').textContent = '❚❚';
            el('loader').classList.add('hidden');
          }).catch(() => {});
        } else {
          v.pause();
          el('playBtn').textContent = 'Play';
          el('mxPlayBtn').textContent = '▶';
        }
      }

      function toggleMuteAudio() {
        const v = vid(state.slot);
        v.muted = !v.muted;
        el('muteBtn').textContent = v.muted ? 'Muted' : 'Vol';
        el('mxMuteBtn').textContent = v.muted ? 'Muted' : 'Audio';
      }

      function cycleAspect() {
        const modes = ['contain', 'cover', 'fill'];
        const labels = ['Fit', 'Crop', 'Fill'];
        state.aspectIdx = (state.aspectIdx + 1) % 3;
        vid(0).style.objectFit = modes[state.aspectIdx];
        vid(1).style.objectFit = modes[state.aspectIdx];
        el('aspectBtn').textContent = labels[state.aspectIdx];
        el('mAspectBtn').textContent = labels[state.aspectIdx];
      }

      function toggleFullscreen() {
        if (!document.fullscreenElement) el('stage').requestFullscreen && el('stage').requestFullscreen().catch(() => {});
        else document.exitFullscreen && document.exitFullscreen().catch(() => {});
      }

      el('prevBtn').onclick = () => zap(-1);
      el('mxPrevBtn').onclick = () => zap(-1);
      el('nextBtn').onclick = () => zap(1);
      el('mxNextBtn').onclick = () => zap(1);
      el('playBtn').onclick = togglePlayPause;
      el('mxPlayBtn').onclick = togglePlayPause;
      el('muteBtn').onclick = toggleMuteAudio;
      el('mxMuteBtn').onclick = toggleMuteAudio;
      el('aspectBtn').onclick = cycleAspect;
      el('mAspectBtn').onclick = cycleAspect;
      el('fsBtn').onclick = toggleFullscreen;
      el('mxFsBtn').onclick = toggleFullscreen;

      el('volRange').oninput = (e) => {
        const v = vid(state.slot);
        v.muted = false;
        v.volume = Number(e.target.value) / 100;
        el('muteBtn').textContent = 'Vol';
      };

      function setHlsQuality(val) {
        el('qualitySelect').value = val;
        el('mQualitySelect').value = val;
        const h = state.hls[state.slot];
        if (h) h.currentLevel = Number(val);
      }
      el('qualitySelect').onchange = (e) => setHlsQuality(e.target.value);
      el('mQualitySelect').onchange = (e) => setHlsQuality(e.target.value);

      el('speedSelect').onchange = (e) => {
        vid(state.slot).playbackRate = Number(e.target.value || 1);
      };
      el('sleepBtn').onclick = () => {
        clearTimeout(state.sleepTimer);
        state.sleepMins = state.sleepMins === 0 ? 15 : state.sleepMins === 15 ? 30 : state.sleepMins === 30 ? 60 : 0;
        el('sleepBtn').textContent = state.sleepMins ? state.sleepMins + 'm' : 'Timer';
        if (state.sleepMins > 0) {
          toast('Sleep timer: ' + state.sleepMins + ' min');
          state.sleepTimer = setTimeout(() => {
            vid(state.slot).pause();
            el('playBtn').textContent = 'Play';
            state.sleepMins = 0;
            el('sleepBtn').textContent = 'Timer';
          }, state.sleepMins * 60000);
        }
      };
      el('pipBtn').onclick = () => {
        const v = vid(state.slot);
        if (document.pictureInPictureEnabled && v.requestPictureInPicture) v.requestPictureInPicture().catch(() => {});
      };

      // Mobile Bottom App Navigation
      function setMobileTab(tab) {
        document.querySelectorAll('.mnav-btn').forEach((b) => b.classList.toggle('active', b.dataset.mtab === tab));
        if (tab === 'live') { state.category = 'all'; renderCats(); renderGrid(); }
        else if (tab === 'fav') { state.category = 'favorites'; renderCats(); renderGrid(); }
        else if (tab === 'search') { el('searchInput').focus(); }
        else if (tab === 'account') { openAccountModal(); }
        else if (tab === 'menu') { el('menuModal').classList.add('open'); }
      }
      document.querySelectorAll('.mnav-btn').forEach((b) => { b.onclick = () => setMobileTab(b.dataset.mtab); });
      el('mMoreBtn').onclick = () => el('menuModal').classList.add('open');
      el('closeMenuBtn').onclick = () => el('menuModal').classList.remove('open');
      el('mChatBtn').onclick = () => { el('menuModal').classList.remove('open'); openChat(); };

      el('popupClose').onclick = () => {
        const pid = el('popupModal').dataset.pid;
        el('popupModal').classList.remove('open');
        if (pid) fetch('api.php?action=mark_read&userid=' + encodeURIComponent(uid) + '&id=' + encodeURIComponent(pid)).catch(() => {});
      };

      async function openChat() {
        el('chatUidLabel').textContent = '(ID: ' + uid + ')';
        el('chatModal').classList.add('open');
        try {
          const r = await fetch('api.php?action=get_chat&userid=' + encodeURIComponent(uid));
          const d = await r.json();
          const list = d.chats || [];
          el('chatBox').innerHTML = list.length
            ? list.map((c) => '<div style="' + (c.from_admin ? 'color:var(--accent)' : 'text-align:right') + '"><b>' + (c.from_admin ? 'Admin: ' : 'You: ') + '</b>' + escHtml(c.msg) + '</div>').join('')
            : '<div style="text-align:center;color:var(--muted);padding-top:60px;">Ask Admin anything…</div>';
          el('chatBox').scrollTop = el('chatBox').scrollHeight;
        } catch (e) {}
      }
      el('chatBtn').onclick = openChat;
      el('closeChatBtn').onclick = () => el('chatModal').classList.remove('open');
      el('sendChatBtn').onclick = async () => {
        const msg = el('chatInput').value.trim();
        if (!msg) return;
        el('chatInput').value = '';
        await fetch('api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ action: 'send_chat', userid: uid, username: state.userName || 'WebUser', wa: state.userWa, msg: msg })
        }).catch(() => {});
        openChat();
      };

      // PC Keyboard Shortcuts + Channel Jump
      window.addEventListener('keydown', (e) => {
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
        if (e.key === 'ArrowUp') { e.preventDefault(); zap(-1); }
        else if (e.key === 'ArrowDown') { e.preventDefault(); zap(1); }
        else if (e.key === ' ') { e.preventDefault(); togglePlayPause(); }
        else if (e.key.toLowerCase() === 'm') toggleMuteAudio();
        else if (e.key.toLowerCase() === 'f') toggleFullscreen();
        else if (e.key.toLowerCase() === 'l') el('theatreBtn').click();
        else if (e.key === '/') { e.preventDefault(); el('searchInput').focus(); }
        else if (/^[0-9]$/.test(e.key)) {
          state.jumpDigits += e.key;
          el('jumpOsd').textContent = 'CH ' + state.jumpDigits;
          el('jumpOsd').classList.add('show');
          clearTimeout(state.jumpTimer);
          state.jumpTimer = setTimeout(() => {
            const num = parseInt(state.jumpDigits, 10);
            state.jumpDigits = '';
            el('jumpOsd').classList.remove('show');
            const list = filteredList();
            if (num >= 1 && num <= list.length) switchChannel(list[num - 1]);
          }, 850);
        }
      });

      // Real-time Speed + Watch Time Counter (tracks every second when playing or browsing active)
      setInterval(() => {
        let bytes = state.bytesThisSec;
        state.bytesThisSec = 0;
        const v = vid(state.slot);
        if (bytes <= 0 && v && !v.paused && state.lastBps > 0) bytes = Math.round(state.lastBps / 8);
        state.kbPerSec = bytes / 1024;
        updateMeta();

        if (!document.hidden && ((v && !v.paused) || state.active)) {
          state.watchSeconds += 1;
          state.pendingWatchSec += 1;
          localStorage.setItem('mk_watch_sec', String(state.watchSeconds));
          updateWatchDisplays();
          if (state.pendingWatchSec >= 15) {
            flushWatchSeconds(false);
          }
        }
      }, 1000);

      window.addEventListener('pagehide', () => flushWatchSeconds(true));
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) flushWatchSeconds(true);
      });

      const savedTheme = localStorage.getItem('mk_theme');
      if (savedTheme) applyTheme(savedTheme);
      updateWatchDisplays();
      initWhoAmI();
      syncAll(false);
      setInterval(() => syncAll(false), 30000);
    })();
  </script>
</body>
</html>
