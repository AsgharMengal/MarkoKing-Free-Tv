package com.markoking.livetv.data

import android.content.Context
import com.google.gson.Gson
import com.google.gson.reflect.TypeToken
import com.markoking.livetv.model.RawChannel
import com.markoking.livetv.model.SavedNotification

class LocalStore(context: Context) {

    private val prefs = context.getSharedPreferences("markoking_native_prefs", Context.MODE_PRIVATE)
    private val gson = Gson()

    companion object {
        private const val KEY_CHANNELS_JSON = "channels_json"
        private const val KEY_LAST_SYNC = "last_sync_ms"
        private const val KEY_VERSION = "app_data_version"
        private const val KEY_NETWORK = "selected_network"
        private const val KEY_USER_ID = "markoking_userid"
        private const val KEY_USERNAME = "markoking_username"
        private const val KEY_USER_WA = "markoking_user_wa"
        private const val KEY_TOTAL_USERS = "total_users"
        private const val KEY_RECENT_ORDER = "recent_channel_order"
        private const val KEY_SEEN_POPUPS = "seen_popup_ids"
        private const val KEY_NOTIFICATIONS = "saved_notifications"
        private const val KEY_AES_COOKIE = "infinity_test_cookie"
        private const val KEY_WATCH_SECONDS = "markoking_watch_seconds"
        private const val KEY_CHANNEL_HISTORY = "markoking_channel_history"
        private const val KEY_LAST_CHANNEL_ID = "markoking_last_channel_id"
        private const val KEY_LAST_SEEN_CHAT_ID = "markoking_last_seen_chat_id"
        private const val KEY_LATEST_ADMIN_CHAT_ID = "markoking_latest_admin_chat_id"
        private const val KEY_TICKER_TEXT = "markoking_ticker_text"

        const val DEFAULT_TICKER =
            "Welcome to MarkoKING Live TV! Watch Free Live Sports, News, Dramas & Islamic Channels on Jazz & Zong."

        fun formatWatchDuration(seconds: Long): String {
            val s = seconds.coerceAtLeast(0L)
            val h = s / 3600L
            val m = (s % 3600L) / 60L
            val r = s % 60L
            return when {
                h > 0L -> String.format("%dh %02dm %02ds", h, m, r)
                m > 0L -> String.format("%02dm %02ds", m, r)
                else -> String.format("%02ds", r)
            }
        }
    }

    fun saveChannels(channels: List<RawChannel>) {
        prefs.edit()
            .putString(KEY_CHANNELS_JSON, gson.toJson(channels))
            .putLong(KEY_LAST_SYNC, System.currentTimeMillis())
            .apply()
    }

