<?php
/**
 * MarkoKING Live Tv — Unified High-Speed API (v4.0 — Free Hosting / InfinityFree Safe)
 * Compatible with PHP 7.1+ & PHP 8.x
 * Uses stateless HMAC Admin Tokens + Base64 payload transport to avoid free-host WAF/Session bugs.
 */

@ini_set('display_errors', '0');
error_reporting(E_ALL & ~E_NOTICE & ~E_WARNING);

if (function_exists('session_status') && session_status() === PHP_SESSION_NONE) {
    @session_start();
}

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Admin-Key, X-Admin-Token');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

if (isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// Determine writable storage directory (prefer ./data, fallback to current dir if free host restricts mkdir)
$preferredDir = __DIR__ . '/data';
if (!is_dir($preferredDir)) {
    @mkdir($preferredDir, 0755, true);
}
$storageDir = (is_dir($preferredDir) && is_writable($preferredDir)) ? $preferredDir : __DIR__;

define('STORAGE_DIR', $storageDir);
define('CHANNELS_FILE', STORAGE_DIR . '/channels.json');
define('SETTINGS_FILE', STORAGE_DIR . '/settings.json');
define('USERS_FILE', STORAGE_DIR . '/users.json');
define('POPUPS_FILE', STORAGE_DIR . '/popups.json');
define('CHATS_FILE', STORAGE_DIR . '/chats.json');

define('LEGACY_CHANNELS_FILE', __DIR__ . '/channels.json');
define('LEGACY_USERS_FILE', __DIR__ . '/users.json');
define('LEGACY_POPUPS_FILE', __DIR__ . '/popups.json');
define('LEGACY_CHATS_FILE', __DIR__ . '/chats.json');

function read_json_file($path, $default)
{
    if (!file_exists($path)) {
        return $default;
    }
    $raw = @file_get_contents($path);
    if ($raw === false || trim($raw) === '') {
        return $default;
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : $default;
}

function write_json_file($path, $data)
{
    $json = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    if ($json === false) {
        return false;
    }
    if (@file_put_contents($path, $json, LOCK_EX) !== false) {
        return true;
    }
    return @file_put_contents($path, $json) !== false;
}

function default_settings()
{
    return array(
        'app_name' => 'MarkoKING Live Tv',
        'version' => '4.0',
        'app_version' => '2.0.1',
        'apk_url' => 'https://github.com/AsgharMengal/MarkoKing-Free-Tv/releases/download/v2.0.1-4/MarkoKING-LiveTV-v2.0.1.apk',
        'update_url' => 'https://github.com/AsgharMengal/MarkoKing-Free-Tv/releases/tag/v2.0.1-4',
        'message' => 'MarkoKING Live Tv v2.0.1 with Fast-Play & Auto Failover is live!',
        'force_update' => false,
        'maintenance_mode' => false,
        'maintenance_message' => 'Server maintenance in progress. Channels will be back shortly.',
        'theme' => 'midnight',
        'default_quality' => 'auto',
        'whatsapp_url' => 'https://whatsapp.com/channel/0029VbBJZvC5Ui2OhMKedO3m',
        'ticker_text' => 'Welcome to MarkoKING Live Tv · Watch Live Sports, News & Entertainment in Full HD',
        'welcome_title' => 'Welcome to MarkoKING Live Tv',
        'welcome_message' => 'Fast-Play Live Sports, News & Dramas on Web, Mobile & PC.',
        'sponsor_banner_text' => '',
        'sponsor_banner_link' => '',
        'auto_sync_sec' => 30,
        'admin_pass_hash' => password_hash('markoking2026', PASSWORD_DEFAULT),
        'api_admin_key' => 'markoking-admin-2026',
        'token_secret' => md5(__FILE__ . 'markoking_secret_key_2026')
    );
}

function bootstrap_storage()
{
    if (!file_exists(SETTINGS_FILE)) {
        write_json_file(SETTINGS_FILE, default_settings());
    }
    if (!file_exists(CHANNELS_FILE)) {
        if (LEGACY_CHANNELS_FILE !== CHANNELS_FILE && file_exists(LEGACY_CHANNELS_FILE)) {
            write_json_file(CHANNELS_FILE, read_json_file(LEGACY_CHANNELS_FILE, array()));
        } else {
            write_json_file(CHANNELS_FILE, array());
        }
    }
    if (!file_exists(USERS_FILE)) {
        $legacyUsers = (LEGACY_USERS_FILE !== USERS_FILE && file_exists(LEGACY_USERS_FILE))
            ? read_json_file(LEGACY_USERS_FILE, array())
            : array();
        write_json_file(USERS_FILE, $legacyUsers);
    }
    if (!file_exists(POPUPS_FILE)) {
        $legacyPopups = (LEGACY_POPUPS_FILE !== POPUPS_FILE && file_exists(LEGACY_POPUPS_FILE))
            ? read_json_file(LEGACY_POPUPS_FILE, array())
            : array();
        write_json_file(POPUPS_FILE, $legacyPopups);
    }
    if (!file_exists(CHATS_FILE)) {
        $legacyChats = (LEGACY_CHATS_FILE !== CHATS_FILE && file_exists(LEGACY_CHATS_FILE))
            ? read_json_file(LEGACY_CHATS_FILE, array())
            : array();
        write_json_file(CHATS_FILE, $legacyChats);
    }
}

bootstrap_storage();

function get_settings()
{
    return array_merge(default_settings(), read_json_file(SETTINGS_FILE, array()));
}

function json_response($payload, $code = 200)
{
    http_response_code((int)$code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function get_input()
{
    $raw = @file_get_contents('php://input');
    $json = array();
    if (is_string($raw) && trim($raw) !== '' && strpos(trim($raw), '{') === 0) {
        $decoded = json_decode($raw, true);
        if (is_array($decoded)) {
            $json = $decoded;
        }
    }
    $merged = array_merge($_GET, $_POST, $json);
    // Decode WAF-safe base64 payload used on free hosting (avoids ModSecurity 403 on URLs)
    if (!empty($merged['payload_b64'])) {
        $decodedB64 = @base64_decode((string)$merged['payload_b64'], true);
        if ($decodedB64 !== false) {
            $b64Json = json_decode($decodedB64, true);
            if (is_array($b64Json)) {
                $merged = array_merge($merged, $b64Json);
            }
        }
    }
    return $merged;
}

function create_admin_token($settings)
{
    $exp = time() + 86400 * 7; // 7 days
    $sig = hash_hmac('sha256', (string)$exp, (string)$settings['token_secret']);
    return $exp . '.' . $sig;
}

function verify_admin_token($token, $settings)
{
    if (!is_string($token) || strpos($token, '.') === false) {
        return false;
    }
    $parts = explode('.', $token, 2);
    if (count($parts) !== 2) {
        return false;
    }
    $exp = (int)$parts[0];
    if ($exp < time()) {
        return false;
    }
    $expected = hash_hmac('sha256', (string)$exp, (string)$settings['token_secret']);
    return hash_equals($expected, (string)$parts[1]);
}

function is_admin_authenticated($input)
{
    if (!empty($_SESSION['markoking_admin']) && $_SESSION['markoking_admin'] === true) {
        return true;
    }
    $settings = get_settings();
    $token = !empty($_SERVER['HTTP_X_ADMIN_TOKEN']) ? $_SERVER['HTTP_X_ADMIN_TOKEN'] : (!empty($input['admin_token']) ? $input['admin_token'] : '');
    if ($token !== '' && verify_admin_token((string)$token, $settings)) {
        return true;
    }
    $providedKey = !empty($_SERVER['HTTP_X_ADMIN_KEY']) ? $_SERVER['HTTP_X_ADMIN_KEY'] : (!empty($input['admin_key']) ? $input['admin_key'] : '');
    if ($providedKey !== '' && !empty($settings['api_admin_key']) && hash_equals((string)$settings['api_admin_key'], (string)$providedKey)) {
        return true;
    }
    return false;
}

function require_admin($input)
{
    if (!is_admin_authenticated($input)) {
        json_response(array('error' => 'Unauthorized admin session. Please sign in again.'), 401);
    }
}

function probe_stream_url($url)
{
    $url = trim((string)$url);
    if ($url === '' || !preg_match('#^https?://#i', $url)) {
        return array('status' => 'offline', 'code' => 0);
    }

    if (function_exists('curl_init')) {
        $ch = @curl_init($url);
        if ($ch) {
            @curl_setopt_array($ch, array(
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_FOLLOWLOCATION => true,
                CURLOPT_MAXREDIRS => 4,
                CURLOPT_CONNECTTIMEOUT => 4,
                CURLOPT_TIMEOUT => 6,
                CURLOPT_SSL_VERIFYPEER => false,
                CURLOPT_RANGE => '0-1023',
                CURLOPT_USERAGENT => 'Mozilla/5.0 (Linux; Android 14; MarkoKING Live Tv) AppleWebKit/537.36',
                CURLOPT_HTTPHEADER => array('Accept: application/vnd.apple.mpegurl, application/x-mpegURL, */*')
            ));
            $body = (string)@curl_exec($ch);
            $code = (int)@curl_getinfo($ch, CURLINFO_HTTP_CODE);
            $ct = (string)@curl_getinfo($ch, CURLINFO_CONTENT_TYPE);
            @curl_close($ch);

            if ($code >= 200 && $code < 300) {
                $ok = strpos($body, '#EXTM3U') !== false
                    || stripos($ct, 'mpegurl') !== false
                    || stripos($ct, 'video') !== false
                    || stripos($ct, 'octet-stream') !== false
                    || stripos($ct, 'mp2t') !== false;
                return array('status' => $ok ? 'online' : 'offline', 'code' => $code);
            }
            if ($code === 403) {
                return array('status' => 'geo_blocked', 'code' => 403);
            }
            if ($code > 0) {
                return array('status' => 'offline', 'code' => $code);
            }
        }
    }

    if (ini_get('allow_url_fopen')) {
        $ctx = stream_context_create(array(
            'http' => array(
                'method' => 'GET',
                'timeout' => 5,
                'header' => "User-Agent: Mozilla/5.0\r\nAccept: */*\r\n"
            )
        ));
        $chunk = @file_get_contents($url, false, $ctx, 0, 1024);
        if ($chunk !== false && (strpos($chunk, '#EXTM3U') !== false || strlen($chunk) > 0)) {
            return array('status' => 'online', 'code' => 200);
        }
    }

    return array('status' => 'unknown', 'code' => 0);
}

function get_client_ip()
{
    $keys = array('HTTP_CF_CONNECTING_IP', 'HTTP_X_FORWARDED_FOR', 'HTTP_X_REAL_IP', 'HTTP_CLIENT_IP', 'REMOTE_ADDR');
    foreach ($keys as $k) {
        if (!empty($_SERVER[$k])) {
            $raw = (string)$_SERVER[$k];
            $parts = explode(',', $raw);
            $ip = trim($parts[0]);
            if (filter_var($ip, FILTER_VALIDATE_IP)) {
                return $ip;
            }
        }
    }
    return isset($_SERVER['REMOTE_ADDR']) ? (string)$_SERVER['REMOTE_ADDR'] : '0.0.0.0';
}

function detect_device_type($explicitPlatform = '')
{
    $p = strtolower(trim((string)$explicitPlatform));
    if (strpos($p, 'android') !== false || strpos($p, 'mobile') !== false || strpos($p, 'app') !== false) {
        return 'Mobile';
    }
    if (strpos($p, 'pc') !== false || strpos($p, 'desktop') !== false) {
        return 'PC';
    }
    $ua = strtolower(isset($_SERVER['HTTP_USER_AGENT']) ? (string)$_SERVER['HTTP_USER_AGENT'] : '');
    if (preg_match('/android|iphone|ipad|ipod|mobile|blackberry|opera mini|iemobile/i', $ua)) {
        return 'Mobile';
    }
    return 'PC';
}

function save_channels_all($channels)
{
    $list = array_values(is_array($channels) ? $channels : array());
    write_json_file(CHANNELS_FILE, $list);
    if (LEGACY_CHANNELS_FILE !== CHANNELS_FILE && file_exists(LEGACY_CHANNELS_FILE) && is_writable(LEGACY_CHANNELS_FILE)) {
        write_json_file(LEGACY_CHANNELS_FILE, $list);
    }
}

function sort_users_by_watch($users)
{
    $list = array_values($users);
    usort($list, function ($a, $b) {
        $wa = isset($a['watch_seconds']) ? (int)$a['watch_seconds'] : 0;
        $wb = isset($b['watch_seconds']) ? (int)$b['watch_seconds'] : 0;
        if ($wb !== $wa) {
            return ($wb > $wa) ? 1 : -1;
        }
        $la = isset($a['last_seen']) ? (string)$a['last_seen'] : '';
        $lb = isset($b['last_seen']) ? (string)$b['last_seen'] : '';
        return strcmp($lb, $la);
    });
    return $list;
}

$input = get_input();
$action = trim((string)(isset($input['action']) ? $input['action'] : ''));
$method = isset($_SERVER['REQUEST_METHOD']) ? $_SERVER['REQUEST_METHOD'] : 'GET';

// ============================================================================
// 1. PUBLIC & MOBILE/WEB APP ENDPOINTS
// ============================================================================

if ($action === 'get_channels') {
    $channels = read_json_file(CHANNELS_FILE, array());
    if (isset($channels['channels']) && is_array($channels['channels'])) {
        $channels = $channels['channels'];
    }
    if (empty($channels) && LEGACY_CHANNELS_FILE !== CHANNELS_FILE && file_exists(LEGACY_CHANNELS_FILE)) {
        $legacy = read_json_file(LEGACY_CHANNELS_FILE, array());
        if (isset($legacy['channels']) && is_array($legacy['channels'])) {
            $legacy = $legacy['channels'];
        }
        if (!empty($legacy)) {
            $channels = $legacy;
            write_json_file(CHANNELS_FILE, array_values($channels));
        }
    }
    json_response(array_values(is_array($channels) ? $channels : array()));
}

if ($action === 'check_version') {
    $s = get_settings();
    json_response(array(
        'version' => (string)$s['version'],
        'app_version' => (string)$s['app_version'],
        'apk_url' => (string)$s['apk_url'],
        'update_url' => (string)$s['update_url'],
        'download_url' => (string)$s['apk_url'],
        'message' => (string)$s['message'],
        'force_update' => (bool)$s['force_update'],
        'app_name' => (string)$s['app_name'],
        'theme' => (string)$s['theme'],
        'maintenance_mode' => (bool)$s['maintenance_mode'],
        'maintenance_message' => (string)$s['maintenance_message'],
        'whatsapp_url' => (string)$s['whatsapp_url'],
        'ticker_text' => (string)$s['ticker_text'],
        'welcome_title' => (string)$s['welcome_title'],
        'welcome_message' => (string)$s['welcome_message'],
        'sponsor_banner_text' => (string)$s['sponsor_banner_text'],
        'sponsor_banner_link' => (string)$s['sponsor_banner_link'],
        'default_quality' => (string)$s['default_quality'],
        'auto_sync_sec' => (int)$s['auto_sync_sec']
    ));
}

if ($action === 'whoami') {
    $ip = get_client_ip();
    $device = detect_device_type(isset($input['platform']) ? $input['platform'] : '');
    $uid = preg_replace('/[^a-zA-Z0-9_-]/', '', (string)(isset($input['userid']) ? $input['userid'] : ''));
    $existing = null;
    if ($uid !== '') {
        $users = read_json_file(USERS_FILE, array());
        if (isset($users[$uid])) {
            $existing = $users[$uid];
        }
    }
    json_response(array(
        'ip' => $ip,
        'device' => $device,
        'server_time' => date('Y-m-d H:i:s'),
        'user' => $existing
    ));
}

if ($action === '' && $method === 'GET') {
    $users = read_json_file(USERS_FILE, array());
    json_response(array(
        'total_users' => count($users),
        'ip' => get_client_ip(),
        'status' => 'ok'
    ));
}

if (($action === 'register_user' || ($action === '' && $method === 'POST')) && !empty($input['userid'])) {
    $users = read_json_file(USERS_FILE, array());
    $uid = preg_replace('/[^a-zA-Z0-9_-]/', '', (string)$input['userid']);
    $uname = trim(strip_tags((string)(isset($input['username']) ? $input['username'] : 'Guest')));
    $wa = trim(strip_tags((string)(isset($input['wa']) ? $input['wa'] : '')));
    $platform = trim(strip_tags((string)(isset($input['platform']) ? $input['platform'] : 'app')));
    $ip = get_client_ip();
    $device = detect_device_type($platform);
    $ua = substr(trim(strip_tags((string)(isset($_SERVER['HTTP_USER_AGENT']) ? $_SERVER['HTTP_USER_AGENT'] : ''))), 0, 140);

    if ($uid !== '') {
        $prev = isset($users[$uid]) && is_array($users[$uid]) ? $users[$uid] : array();
        $record = array(
            'userid' => $uid,
            'username' => $uname !== '' ? $uname : (isset($prev['username']) ? $prev['username'] : 'Guest'),
            'wa' => $wa !== '' ? $wa : (isset($prev['wa']) ? $prev['wa'] : ''),
            'platform' => $platform !== '' ? $platform : (isset($prev['platform']) ? $prev['platform'] : 'web'),
            'device_type' => $device,
            'ip_address' => $ip,
            'first_ip' => isset($prev['first_ip']) && $prev['first_ip'] !== '' ? $prev['first_ip'] : $ip,
            'user_agent' => $ua,
            'watch_seconds' => isset($prev['watch_seconds']) ? (int)$prev['watch_seconds'] : 0,
            'last_channel' => isset($prev['last_channel']) ? $prev['last_channel'] : '',
            'created_at' => isset($prev['created_at']) && $prev['created_at'] !== '' ? $prev['created_at'] : date('Y-m-d H:i:s'),
            'last_seen' => date('Y-m-d H:i:s')
        );
        $users[$uid] = $record;
        write_json_file(USERS_FILE, $users);
        json_response(array(
            'total_users' => count($users),
            'status' => 'registered',
            'ip' => $ip,
            'device' => $device,
            'user' => $record
        ));
    }
    json_response(array(
        'total_users' => count($users),
        'status' => 'registered',
        'ip' => $ip
    ));
}

if ($action === 'track_watch') {
    $uid = preg_replace('/[^a-zA-Z0-9_-]/', '', (string)(isset($input['userid']) ? $input['userid'] : ''));
    $sec = isset($input['seconds']) ? (int)$input['seconds'] : 15;
    $sec = max(1, min(120, $sec));
    if ($uid === '') {
        json_response(array('error' => 'userid required'), 400);
    }
    $users = read_json_file(USERS_FILE, array());
    $ip = get_client_ip();
    $platform = trim(strip_tags((string)(isset($input['platform']) ? $input['platform'] : 'web')));
    $device = detect_device_type($platform);
    $uname = trim(strip_tags((string)(isset($input['username']) ? $input['username'] : '')));
    $chName = trim(strip_tags((string)(isset($input['channel_name']) ? $input['channel_name'] : '')));

    $prev = isset($users[$uid]) && is_array($users[$uid]) ? $users[$uid] : array();
    $newWatch = (isset($prev['watch_seconds']) ? (int)$prev['watch_seconds'] : 0) + $sec;
    $users[$uid] = array(
        'userid' => $uid,
        'username' => $uname !== '' ? $uname : (isset($prev['username']) ? $prev['username'] : 'Guest'),
        'wa' => isset($prev['wa']) ? $prev['wa'] : '',
        'platform' => $platform !== '' ? $platform : (isset($prev['platform']) ? $prev['platform'] : 'web'),
        'device_type' => $device,
        'ip_address' => $ip,
        'first_ip' => isset($prev['first_ip']) && $prev['first_ip'] !== '' ? $prev['first_ip'] : $ip,
        'user_agent' => isset($prev['user_agent']) ? $prev['user_agent'] : '',
        'watch_seconds' => $newWatch,
        'last_channel' => $chName !== '' ? $chName : (isset($prev['last_channel']) ? $prev['last_channel'] : ''),
        'created_at' => isset($prev['created_at']) && $prev['created_at'] !== '' ? $prev['created_at'] : date('Y-m-d H:i:s'),
        'last_seen' => date('Y-m-d H:i:s')
    );
    write_json_file(USERS_FILE, $users);
    json_response(array(
        'status' => 'ok',
        'watch_seconds' => $newWatch,
        'ip' => $ip
    ));
}

if ($action === 'check_popups') {
    $uid = (string)(isset($input['userid']) ? $input['userid'] : '');
    $popups = read_json_file(POPUPS_FILE, array());
    $active = array();
    foreach ($popups as $p) {
        $target = (string)(isset($p['target']) ? $p['target'] : 'all');
        $readBy = (isset($p['read_by']) && is_array($p['read_by'])) ? $p['read_by'] : array();
        if (($target === 'all' || $target === $uid) && ($uid === '' || !in_array($uid, $readBy, true))) {
            $active[] = $p;
        }
    }
    json_response(array('popups' => array_values($active)));
}

if ($action === 'mark_read') {
    $uid = (string)(isset($input['userid']) ? $input['userid'] : '');
    $pid = (string)(isset($input['id']) ? $input['id'] : '');
    if ($uid !== '' && $pid !== '') {
        $popups = read_json_file(POPUPS_FILE, array());
        foreach ($popups as &$p) {
            if ((string)(isset($p['id']) ? $p['id'] : '') === $pid) {
                $readBy = (isset($p['read_by']) && is_array($p['read_by'])) ? $p['read_by'] : array();
                if (!in_array($uid, $readBy, true)) {
                    $readBy[] = $uid;
                    $p['read_by'] = $readBy;
                }
            }
        }
        unset($p);
        write_json_file(POPUPS_FILE, $popups);
    }
    json_response(array('status' => 'ok'));
}

if ($action === 'get_chat') {
    $uid = (string)(isset($input['userid']) ? $input['userid'] : '');
    $allChats = read_json_file(CHATS_FILE, array());
    $userChats = array();
    foreach ($allChats as $c) {
        if ((string)(isset($c['userid']) ? $c['userid'] : '') === $uid) {
            $userChats[] = $c;
        }
    }
    json_response(array('chats' => array_values($userChats)));
}

if ($action === 'send_chat') {
    $uid = preg_replace('/[^a-zA-Z0-9_-]/', '', (string)(isset($input['userid']) ? $input['userid'] : '000000'));
    $uname = trim(strip_tags((string)(isset($input['username']) ? $input['username'] : 'Guest')));
    $wa = trim(strip_tags((string)(isset($input['wa']) ? $input['wa'] : '')));
    $msg = trim(strip_tags((string)(isset($input['msg']) ? $input['msg'] : '')));
    if ($msg === '') {
        json_response(array('error' => 'Empty message'), 400);
    }
    $allChats = read_json_file(CHATS_FILE, array());
    $allChats[] = array(
        'id' => uniqid('msg_', true),
        'userid' => $uid,
        'username' => $uname !== '' ? $uname : 'Guest',
        'wa' => $wa,
        'msg' => $msg,
        'from_admin' => false,
        'created_at' => date('Y-m-d H:i:s')
    );
    write_json_file(CHATS_FILE, array_slice($allChats, -500));
    json_response(array('status' => 'ok'));
}

if ($action === 'probe_channel') {
    $url = (string)(isset($input['url']) ? $input['url'] : '');
    json_response(probe_stream_url($url));
}

// ============================================================================
// 2. ADMIN CONTROL ENDPOINTS (Stateless Token + Base64 WAF Bypass)
// ============================================================================

if ($action === 'admin_login') {
    $pass = (string)(isset($input['password']) ? $input['password'] : '');
    $settings = get_settings();
    $hash = (string)(isset($settings['admin_pass_hash']) ? $settings['admin_pass_hash'] : '');
    if ($pass !== '' && ($hash !== '' ? password_verify($pass, $hash) : $pass === 'markoking2026')) {
        $_SESSION['markoking_admin'] = true;
        json_response(array(
            'status' => 'ok',
            'admin_token' => create_admin_token($settings),
            'api_admin_key' => $settings['api_admin_key']
        ));
    }
    json_response(array('error' => 'Invalid password'), 401);
}

if ($action === 'admin_logout') {
    $_SESSION['markoking_admin'] = false;
    @session_destroy();
    json_response(array('status' => 'ok'));
}

if ($action === 'admin_overview') {
    require_admin($input);
    $settings = get_settings();
    unset($settings['admin_pass_hash'], $settings['token_secret']);
    $channels = read_json_file(CHANNELS_FILE, array());
    $users = read_json_file(USERS_FILE, array());
    $popups = read_json_file(POPUPS_FILE, array());
    $chats = read_json_file(CHATS_FILE, array());
    $sortedUsers = sort_users_by_watch($users);
    json_response(array(
        'settings' => $settings,
        'channels' => array_values($channels),
        'users' => $sortedUsers,
        'popups' => array_values($popups),
        'chats' => array_values($chats),
        'diagnostics' => array(
            'php_version' => PHP_VERSION,
            'storage_dir' => STORAGE_DIR,
            'storage_writable' => is_writable(STORAGE_DIR),
            'curl_enabled' => function_exists('curl_init'),
            'fopen_enabled' => (bool)ini_get('allow_url_fopen')
        )
    ));
}

if ($action === 'admin_save_channel') {
    require_admin($input);
    $channels = read_json_file(CHANNELS_FILE, array());
    $id = preg_replace('/[^a-zA-Z0-9_-]/', '', (string)(isset($input['id']) ? $input['id'] : ''));
    $netRaw = isset($input['network']) ? $input['network'] : 'jazz_tv';
    $network = ($netRaw === 'zong_tv') ? 'zong_tv' : 'jazz_tv';
    $name = trim((string)(isset($input['name']) ? $input['name'] : ''));
    if ($name === '') {
        json_response(array('error' => 'Channel name required'), 400);
    }
    if ($id === '') {
        $id = 'ch_' . substr(md5($name . microtime(true)), 0, 8);
    }
    $record = array(
        'id' => $id,
        'name' => $name,
        'network' => $network,
        'main_category' => strtolower(trim((string)(isset($input['main_category']) ? $input['main_category'] : 'others'))),
        'logo' => trim((string)(isset($input['logo']) ? $input['logo'] : '')),
        'base_link' => trim((string)(isset($input['base_link']) ? $input['base_link'] : '')),
        'main_link' => trim((string)(isset($input['main_link']) ? $input['main_link'] : '')),
        'fast_link' => trim((string)(isset($input['fast_link']) ? $input['fast_link'] : ''))
    );

    $found = false;
    foreach ($channels as $idx => $ch) {
        if ((isset($ch['id']) ? $ch['id'] : '') === $id && (isset($ch['network']) ? $ch['network'] : '') === $network) {
            $channels[$idx] = $record;
            $found = true;
            break;
        }
    }
    if (!$found) {
        array_unshift($channels, $record);
    }
    save_channels_all($channels);

    $settings = get_settings();
    $settings['version'] = (string)round(((float)$settings['version']) + 0.01, 2);
    write_json_file(SETTINGS_FILE, $settings);

    json_response(array('status' => 'saved', 'channel' => $record, 'version' => $settings['version']));
}

if ($action === 'admin_delete_channel') {
    require_admin($input);
    $id = (string)(isset($input['id']) ? $input['id'] : '');
    $network = (string)(isset($input['network']) ? $input['network'] : '');
    $channels = read_json_file(CHANNELS_FILE, array());
    $filtered = array();
    foreach ($channels as $ch) {
        $cid = isset($ch['id']) ? $ch['id'] : '';
        $cnet = isset($ch['network']) ? $ch['network'] : '';
        if ($network !== '') {
            if (!($cid === $id && $cnet === $network)) {
                $filtered[] = $ch;
            }
        } elseif ($cid !== $id) {
            $filtered[] = $ch;
        }
    }
    save_channels_all($filtered);
    $settings = get_settings();
    $settings['version'] = (string)round(((float)$settings['version']) + 0.01, 2);
    write_json_file(SETTINGS_FILE, $settings);
    json_response(array('status' => 'deleted', 'total' => count($filtered)));
}

if ($action === 'admin_bulk_import') {
    require_admin($input);
    $items = isset($input['channels']) ? $input['channels'] : array();
    if (!is_array($items)) {
        json_response(array('error' => 'Invalid channels array'), 400);
    }
    save_channels_all($items);
    $settings = get_settings();
    $settings['version'] = (string)round(((float)$settings['version']) + 0.1, 2);
    write_json_file(SETTINGS_FILE, $settings);
    json_response(array('status' => 'imported', 'count' => count($items)));
}

if ($action === 'admin_save_settings') {
    require_admin($input);
    $settings = get_settings();
    $allowedKeys = array(
        'app_name', 'version', 'app_version', 'apk_url', 'update_url', 'message',
        'force_update', 'maintenance_mode', 'maintenance_message', 'theme',
        'default_quality', 'whatsapp_url', 'ticker_text', 'welcome_title',
        'welcome_message', 'sponsor_banner_text', 'sponsor_banner_link', 'auto_sync_sec'
    );
    foreach ($allowedKeys as $k) {
        if (array_key_exists($k, $input)) {
            if ($k === 'force_update' || $k === 'maintenance_mode') {
                $settings[$k] = filter_var($input[$k], FILTER_VALIDATE_BOOLEAN);
            } elseif ($k === 'auto_sync_sec') {
                $settings[$k] = max(10, (int)$input[$k]);
            } else {
                $settings[$k] = trim((string)$input[$k]);
            }
        }
    }
    write_json_file(SETTINGS_FILE, $settings);
    unset($settings['admin_pass_hash'], $settings['token_secret']);
    json_response(array('status' => 'saved', 'settings' => $settings));
}

if ($action === 'admin_send_popup') {
    require_admin($input);
    $msg = trim((string)(isset($input['msg']) ? $input['msg'] : ''));
    if ($msg === '') {
        json_response(array('error' => 'Popup message required'), 400);
    }
    $popups = read_json_file(POPUPS_FILE, array());
    $newPopup = array(
        'id' => 'pop_' . time() . '_' . rand(100, 999),
        'target' => trim((string)(isset($input['target']) ? $input['target'] : 'all')) ?: 'all',
        'msg' => $msg,
        'media_type' => trim((string)(isset($input['media_type']) ? $input['media_type'] : '')),
        'media_url' => trim((string)(isset($input['media_url']) ? $input['media_url'] : '')),
        'link' => trim((string)(isset($input['link']) ? $input['link'] : '')),
        'read_by' => array(),
        'created_at' => date('Y-m-d H:i:s')
    );
    array_unshift($popups, $newPopup);
    write_json_file(POPUPS_FILE, array_slice($popups, 0, 50));
    json_response(array('status' => 'sent', 'popup' => $newPopup));
}

if ($action === 'admin_delete_popup') {
    require_admin($input);
    $id = (string)(isset($input['id']) ? $input['id'] : '');
    $popups = read_json_file(POPUPS_FILE, array());
    $next = array();
    foreach ($popups as $p) {
        if ((string)(isset($p['id']) ? $p['id'] : '') !== $id) {
            $next[] = $p;
        }
    }
    write_json_file(POPUPS_FILE, $next);
    json_response(array('status' => 'deleted'));
}

if ($action === 'admin_reply_chat') {
    require_admin($input);
    $uid = (string)(isset($input['userid']) ? $input['userid'] : '');
    $msg = trim((string)(isset($input['msg']) ? $input['msg'] : ''));
    if ($uid === '' || $msg === '') {
        json_response(array('error' => 'User ID and reply required'), 400);
    }
    $allChats = read_json_file(CHATS_FILE, array());
    $allChats[] = array(
        'id' => uniqid('adm_', true),
        'userid' => $uid,
        'username' => 'Admin',
        'wa' => '',
        'msg' => $msg,
        'from_admin' => true,
        'created_at' => date('Y-m-d H:i:s')
    );
    write_json_file(CHATS_FILE, array_slice($allChats, -500));
    json_response(array('status' => 'replied'));
}

if ($action === 'admin_delete_user') {
    require_admin($input);
    $uid = (string)(isset($input['userid']) ? $input['userid'] : '');
    $users = read_json_file(USERS_FILE, array());
    unset($users[$uid]);
    write_json_file(USERS_FILE, $users);
    json_response(array('status' => 'deleted', 'total_users' => count($users)));
}

if ($action === 'admin_reset_watch') {
    require_admin($input);
    $uid = (string)(isset($input['userid']) ? $input['userid'] : '');
    $users = read_json_file(USERS_FILE, array());
    if (isset($users[$uid]) && is_array($users[$uid])) {
        $users[$uid]['watch_seconds'] = 0;
        write_json_file(USERS_FILE, $users);
    }
    json_response(array('status' => 'reset'));
}

if ($action === 'admin_change_password') {
    require_admin($input);
    $newPass = trim((string)(isset($input['new_password']) ? $input['new_password'] : ''));
    if (strlen($newPass) < 6) {
        json_response(array('error' => 'Password must be at least 6 characters'), 400);
    }
    $settings = get_settings();
    $settings['admin_pass_hash'] = password_hash($newPass, PASSWORD_DEFAULT);
    if (!empty($input['new_api_key'])) {
        $settings['api_admin_key'] = trim((string)$input['new_api_key']);
    }
    write_json_file(SETTINGS_FILE, $settings);
    json_response(array('status' => 'updated', 'admin_token' => create_admin_token($settings)));
}

json_response(array('error' => 'Unknown API action'), 404);
