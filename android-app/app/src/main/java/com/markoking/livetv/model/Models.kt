package com.markoking.livetv.model

import com.google.gson.annotations.SerializedName

data class RawChannel(
    @SerializedName("id") val id: String = "",
    @SerializedName("name") val name: String = "",
    @SerializedName("network") val network: String = "jazz_tv",
    @SerializedName("main_category") val mainCategory: String = "others",
    @SerializedName("logo") val logo: String = "",
    @SerializedName("base_link") val baseLink: String? = null,
    @SerializedName("main_link") val mainLink: String? = null,
    @SerializedName("fast_link") val fastLink: String? = null
) {
    fun buildQualityLinks(): LinkedHashMap<String, String> {
        val links = LinkedHashMap<String, String>()
        val b = baseLink?.trim().orEmpty()
        val m = mainLink?.trim().orEmpty()
        val f = fastLink?.trim().orEmpty()

        if (b.isNotEmpty() || m.isNotEmpty()) {
            if (b.isNotEmpty() && !b.endsWith(".m3u8", ignoreCase = true)) {
                links["High (HD)"] = "${b}H/chunks.m3u8"
                links["Normal"] = "${b}M/chunks.m3u8"
                links["Low"] = "${b}L/chunks.m3u8"
            } else {
                val mainUrl = m.ifEmpty { b }
                links["High (HD)"] = mainUrl
                links["Normal"] = mainUrl
            }
        }
        if (f.isNotEmpty()) {
            links["Fast"] = f
        }
        return links
    }

    fun getBestStreamUrl(preferredQuality: String = "Auto"): String? {
        val links = buildQualityLinks()
        if (links.isEmpty()) return null
        if (preferredQuality != "Auto" && links.containsKey(preferredQuality)) {
            return links[preferredQuality]
        }
        return links["High (HD)"] ?: links["Normal"] ?: links["Fast"] ?: links.values.firstOrNull()
    }

    /**
     * Network-aware Auto Quality:
     * - >= 220 KB/s (~1.8+ Mbps): Full HD (High H)
     * - 90..219 KB/s (~720 kbps..1.7 Mbps): Smooth Normal (M)
     * - < 90 KB/s (< 720 kbps): Data-Saver Smooth Low (L)
     */
    fun getAutoUrlForSpeed(bytesPerSec: Long): Pair<String?, String> {
        val links = buildQualityLinks()
        if (links.isEmpty()) return null to "Auto"
        val kbPerSec = bytesPerSec / 1024.0
        return when {
            kbPerSec <= 0.0 || kbPerSec >= 220.0 -> {
                val url = links["High (HD)"] ?: links["Fast"] ?: links.values.firstOrNull()
                url to "Full HD"
            }
            kbPerSec >= 90.0 -> {
                val url = links["Normal"] ?: links["Fast"] ?: links["High (HD)"] ?: links.values.firstOrNull()
                url to "Normal"
            }
            else -> {
                val url = links["Low"] ?: links["Normal"] ?: links["Fast"] ?: links.values.firstOrNull()
                url to "Low"
            }
        }
    }

    /**
     * Returns deduplicated (url, tierLabel) failover queue prioritized for current net speed,
     * followed by Fast backup and remaining qualities.
     */
    fun getOrderedPlayUrls(bytesPerSec: Long): List<Pair<String, String>> {
        val links = buildQualityLinks()
        if (links.isEmpty()) return emptyList()
        val seen = LinkedHashSet<String>()
        val result = mutableListOf<Pair<String, String>>()

        fun addIfNew(url: String?, label: String) {
            val clean = url?.trim().orEmpty()
            if (clean.isNotEmpty() && seen.add(clean)) {
                result.add(clean to label)
            }
        }

        val (primaryUrl, primaryTier) = getAutoUrlForSpeed(bytesPerSec)
        addIfNew(primaryUrl, primaryTier)
        addIfNew(links["Fast"], "Fast")
        addIfNew(links["Normal"], "Normal")
        addIfNew(links["High (HD)"], "Full HD")
        addIfNew(links["Low"], "Low")
        return result
    }

    fun uniqueKey(): String = "${network}_${id}"

    fun contentSignature(): String =
        listOf(network, id, name, mainCategory, logo, baseLink.orEmpty(), mainLink.orEmpty(), fastLink.orEmpty())
            .joinToString("|")
}

enum class ChannelStatus {
    CHECKING,
    ONLINE,
    OFFLINE
}

data class VersionResponse(
    @SerializedName("version") val version: String? = null,
    @SerializedName("app_version") val appVersion: String? = null,
    @SerializedName("apk_url") val apkUrl: String? = null,
    @SerializedName("update_url") val updateUrl: String? = null,
    @SerializedName("download_url") val downloadUrl: String? = null,
    @SerializedName("message") val message: String? = null,
    @SerializedName("force_update") val forceUpdate: Boolean? = null
) {
    fun resolvedDownloadUrl(): String? =
        apkUrl?.takeIf { it.isNotBlank() }
            ?: updateUrl?.takeIf { it.isNotBlank() }
            ?: downloadUrl?.takeIf { it.isNotBlank() }
}

data class UserStatsResponse(
    @SerializedName("total_users") val totalUsers: Int? = null,
    @SerializedName("status") val status: String? = null
)

data class AdminPopup(
    @SerializedName("id") val id: String = "",
    @SerializedName("target") val target: String = "all",
    @SerializedName("msg") val msg: String = "",
    @SerializedName("media_type") val mediaType: String? = null,
    @SerializedName("media_url") val mediaUrl: String? = null,
    @SerializedName("link") val link: String? = null,
    @SerializedName("created_at") val createdAt: String? = null
)

data class PopupsResponse(
    @SerializedName("popups") val popups: List<AdminPopup> = emptyList()
)

data class ChatMessage(
    @SerializedName("msg") val msg: String = "",
    @SerializedName("from_admin") val fromAdmin: Boolean = false,
    @SerializedName("created_at") val createdAt: String? = null
)

data class ChatHistoryResponse(
    @SerializedName("chats") val chats: List<ChatMessage> = emptyList()
)

data class SavedNotification(
    val id: String,
    val title: String,
    val message: String,
    val link: String?,
    val timestamp: Long,
    var isRead: Boolean = false
)
