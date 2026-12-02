<?php
/**
 * MarkoKING Live Tv — Complete Admin Control Panel (v4.5 — Free Hosting Safe)
 * Includes Watch-Time Leaderboard (Most Active User First), IP Tracking, Stateless HMAC Auth, & Base64 WAF Bypass.
 */
?><!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>MarkoKING Live Tv · Admin Control Center</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;600;700&family=Outfit:wght@600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    :root {
      --bg: #000000;
      --surface: #111318;
      --surface-2: #1E232D;
      --border: #2E3545;
      --text: #FFFFFF;
      --muted: #94A3B8;
      --accent: #00FFFF;
      --accent-fg: #031518;
      --ok: #22C55E;
      --err: #E50914;
      --warn: #F59E0B;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: var(--bg);
      color: var(--text);
      font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif;
      min-height: 100vh;
    }
    .font-display { font-family: "Outfit", "Plus Jakarta Sans", sans-serif; }
    .font-mono { font-family: "JetBrains Mono", ui-monospace, monospace; font-variant-numeric: tabular-nums; }

    .login-wrap { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 20px; }
    .login-card { width: 100%; max-width: 400px; background: var(--surface); border: 1px solid var(--border); border-radius: 18px; padding: 26px; }
    .input, select, textarea {
      width: 100%; padding: 9px 12px; border-radius: 10px; border: 1px solid var(--border);
      background: var(--surface-2); color: var(--text); font-size: 13px; outline: none;
    }
    .input:focus, select:focus, textarea:focus { border-color: var(--accent); }

    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 6px;
      padding: 8px 14px; border-radius: 10px; border: 1px solid var(--border);
      background: var(--surface-2); color: var(--text); font-size: 12px; font-weight: 600;
      cursor: pointer; text-decoration: none; white-space: nowrap;
    }
    .btn:hover { border-color: var(--accent); }
    .btn-accent { background: var(--accent); color: var(--accent-fg); border-color: transparent; font-weight: 700; }
    .btn-danger { border-color: rgba(229, 9, 20, 0.55); color: #F87171; }
    .btn-sm { padding: 5px 10px; font-size: 11px; border-radius: 8px; }

    .layout { display: none; min-height: 100vh; }
    .layout.show { display: flex; }

    .sidebar {
      width: 252px; background: var(--surface); border-right: 1px solid var(--border);
      padding: 20px 12px; display: flex; flex-direction: column; gap: 6px; flex-shrink: 0;
    }
    .nav-btn {
      width: 100%; text-align: left; padding: 10px 12px; border-radius: 10px;
      border: 1px solid transparent; background: none; color: var(--muted);
      font-size: 13px; font-weight: 600; cursor: pointer;
    }
    .nav-btn.active { background: var(--accent); color: var(--accent-fg); font-weight: 700; }

    .mobile-bar {
      display: none; background: var(--surface); border-bottom: 1px solid var(--border);
      padding: 10px 12px; gap: 6px; overflow-x: auto;
    }
    .mobile-bar .nav-btn { width: auto; white-space: nowrap; padding: 7px 11px; font-size: 12px; }

    .main { flex: 1; padding: 20px; overflow-y: auto; min-width: 0; }
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; margin-bottom: 18px; }
    .card { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 15px; }
    .kpi-lbl { font-size: 11px; color: var(--muted); }
    .kpi-val { font-size: 24px; font-weight: 800; font-family: "JetBrains Mono", monospace; margin-top: 4px; font-variant-numeric: tabular-nums; }

    .panel { background: var(--surface); border: 1px solid var(--border); border-radius: 16px; padding: 18px; margin-bottom: 16px; }
    .row { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between; margin-bottom: 12px; }
    .grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 12px; }

    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { padding: 10px 8px; text-align: left; border-bottom: 1px solid var(--border); }
    th { color: var(--muted); font-size: 11px; text-transform: uppercase; letter-spacing: .04em; }

    .rank-top { color: var(--accent); font-weight: 800; }
    .field-lbl { display: block; font-size: 11px; color: var(--muted); margin-bottom: 4px; }
    .tab { display: none; }
    .tab.active { display: block; }

    .modal {
      position: fixed; inset: 0; z-index: 90; background: rgba(0, 0, 0, 0.82);
      display: none; align-items: center; justify-content: center; padding: 16px;
    }
    .modal.open { display: flex; }
    .modal-box { width: 100%; max-width: 560px; background: var(--surface); border: 1px solid var(--border); border-radius: 18px; padding: 20px; }

    .toast {
      position: fixed; bottom: 20px; right: 20px; z-index: 100;
      background: var(--surface); border: 1px solid var(--accent); color: var(--text);
      padding: 10px 16px; border-radius: 10px; font-size: 12px; font-weight: 600; display: none;
    }
    .toast.show { display: block; }

    @media (max-width: 860px) {
      .layout.show { flex-direction: column; }
      .sidebar { display: none; }
      .mobile-bar { display: flex; }
      .main { padding: 14px; }
    }
  </style>
