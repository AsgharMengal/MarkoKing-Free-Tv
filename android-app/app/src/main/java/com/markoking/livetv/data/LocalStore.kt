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
        private const val KEY_TOTAL_USERS = "total_users"
        private const val KEY_RECENT_ORDER = "recent_channel_order"
        private const val KEY_SEEN_POPUPS = "seen_popup_ids"
        private const val KEY_NOTIFICATIONS = "saved_notifications"
        private const val KEY_AES_COOKIE = "infinity_test_cookie"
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

    fun getSavedVersion(): String = prefs.getString(KEY_VERSION, "1.0") ?: "1.0"

    fun saveNetwork(network: String) {
        prefs.edit().putString(KEY_NETWORK, network).apply()
    }

    fun getNetwork(): String = prefs.getString(KEY_NETWORK, "jazz_tv") ?: "jazz_tv"

    fun saveUser(userId: String, username: String) {
        prefs.edit()
            .putString(KEY_USER_ID, userId)
            .putString(KEY_USERNAME, username)
            .apply()
    }

    fun getUserId(): String? = prefs.getString(KEY_USER_ID, null)

    fun getUsername(): String? = prefs.getString(KEY_USERNAME, null)

    fun saveTotalUsers(count: Int) {
        prefs.edit().putInt(KEY_TOTAL_USERS, count).apply()
    }

    fun getTotalUsers(): Int = prefs.getInt(KEY_TOTAL_USERS, 0)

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