    fun getSavedChannels(): List<RawChannel> {
        val json = prefs.getString(KEY_CHANNELS_JSON, null) ?: return emptyList()
        return try {
            val type = object : TypeToken<List<RawChannel>>() {}.type
            gson.fromJson<List<RawChannel>>(json, type) ?: emptyList()
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun getLastSyncTime(): Long = prefs.getLong(KEY_LAST_SYNC, 0L)

    fun saveVersion(version: String) {
        prefs.edit().putString(KEY_VERSION, version).apply()
    }

    fun getSavedVersion(): String = prefs.getString(KEY_VERSION, "7.1") ?: "7.1"

    fun saveNetwork(network: String) {
        prefs.edit().putString(KEY_NETWORK, network).apply()
    }

    fun getNetwork(): String = prefs.getString(KEY_NETWORK, "jazz_tv") ?: "jazz_tv"

    fun saveUser(userId: String, username: String, whatsapp: String = getUserWhatsapp()) {
        prefs.edit()
            .putString(KEY_USER_ID, userId)
            .putString(KEY_USERNAME, username)
            .putString(KEY_USER_WA, whatsapp)
            .apply()
    }

    fun getUserId(): String? = prefs.getString(KEY_USER_ID, null)

    fun getUsername(): String? = prefs.getString(KEY_USERNAME, null)

    fun saveUserWhatsapp(wa: String) {
        prefs.edit().putString(KEY_USER_WA, wa).apply()
    }

    fun getUserWhatsapp(): String = prefs.getString(KEY_USER_WA, "") ?: ""

    fun saveTotalUsers(count: Int) {
        prefs.edit().putInt(KEY_TOTAL_USERS, count).apply()
    }

    fun getTotalUsers(): Int = prefs.getInt(KEY_TOTAL_USERS, 0)

    fun saveWatchSeconds(seconds: Long) {
        prefs.edit().putLong(KEY_WATCH_SECONDS, seconds.coerceAtLeast(0L)).apply()
    }

    fun getWatchSeconds(): Long = prefs.getLong(KEY_WATCH_SECONDS, 0L)

    fun saveChannelHistory(map: Map<String, Long>) {
        prefs.edit().putString(KEY_CHANNEL_HISTORY, gson.toJson(map)).apply()
    }

    fun getChannelHistory(): MutableMap<String, Long> {
        val json = prefs.getString(KEY_CHANNEL_HISTORY, null) ?: return LinkedHashMap()
        return try {
            val type = object : TypeToken<LinkedHashMap<String, Long>>() {}.type
            gson.fromJson<LinkedHashMap<String, Long>>(json, type) ?: LinkedHashMap()
        } catch (_: Exception) {
            LinkedHashMap()
        }
    }

    fun saveLastChannelId(channelId: String) {
        prefs.edit().putString(KEY_LAST_CHANNEL_ID, channelId).apply()
    }

    fun getLastChannelId(): String? = prefs.getString(KEY_LAST_CHANNEL_ID, null)

    fun saveLastSeenAdminChatId(id: Long) {
        prefs.edit().putLong(KEY_LAST_SEEN_CHAT_ID, id).apply()
    }

    fun getLastSeenAdminChatId(): Long = prefs.getLong(KEY_LAST_SEEN_CHAT_ID, 0L)

    fun saveLatestAdminChatId(id: Long) {
        prefs.edit().putLong(KEY_LATEST_ADMIN_CHAT_ID, id).apply()
    }

    fun getLatestAdminChatId(): Long = prefs.getLong(KEY_LATEST_ADMIN_CHAT_ID, 0L)

    fun hasUnreadAdminChat(): Boolean {
        val latest = getLatestAdminChatId()
        return latest > 0L && latest > getLastSeenAdminChatId()
    }

    fun saveTickerText(text: String) {
        if (text.isNotBlank()) {
            prefs.edit().putString(KEY_TICKER_TEXT, text.trim()).apply()
        }
    }

    fun getTickerText(): String = prefs.getString(KEY_TICKER_TEXT, DEFAULT_TICKER) ?: DEFAULT_TICKER

    fun recordRecentChannel(channelId: String) {
        val current = getRecentChannelOrder().toMutableList()
        current.remove(channelId)
        current.add(0, channelId)
        val trimmed = current.take(40)
        prefs.edit().putString(KEY_RECENT_ORDER, gson.toJson(trimmed)).apply()
    }

    fun getRecentChannelOrder(): List<String> {
        val json = prefs.getString(KEY_RECENT_ORDER, null) ?: return emptyList()
        return try {
            val type = object : TypeToken<List<String>>() {}.type
            gson.fromJson<List<String>>(json, type) ?: emptyList()
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun isPopupSeen(popupId: String): Boolean {
        val seen = prefs.getStringSet(KEY_SEEN_POPUPS, emptySet()) ?: emptySet()
        return popupId in seen
    }

    fun markPopupSeen(popupId: String) {
        val current = (prefs.getStringSet(KEY_SEEN_POPUPS, emptySet()) ?: emptySet()).toMutableSet()
        current.add(popupId)
        prefs.edit().putStringSet(KEY_SEEN_POPUPS, current).apply()
    }

    fun addNotification(notification: SavedNotification) {
        val list = getNotifications().toMutableList()
        if (list.none { it.id == notification.id && notification.id.isNotEmpty() }) {
            list.add(0, notification)
            prefs.edit().putString(KEY_NOTIFICATIONS, gson.toJson(list.take(30))).apply()
        }
    }

    fun getNotifications(): List<SavedNotification> {
        val json = prefs.getString(KEY_NOTIFICATIONS, null) ?: return emptyList()
        return try {
            val type = object : TypeToken<List<SavedNotification>>() {}.type
            gson.fromJson<List<SavedNotification>>(json, type) ?: emptyList()
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun markAllNotificationsRead() {
        val list = getNotifications().map { it.copy(isRead = true) }
        prefs.edit().putString(KEY_NOTIFICATIONS, gson.toJson(list)).apply()
    }

    fun getUnreadNotificationCount(): Int = getNotifications().count { !it.isRead }

    fun saveAesCookie(cookie: String) {
        prefs.edit().putString(KEY_AES_COOKIE, cookie).apply()
    }

    fun getAesCookie(): String? = prefs.getString(KEY_AES_COOKIE, null)

    fun getFavoriteIds(): Set<String> = prefs.getStringSet("favorite_channel_ids", emptySet()) ?: emptySet()

    fun setFavoriteIds(ids: Collection<String>) {
        prefs.edit().putStringSet("favorite_channel_ids", ids.toSet()).apply()
    }

    fun toggleFavorite(channelId: String): Boolean {
        val current = getFavoriteIds().toMutableSet()
        val added = if (channelId in current) {
            current.remove(channelId)
            false
        } else {
            current.add(channelId)
            true
        }
        prefs.edit().putStringSet("favorite_channel_ids", current).apply()
        return added
    }

    fun isWelcomeHidden(): Boolean = prefs.getBoolean("hide_welcome_popup", false)

    fun setWelcomeHidden(hide: Boolean) {
        prefs.edit().putBoolean("hide_welcome_popup", hide).apply()
    }

    fun getLastNotifiedAppUpdate(): String = prefs.getString("last_notified_app_update", "") ?: ""

    fun saveLastNotifiedAppUpdate(ver: String) {
        prefs.edit().putString("last_notified_app_update", ver).apply()
    }
}