</head>
<body>
  <!-- Login Screen -->
  <div class="login-wrap" id="loginView">
    <form class="login-card" id="loginForm">
      <div style="font-size:20px;font-weight:800;color:var(--accent);" class="font-display">MarkoKING Live Tv</div>
      <div style="font-size:12px;color:var(--muted);margin-bottom:16px;">Admin Control Center · Mobile, PC &amp; APK</div>
      <label class="field-lbl">Admin Password</label>
      <input class="input" id="loginPass" type="password" placeholder="Default: markoking2026" style="margin-bottom:14px;" required />
      <button class="btn btn-accent" style="width:100%;height:42px;" type="submit">Sign In to Admin Panel</button>
      <div id="loginErr" style="color:#F87171;font-size:12px;margin-top:10px;display:none;">Invalid password</div>
      <div style="margin-top:14px;text-align:center;">
        <a href="index.php" style="font-size:12px;color:var(--accent);text-decoration:none;">← Open Web &amp; Mobile Player</a>
      </div>
    </form>
  </div>

  <!-- Admin Workspace -->
  <div class="layout" id="dashView">
    <aside class="sidebar">
      <div style="padding:4px 10px 14px;">
        <div style="font-size:17px;font-weight:800;color:var(--accent);" class="font-display">MarkoKING TV</div>
        <div style="font-size:11px;color:var(--muted);">Master Admin v4.5</div>
      </div>
      <button class="nav-btn active" data-tab="users" type="button">Users &amp; Watch Leaderboard</button>
      <button class="nav-btn" data-tab="channels" type="button">Channels Manager</button>
      <button class="nav-btn" data-tab="settings" type="button">App, PC &amp; Theme</button>
      <button class="nav-btn" data-tab="popups" type="button">Popups &amp; Support Chat</button>
      <div style="margin-top:auto;display:grid;gap:8px;padding-top:14px;">
        <a class="btn" href="index.php" target="_blank" rel="noopener">Open Web/Mobile App</a>
        <button class="btn btn-danger" id="logoutBtn" type="button">Log Out</button>
      </div>
    </aside>

    <div class="mobile-bar" id="mobileTabs">
      <button class="nav-btn active" data-tab="users" type="button">Users &amp; Watch</button>
      <button class="nav-btn" data-tab="channels" type="button">Channels</button>
      <button class="nav-btn" data-tab="settings" type="button">App &amp; Theme</button>
      <button class="nav-btn" data-tab="popups" type="button">Popups &amp; Chat</button>
      <a class="btn btn-sm" href="index.php" target="_blank">Player</a>
      <button class="btn btn-sm btn-danger" id="mLogoutBtn" type="button">Exit</button>
    </div>

    <main class="main">
      <div class="cards">
        <div class="card"><div class="kpi-lbl">Registered Users</div><div class="kpi-val" id="kUsers">0</div></div>
        <div class="card"><div class="kpi-lbl">Total Combined Watch Time</div><div class="kpi-val" id="kTotalWatch" style="color:var(--accent);">0m</div></div>
        <div class="card"><div class="kpi-lbl">Total Channels</div><div class="kpi-val" id="kChannels">0</div></div>
        <div class="card"><div class="kpi-lbl">Active Popups / Chats</div><div class="kpi-val" id="kPopups">0</div></div>
      </div>

      <!-- TAB 1: USERS & WATCH-TIME LEADERBOARD (Most Active User First) -->
      <section class="tab active" id="tab-users">
        <div class="panel">
          <div class="row">
            <div>
              <h3 style="font-size:16px;" class="font-display">Users &amp; Watch Time Leaderboard (Top Active First)</h3>
              <p style="font-size:12px;color:var(--muted);margin-top:2px;">
                Users with the highest watch time and activity are automatically ranked #1 at the top, showing their Mobile/PC IP address and session time.
              </p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <input class="input" id="userSearch" type="search" placeholder="Search name, IP, or ID…" style="max-width:210px;" />
              <select id="userDevFilter" style="max-width:130px;">
                <option value="all">All Devices</option>
                <option value="Mobile">Mobile Only</option>
                <option value="PC">PC Only</option>
              </select>
              <button class="btn btn-sm" id="refreshUsersBtn" type="button">Refresh</button>
            </div>
          </div>

          <div class="table-wrap" style="max-height:420px;">
            <table>
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>User &amp; ID</th>
                  <th>Device</th>
                  <th>IP Address</th>
                  <th>Total Watch Time</th>
                  <th>Last Channel</th>
                  <th>Joined / Last Seen</th>
                  <th style="text-align:right;">Actions</th>
                </tr>
              </thead>
              <tbody id="userTbody"></tbody>
            </table>
          </div>
        </div>

        <div class="grid-2">
          <div class="panel">
            <div class="row" style="margin-bottom:10px;">
              <h3 style="font-size:15px;" class="font-display">Free Hosting &amp; Android API Status</h3>
              <button class="btn btn-sm" id="testApiBtn" type="button">Test Android API</button>
            </div>
            <div class="grid-2" id="diagBox" style="font-size:12px;"></div>
            <div id="apiCompatBox" style="margin-top:10px;font-size:11px;color:var(--muted);line-height:1.5;">
              Active Android &amp; Web API (<code class="font-mono" style="color:var(--accent);">api.php</code>):
              <code class="font-mono">get_channels</code> · <code class="font-mono">check_version</code> · <code class="font-mono">register_user</code> · <code class="font-mono">track_watch</code> · <code class="font-mono">check_popups</code> · <code class="font-mono">mark_read</code> · <code class="font-mono">get_chat</code> · <code class="font-mono">send_chat</code>
            </div>
          </div>

          <div class="panel">
            <h3 style="font-size:15px;margin-bottom:10px;" class="font-display">Admin Password &amp; API Key</h3>
            <form id="passForm" style="display:grid;gap:10px;">
              <div><label class="field-lbl">New Admin Password (min 6 chars)</label><input class="input" name="new_password" type="password" minlength="6" required /></div>
              <div><label class="field-lbl">Remote API Admin Key (Optional)</label><input class="input" name="new_api_key" placeholder="Keep blank to keep current key" /></div>
              <button class="btn btn-accent" type="submit">Update Admin Credentials</button>
            </form>
            <div style="margin-top:10px;font-size:12px;color:var(--muted);">
              Active API Key: <code id="apiKeyVal" class="font-mono" style="color:var(--accent);">markoking-admin-2026</code>
            </div>
          </div>
        </div>
      </section>

      <!-- TAB 2: CHANNELS -->
      <section class="tab" id="tab-channels">
        <div class="panel">
          <div class="row">
            <div style="display:flex;gap:8px;flex-wrap:wrap;flex:1;">
              <input class="input" id="chSearch" type="search" placeholder="Search channels…" style="max-width:230px;" />
              <select id="chNetFilter" style="max-width:140px;">
                <option value="all">All Networks</option>
                <option value="jazz_tv">Jazz TV</option>
                <option value="zong_tv">Zong TV</option>
              </select>
              <button class="btn" id="testAllBtn" type="button">Test All Streams</button>
              <button class="btn" id="openBulkBtn" type="button">Bulk Import (M3U / JSON)</button>
            </div>
            <button class="btn btn-accent" id="openNewChBtn" type="button">+ Add Channel</button>
          </div>

          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Network</th>
                  <th>Category</th>
                  <th>Main Link</th>
                  <th>Status</th>
                  <th style="text-align:right;">Actions</th>
                </tr>
              </thead>
              <tbody id="chTbody"></tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- TAB 3: APP, PC & THEME CONTROL -->
      <section class="tab" id="tab-settings">
        <form class="panel" id="settingsForm">
          <div class="row">
            <div>
              <h3 style="font-size:15px;" class="font-display">Remote Control (Mobile Browser, PC Smart TV &amp; Android APK)</h3>
              <p style="font-size:12px;color:var(--muted);margin-top:2px;">Updates here apply instantly to Mobile Web, PC Web, and Android APK.</p>
            </div>
            <button class="btn btn-accent" type="submit">Save Remote Settings</button>
          </div>

          <div class="grid-2" style="margin-top:12px;">
            <div><label class="field-lbl">App Name</label><input class="input" name="app_name" /></div>
            <div><label class="field-lbl">Data Sync Version</label><input class="input font-mono" name="version" /></div>
            <div><label class="field-lbl">Android APK Version</label><input class="input font-mono" name="app_version" /></div>
            <div>
              <label class="field-lbl">Web &amp; PC Default Theme</label>
              <select name="theme">
                <option value="midnight">Mobile Black &amp; Cyan</option>
                <option value="emerald">Emerald Broadcast</option>
                <option value="crimson">Crimson Cinema</option>
                <option value="light">Clean Light</option>
              </select>
            </div>
            <div>
              <label class="field-lbl">Default Stream Quality</label>
              <select name="default_quality">
                <option value="auto">Auto (Smart Bitrate)</option>
                <option value="high">Full HD</option>
                <option value="medium">Normal</option>
              </select>
            </div>
            <div><label class="field-lbl">Auto-Sync Interval (Seconds)</label><input class="input font-mono" name="auto_sync_sec" type="number" min="10" /></div>
            <div><label class="field-lbl">APK Direct Download URL</label><input class="input" name="apk_url" /></div>
            <div><label class="field-lbl">Update Release Page URL</label><input class="input" name="update_url" /></div>
            <div><label class="field-lbl">WhatsApp Channel URL</label><input class="input" name="whatsapp_url" /></div>
            <div><label class="field-lbl">Update Dialog Message</label><input class="input" name="message" /></div>
            <div><label class="field-lbl">Welcome Title</label><input class="input" name="welcome_title" /></div>
            <div><label class="field-lbl">Welcome Subtitle</label><input class="input" name="welcome_message" /></div>
          </div>

          <div class="grid-2" style="margin-top:12px;">
            <div><label class="field-lbl">Sponsor Banner Text (optional)</label><input class="input" name="sponsor_banner_text" placeholder="Leave blank to hide" /></div>
            <div><label class="field-lbl">Sponsor Banner Link</label><input class="input" name="sponsor_banner_link" placeholder="https://…" /></div>
          </div>

          <div style="margin-top:12px;">
            <label class="field-lbl">Live Broadcast Ticker Text</label>
            <input class="input" name="ticker_text" />
          </div>

          <div style="margin-top:12px;">
            <label class="field-lbl">Maintenance Mode Message</label>
            <input class="input" name="maintenance_message" />
          </div>

          <div style="display:flex;gap:24px;flex-wrap:wrap;margin-top:14px;font-size:13px;">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
              <input type="checkbox" name="force_update" /> Force Android APK Update
            </label>
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;color:#F87171;">
              <input type="checkbox" name="maintenance_mode" /> Enable Global Maintenance Mode
            </label>
          </div>
        </form>
      </section>

      <!-- TAB 4: POPUPS & SUPPORT CHAT -->
      <section class="tab" id="tab-popups">
        <div class="grid-2">
          <div class="panel">
            <h3 style="font-size:15px;margin-bottom:10px;" class="font-display">Send Broadcast Popup</h3>
            <form id="popupForm" style="display:grid;gap:9px;">
              <input class="input" name="target" value="all" placeholder="Target (all or userid)" />
              <input class="input" name="media_url" placeholder="Optional Image Banner URL" />
              <input class="input" name="link" placeholder="Optional Action Link URL" />
              <textarea name="msg" rows="3" placeholder="Popup announcement text…" required></textarea>
              <button class="btn btn-accent" type="submit">Broadcast Popup</button>
            </form>
            <div id="popList" style="margin-top:14px;display:grid;gap:8px;"></div>
          </div>

          <div class="panel">
            <h3 style="font-size:15px;margin-bottom:10px;" class="font-display">User Support Chat Inbox</h3>
            <div id="chatList" style="max-height:380px;overflow-y:auto;display:grid;gap:8px;"></div>
          </div>
        </div>
      </section>
    </main>
  </div>

  <!-- Channel Add/Edit Modal -->
  <div class="modal" id="chModal">
    <form class="modal-box" id="chForm">
      <div class="row" style="margin-bottom:10px;">
        <h3 style="font-size:16px;" id="chModalTitle">Add Channel</h3>
        <button class="btn btn-sm" id="closeChModal" type="button">Close</button>
      </div>
      <input type="hidden" name="id" />
      <div class="grid-2">
        <div><label class="field-lbl">Channel Name</label><input class="input" name="name" required /></div>
        <div>
          <label class="field-lbl">Network</label>
          <select name="network">
            <option value="jazz_tv">Jazz TV</option>
            <option value="zong_tv">Zong TV</option>
          </select>
        </div>
        <div>
          <label class="field-lbl">Category</label>
          <select name="main_category">
            <option value="sports">Sports</option>
            <option value="news">News</option>
            <option value="drama">Drama</option>
            <option value="entertainment">Entertainment</option>
            <option value="islamic">Islamic</option>
            <option value="movies">Movies</option>
            <option value="music">Music</option>
            <option value="others">Others</option>
          </select>
        </div>
        <div><label class="field-lbl">Logo Image URL</label><input class="input" name="logo" /></div>
      </div>
      <div style="margin-top:10px;"><label class="field-lbl">Base Link (Optional)</label><input class="input" name="base_link" /></div>
      <div style="margin-top:10px;"><label class="field-lbl">Main Stream Link (.m3u8)</label><input class="input" name="main_link" /></div>
      <div style="margin-top:10px;"><label class="field-lbl">Fast Backup Stream Link (.m3u8)</label><input class="input" name="fast_link" /></div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px;">
        <button class="btn btn-accent" type="submit">Save Channel</button>
      </div>
    </form>
  </div>

  <!-- Bulk Import Modal -->
  <div class="modal" id="bulkModal">
    <form class="modal-box" id="bulkForm">
      <div class="row" style="margin-bottom:8px;">
        <h3 style="font-size:16px;">Bulk Import Channels (M3U or JSON)</h3>
        <button class="btn btn-sm" id="closeBulkModal" type="button">Close</button>
      </div>
      <div class="grid-2" style="margin-bottom:10px;">
        <div>
          <label class="field-lbl">Import Mode</label>
          <select id="bulkMode">
            <option value="merge">Merge with Existing</option>
            <option value="replace">Replace All Channels</option>
          </select>
        </div>
        <div>
          <label class="field-lbl">Default Network (M3U)</label>
          <select id="bulkNet">
            <option value="jazz_tv">Jazz TV</option>
            <option value="zong_tv">Zong TV</option>
          </select>
        </div>
      </div>
      <textarea id="bulkText" rows="8" placeholder='Paste JSON array or #EXTINF:-1 tvg-logo="...",Channel Name&#10;https://stream.m3u8'></textarea>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;">
        <button class="btn btn-accent" type="submit">Import Channels</button>
      </div>
    </form>
  </div>

  <div class="toast" id="toast"></div>

  <script>
    (function () {
      const TOKEN_KEY = 'mk_admin_token';
      let overview = { channels: [], users: [], popups: [], chats: [], settings: {}, diagnostics: {} };
      const probeStatus = {};

      const el = (id) => document.getElementById(id);
      const getToken = () => localStorage.getItem(TOKEN_KEY) || '';
      const setToken = (t) => { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); };

      function esc(s) {
        return String(s || '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
      }

      function fmtWatch(sec) {
        const s = Math.max(0, parseInt(sec || 0, 10));
        const h = Math.floor(s / 3600);
        const m = Math.floor((s % 3600) / 60);
        const r = s % 60;
        if (h > 0) return h + 'h ' + String(m).padStart(2, '0') + 'm ' + String(r).padStart(2, '0') + 's';
        return m + 'm ' + String(r).padStart(2, '0') + 's';
      }

      function toast(msg) {
        const t = el('toast');
        t.textContent = msg;
        t.classList.add('show');
        clearTimeout(t._tm);
        t._tm = setTimeout(() => t.classList.remove('show'), 2600);
      }

      function b64EncodeObj(obj) {
        return btoa(unescape(encodeURIComponent(JSON.stringify(obj))));
      }

      async function parseSafeJson(r) {
        const txt = await r.text();
        try { return JSON.parse(txt); }
        catch (e) { return { error: txt && txt.indexOf('<') !== -1 ? 'Hosting blocked request or returned HTML — refresh page and retry.' : 'Invalid server response' }; }
      }

      async function apiGet(action) {
        const token = getToken();
        const url = 'api.php?action=' + encodeURIComponent(action) + (token ? '&admin_token=' + encodeURIComponent(token) : '') + '&t=' + Date.now();
        const r = await fetch(url, {
          credentials: 'same-origin',
          headers: token ? { 'X-Admin-Token': token } : {}
        });
        return { ok: r.ok, status: r.status, data: await parseSafeJson(r) };
      }

      async function apiPost(action, payload) {
        const token = getToken();
        const body = new URLSearchParams();
        body.set('action', action);
        if (token) body.set('admin_token', token);
        body.set('payload_b64', b64EncodeObj(payload || {}));
        const r = await fetch('api.php', {
          method: 'POST',
          credentials: 'same-origin',
          headers: Object.assign({ 'Content-Type': 'application/x-www-form-urlencoded' }, token ? { 'X-Admin-Token': token } : {}),
          body: body.toString()
        });
        return { ok: r.ok, status: r.status, data: await parseSafeJson(r) };
      }

      function switchTab(tabId) {
        document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabId));
        document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.id === 'tab-' + tabId));
      }
      document.querySelectorAll('.nav-btn').forEach((b) => { b.onclick = () => switchTab(b.dataset.tab); });

      function renderUsers() {
        const q = el('userSearch').value.trim().toLowerCase();
        const devF = el('userDevFilter').value;
        // Ensure descending sort by watch_seconds (highest watch time always #1)
        const sorted = (overview.users || []).slice().sort((a, b) => {
          const wa = parseInt(a.watch_seconds || 0, 10);
          const wb = parseInt(b.watch_seconds || 0, 10);
          if (wb !== wa) return wb - wa;
          return String(b.last_seen || '').localeCompare(String(a.last_seen || ''));
        });
        const filtered = sorted.filter((u) => {
          const dev = u.device_type || (String(u.platform || '').includes('mobile') || String(u.platform || '').includes('app') ? 'Mobile' : 'PC');
          if (devF !== 'all' && dev !== devF) return false;
          if (!q) return true;
          return (
            String(u.username || '').toLowerCase().includes(q) ||
            String(u.userid || '').toLowerCase().includes(q) ||
            String(u.ip_address || '').toLowerCase().includes(q)
          );
        });

        el('userTbody').innerHTML = filtered.map((u, idx) => {
          const dev = u.device_type || (String(u.platform || '').includes('mobile') || String(u.platform || '').includes('app') ? 'Mobile' : 'PC');
          const watchSec = parseInt(u.watch_seconds || 0, 10);
          const rankCls = idx < 3 ? 'rank-top' : '';
          return (
            '<tr>' +
              '<td class="font-mono ' + rankCls + '">#' + (idx + 1) + '</td>' +
              '<td><b>' + esc(u.username || 'Guest') + '</b><div class="font-mono" style="font-size:10.5px;color:var(--muted);">ID: ' + esc(u.userid) + (u.wa ? ' · WA: ' + esc(u.wa) : '') + '</div></td>' +
              '<td><span style="color:' + (dev === 'Mobile' ? 'var(--accent)' : 'var(--ok)') + ';font-weight:700;">' + esc(dev) + '</span></td>' +
              '<td class="font-mono" style="color:var(--accent);">' + esc(u.ip_address || '—') + '</td>' +
              '<td class="font-mono" style="color:var(--ok);font-weight:700;">' + fmtWatch(watchSec) + '</td>' +
              '<td style="color:var(--muted);">' + esc(u.last_channel || '—') + '</td>' +
              '<td style="font-size:11px;color:var(--muted);"><div>Join: ' + esc(u.created_at || '—') + '</div><div>Seen: ' + esc(u.last_seen || '—') + '</div></td>' +
              '<td style="text-align:right;white-space:nowrap;">' +
                '<button class="btn btn-sm" data-resetwatch="' + esc(u.userid) + '" type="button">Reset</button> ' +
                '<button class="btn btn-sm btn-danger" data-deluser="' + esc(u.userid) + '" type="button">Remove</button>' +
              '</td>' +
            '</tr>'
          );
        }).join('') || '<tr><td colspan="8" style="text-align:center;color:var(--muted);padding:24px;">No registered users yet.</td></tr>';
      }

      function renderChannels() {
        const q = el('chSearch').value.trim().toLowerCase();
        const net = el('chNetFilter').value;
        const list = (overview.channels || []).filter((c) =>
          (net === 'all' || c.network === net) && (!q || (c.name || '').toLowerCase().includes(q))
        );
        el('chTbody').innerHTML = list.map((c) => {
          const key = c.network + '_' + c.id;
          const st = probeStatus[key] || '';
          const stColor = st === 'online' ? 'var(--ok)' : st === 'geo_blocked' ? 'var(--accent)' : st === 'testing…' ? 'var(--warn)' : st ? '#F87171' : 'var(--muted)';
          const stream = c.main_link || c.fast_link || c.base_link || '';
          return (
            '<tr>' +
              '<td><b>' + esc(c.name) + '</b></td>' +
              '<td class="font-mono">' + esc(c.network) + '</td>' +
              '<td style="text-transform:capitalize;">' + esc(c.main_category) + '</td>' +
              '<td class="font-mono" style="max-width:210px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted);">' + esc(stream) + '</td>' +
              '<td class="font-mono" style="color:' + stColor + ';">' + esc(st || '—') + '</td>' +
              '<td style="text-align:right;white-space:nowrap;">' +
                '<button class="btn btn-sm" data-act="test" data-id="' + esc(c.id) + '" data-net="' + esc(c.network) + '" type="button">Test</button> ' +
                '<button class="btn btn-sm" data-act="edit" data-id="' + esc(c.id) + '" data-net="' + esc(c.network) + '" type="button">Edit</button> ' +
                '<button class="btn btn-sm" data-act="clone" data-id="' + esc(c.id) + '" data-net="' + esc(c.network) + '" type="button">Clone</button> ' +
                '<button class="btn btn-sm btn-danger" data-act="del" data-id="' + esc(c.id) + '" data-net="' + esc(c.network) + '" type="button">Del</button>' +
              '</td>' +
            '</tr>'
          );
        }).join('') || '<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:24px;">No channels found.</td></tr>';
      }

      async function probeOneChannel(c) {
        const key = c.network + '_' + c.id;
        const u = c.main_link || c.fast_link || (c.base_link ? c.base_link + 'H/chunks.m3u8' : '');
        if (!u) return;
        probeStatus[key] = 'testing…';
        renderChannels();
        let st = 'offline';
        try {
          const r = await fetch('api.php?action=probe_channel&url=' + encodeURIComponent(u));
          const d = await r.json();
          st = d.status || 'unknown';
        } catch (e) {}
        if (st === 'unknown' || st === 'offline') {
          try {
            const ctrl = new AbortController();
            setTimeout(() => ctrl.abort(), 3000);
            const br = await fetch(u, { mode: 'cors', signal: ctrl.signal });
            if (br.status >= 200 && br.status < 300) st = 'online';
            else if (br.status === 403) st = 'geo_blocked';
          } catch (e) {}
        }
        probeStatus[key] = st === 'unknown' ? 'unverified' : st;
        renderChannels();
      }

      function renderOverview() {
        const users = overview.users || [];
        const totalWatchSec = users.reduce((sum, u) => sum + parseInt(u.watch_seconds || 0, 10), 0);
        el('kUsers').textContent = users.length;
        el('kTotalWatch').textContent = fmtWatch(totalWatchSec);
        el('kChannels').textContent = (overview.channels || []).length;
        el('kPopups').textContent = (overview.popups || []).length + ' / ' + (overview.chats || []).length;

        renderUsers();
        renderChannels();

        const sf = el('settingsForm');
        const s = overview.settings || {};
        Array.from(sf.elements).forEach((inp) => {
          if (!inp.name) return;
          if (inp.type === 'checkbox') inp.checked = Boolean(s[inp.name]);
          else if (s[inp.name] !== undefined) inp.value = s[inp.name];
        });
        el('apiKeyVal').textContent = s.api_admin_key || 'markoking-admin-2026';

        el('popList').innerHTML = (overview.popups || []).map((p) =>
          '<div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 12px;">' +
            '<div style="font-size:12px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><b>[' + esc(p.target) + ']</b> ' + esc(p.msg) + '</div>' +
            '<button class="btn btn-sm btn-danger" data-delpop="' + esc(p.id) + '" type="button">Delete</button>' +
          '</div>'
        ).join('') || '<div style="font-size:12px;color:var(--muted);">No active popups.</div>';

        el('chatList').innerHTML = (overview.chats || []).slice().reverse().map((c) =>
          '<div class="card" style="padding:10px 12px;font-size:12px;">' +
            '<div style="display:flex;justify-content:space-between;margin-bottom:4px;">' +
              '<b>' + esc(c.username) + ' (' + esc(c.userid) + ')</b>' +
              (!c.from_admin ? '<button class="btn btn-sm" data-reply="' + esc(c.userid) + '" type="button">Reply</button>' : '<span style="color:var(--accent);font-weight:700;">Admin</span>') +
            '</div>' +
            '<div style="color:' + (c.from_admin ? 'var(--accent)' : 'var(--text)') + ';">' + esc(c.msg) + '</div>' +
            '<div style="display:none;gap:6px;margin-top:8px;" id="rep_' + esc(c.userid) + '_' + esc(c.id) + '">' +
              '<input class="input" placeholder="Reply to ' + esc(c.userid) + '…" />' +
              '<button class="btn btn-sm btn-accent" type="button">Send</button>' +
            '</div>' +
          '</div>'
        ).join('') || '<div style="font-size:12px;color:var(--muted);">No support messages yet.</div>';

        const diag = overview.diagnostics || {};
        el('diagBox').innerHTML =
          '<div class="card" style="padding:10px 12px;">PHP Version: <b class="font-mono" style="color:var(--accent);">' + esc(diag.php_version || '—') + '</b></div>' +
          '<div class="card" style="padding:10px 12px;">Storage Writable: <b style="color:' + (diag.storage_writable ? 'var(--ok)' : 'var(--err)') + ';">' + (diag.storage_writable ? 'YES (' + esc(diag.storage_dir) + ')' : 'NO') + '</b></div>' +
          '<div class="card" style="padding:10px 12px;">cURL Probe: <b style="color:' + (diag.curl_enabled ? 'var(--ok)' : 'var(--warn)') + ';">' + (diag.curl_enabled ? 'Enabled' : 'Disabled') + '</b></div>' +
          '<div class="card" style="padding:10px 12px;">Security: <b style="color:var(--ok);">HMAC Token + WAF Bypass</b></div>';
      }

      async function loadOverview() {
        const res = await apiGet('admin_overview');
        if (!res.ok) {
          setToken('');
          el('dashView').classList.remove('show');
          el('loginView').style.display = 'flex';
          return;
        }
        overview = res.data;
        el('loginView').style.display = 'none';
        el('dashView').classList.add('show');
        renderOverview();
      }

      el('loginForm').onsubmit = async (e) => {
        e.preventDefault();
        el('loginErr').style.display = 'none';
        const res = await apiPost('admin_login', { password: el('loginPass').value });
        if (res.ok && res.data.admin_token) {
          setToken(res.data.admin_token);
          await loadOverview();
        } else {
          el('loginErr').style.display = 'block';
        }
      };

      const doLogout = async () => { setToken(''); await apiPost('admin_logout', {}).catch(() => {}); location.reload(); };
      el('logoutBtn').onclick = doLogout;
      el('mLogoutBtn').onclick = doLogout;

      el('userSearch').oninput = renderUsers;
      el('userDevFilter').onchange = renderUsers;
      el('refreshUsersBtn').onclick = loadOverview;
      el('testApiBtn').onclick = async () => {
        try {
          const [chRes, verRes, statsRes] = await Promise.all([
            fetch('api.php?action=get_channels&t=' + Date.now(), { credentials: 'same-origin' }).then((r) => r.json()),
            fetch('api.php?action=check_version&t=' + Date.now(), { credentials: 'same-origin' }).then((r) => r.json()),
            fetch('api.php?t=' + Date.now(), { credentials: 'same-origin' }).then((r) => r.json())
          ]);
          const chCount = Array.isArray(chRes) ? chRes.length : 0;
          toast('API OK · ' + chCount + ' channels · App v' + (verRes.app_version || verRes.version || '?') + ' · ' + (statsRes.total_users || 0) + ' users');
        } catch (e) {
          toast('API check failed: ' + (e.message || 'error'));
        }
      };
      el('chSearch').oninput = renderChannels;
      el('chNetFilter').onchange = renderChannels;

      el('openNewChBtn').onclick = () => {
        el('chModalTitle').textContent = 'Add Channel';
        el('chForm').reset();
        el('chForm').elements.id.value = '';
        el('chModal').classList.add('open');
      };
      el('closeChModal').onclick = () => el('chModal').classList.remove('open');

      el('chForm').onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const res = await apiPost('admin_save_channel', Object.fromEntries(fd.entries()));
        if (res.ok) { el('chModal').classList.remove('open'); toast('Channel saved'); loadOverview(); }
        else toast(res.data.error || 'Save failed');
      };

      el('chTbody').onclick = async (e) => {
        const btn = e.target.closest('button[data-act]');
        if (!btn) return;
        const ch = (overview.channels || []).find((x) => x.id === btn.dataset.id && x.network === btn.dataset.net);
        if (!ch) return;
        const act = btn.dataset.act;
        if (act === 'test') probeOneChannel(ch);
        else if (act === 'edit' || act === 'clone') {
          el('chModalTitle').textContent = act === 'clone' ? 'Clone Channel: ' + ch.name : 'Edit Channel: ' + ch.name;
          const f = el('chForm');
          f.elements.id.value = act === 'clone' ? '' : ch.id;
          f.elements.name.value = act === 'clone' ? ch.name + ' (Backup)' : ch.name;
          f.elements.network.value = ch.network || 'jazz_tv';
          f.elements.main_category.value = ch.main_category || 'others';
          f.elements.logo.value = ch.logo || '';
          f.elements.base_link.value = ch.base_link || '';
          f.elements.main_link.value = ch.main_link || '';
          f.elements.fast_link.value = ch.fast_link || '';
          el('chModal').classList.add('open');
        } else if (act === 'del') {
          const res = await apiPost('admin_delete_channel', { id: ch.id, network: ch.network });
          if (res.ok) { toast('Deleted ' + ch.name); loadOverview(); }
        }
      };

      el('testAllBtn').onclick = async () => {
        const list = (overview.channels || []).filter((c) => el('chNetFilter').value === 'all' || c.network === el('chNetFilter').value);
        toast('Testing ' + list.length + ' channels…');
        for (let i = 0; i < list.length; i += 4) await Promise.all(list.slice(i, i + 4).map(probeOneChannel));
        toast('Finished testing channels');
      };

      el('openBulkBtn').onclick = () => el('bulkModal').classList.add('open');
      el('closeBulkModal').onclick = () => el('bulkModal').classList.remove('open');
      el('bulkForm').onsubmit = async (e) => {
        e.preventDefault();
        const raw = el('bulkText').value.trim();
        if (!raw) return;
        let parsed = [];
        if (raw.startsWith('[') || raw.startsWith('{')) {
          try { const j = JSON.parse(raw); parsed = Array.isArray(j) ? j : (Array.isArray(j.channels) ? j.channels : []); }
          catch (err) { toast('Invalid JSON'); return; }
        } else {
          const lines = raw.split(/\r?\n/);
          const net = el('bulkNet').value;
          for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();
            if (line.startsWith('#EXTINF')) {
              const nameMatch = line.split(',').pop().trim() || 'Channel ' + (parsed.length + 1);
              const logoMatch = (line.match(/tvg-logo="([^"]*)"/i) || [])[1] || '';
              const grpMatch = ((line.match(/group-title="([^"]*)"/i) || [])[1] || 'others').toLowerCase();
              const nextUrl = (lines[i + 1] || '').trim();
              if (/^https?:\/\//i.test(nextUrl)) {
                parsed.push({ id: 'ch_' + Math.random().toString(36).slice(2, 9), name: nameMatch, network: net, main_category: grpMatch, logo: logoMatch, base_link: '', main_link: nextUrl, fast_link: '' });
              }
            }
          }
        }
        if (!parsed.length) { toast('No channels found'); return; }
        const finalChannels = el('bulkMode').value === 'replace' ? parsed : parsed.concat(overview.channels || []);
        const res = await apiPost('admin_bulk_import', { channels: finalChannels });
        if (res.ok) { el('bulkModal').classList.remove('open'); el('bulkText').value = ''; toast('Imported ' + parsed.length + ' channels'); loadOverview(); }
      };

      el('settingsForm').onsubmit = async (e) => {
        e.preventDefault();
        const payload = {};
        Array.from(e.target.elements).forEach((inp) => { if (inp.name) payload[inp.name] = inp.type === 'checkbox' ? inp.checked : inp.value; });
        const res = await apiPost('admin_save_settings', payload);
        if (res.ok) { toast('Remote settings saved'); loadOverview(); }
      };

      el('popupForm').onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const res = await apiPost('admin_send_popup', Object.fromEntries(fd.entries()));
        if (res.ok) { e.target.reset(); e.target.elements.target.value = 'all'; toast('Popup sent'); loadOverview(); }
      };
      el('popList').onclick = async (e) => {
        const b = e.target.closest('[data-delpop]');
        if (!b) return;
        const res = await apiPost('admin_delete_popup', { id: b.dataset.delpop });
        if (res.ok) { toast('Popup deleted'); loadOverview(); }
      };

      el('chatList').onclick = (e) => {
        const rb = e.target.closest('[data-reply]');
        if (!rb) return;
        const box = rb.closest('.card').querySelector('[id^="rep_"]');
        if (box) {
          box.style.display = 'flex';
          const inp = box.querySelector('input');
          inp.focus();
          box.querySelector('button').onclick = async () => {
            if (!inp.value.trim()) return;
            const res = await apiPost('admin_reply_chat', { userid: rb.dataset.reply, msg: inp.value.trim() });
            if (res.ok) { toast('Reply sent'); loadOverview(); }
          };
        }
      };

      el('userTbody').onclick = async (e) => {
        const delBtn = e.target.closest('[data-deluser]');
        if (delBtn) {
          const res = await apiPost('admin_delete_user', { userid: delBtn.dataset.deluser });
          if (res.ok) { toast('User removed'); loadOverview(); }
          return;
        }
        const rstBtn = e.target.closest('[data-resetwatch]');
        if (rstBtn) {
          const res = await apiPost('admin_reset_watch', { userid: rstBtn.dataset.resetwatch });
          if (res.ok) { toast('Watch time reset'); loadOverview(); }
        }
      };

      el('passForm').onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const res = await apiPost('admin_change_password', Object.fromEntries(fd.entries()));
        if (res.ok) {
          if (res.data.admin_token) setToken(res.data.admin_token);
          e.target.reset();
          toast('Credentials updated');
          loadOverview();
        } else toast(res.data.error || 'Update failed');
      };

      if (getToken()) loadOverview();
    })();
  </script>
</body>
</html>
