package com.markoking.livetv.data

import android.os.Build
import com.google.gson.Gson
import com.google.gson.reflect.TypeToken
import com.markoking.livetv.model.AdminPopup
import com.markoking.livetv.model.ChatHistoryResponse
import com.markoking.livetv.model.ChatMessage
import com.markoking.livetv.model.HeartbeatResponse
import com.markoking.livetv.model.IpStatusResponse
import com.markoking.livetv.model.PopupsResponse
import com.markoking.livetv.model.RawChannel
import com.markoking.livetv.model.RegisterResponse
import com.markoking.livetv.model.UserStatsResponse
import com.markoking.livetv.model.VersionResponse
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.FormBody
import okhttp3.OkHttpClient
import okhttp3.Request
import java.net.URLEncoder
import java.util.concurrent.TimeUnit
import javax.crypto.Cipher
import javax.crypto.spec.IvParameterSpec
import javax.crypto.spec.SecretKeySpec

class MarkoApiClient(private val store: LocalStore) {

    companion object {
        const val BASE_URL = "https://markoking.free.nf"
        private const val USER_AGENT =
            "Mozilla/5.0 (Linux; Android 14; MarkoKingTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36"
    }

    private val gson = Gson()
    private val aesRegex = Regex(
        """var a=toNumbers\("([^"]+)"\),b=toNumbers\("([^"]+)"\),c=toNumbers\("([^"]+)"\)"""
    )

    val httpClient: OkHttpClient = OkHttpClient.Builder()
        .connectionPool(okhttp3.ConnectionPool(10, 5, TimeUnit.MINUTES))
        .retryOnConnectionFailure(true)
        .connectTimeout(12, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .writeTimeout(15, TimeUnit.SECONDS)
        .followRedirects(true)
        .followSslRedirects(true)
        .build()

    fun getDeviceLabel(): String {
        val model = Build.MODEL?.trim().orEmpty()
        return if (model.isNotEmpty()) "Android Mobile ($model)" else "Android Mobile"
    }

    private fun hexToBytes(hex: String): ByteArray {
        val clean = hex.trim()
        val len = clean.length
        val out = ByteArray(len / 2)
        var i = 0
        while (i < len) {
            out[i / 2] = ((Character.digit(clean[i], 16) shl 4) + Character.digit(clean[i + 1], 16)).toByte()
            i += 2
        }
        return out
    }

    private fun bytesToHex(bytes: ByteArray): String {
        val sb = StringBuilder(bytes.size * 2)
        for (b in bytes) {
            sb.append(String.format("%02x", b.toInt() and 0xFF))
        }
        return sb.toString()
    }

    private fun solveInfinityFreeChallenge(html: String): String? {
        val match = aesRegex.find(html) ?: return null
        val keyBytes = hexToBytes(match.groupValues[1])
        val ivBytes = hexToBytes(match.groupValues[2])
        val cipherBytes = hexToBytes(match.groupValues[3])

        val cipher = Cipher.getInstance("AES/CBC/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, SecretKeySpec(keyBytes, "AES"), IvParameterSpec(ivBytes))
        val decrypted = cipher.doFinal(cipherBytes)
        val cookie = "__test=${bytesToHex(decrypted)}"
        store.saveAesCookie(cookie)
        return cookie
    }

    private fun ensureCookie(forceRefresh: Boolean = false): String {
        if (!forceRefresh) {
            val cached = store.getAesCookie()
            if (!cached.isNullOrBlank()) return cached
        }
        val req = Request.Builder()
            .url("$BASE_URL/")
            .header("User-Agent", USER_AGENT)
            .get()
            .build()
        httpClient.newCall(req).execute().use { res ->
            val body = res.body?.string().orEmpty()
            return solveInfinityFreeChallenge(body) ?: ""
        }
    }

    private fun executeGet(path: String): String {
        var cookie = ensureCookie(false)
        repeat(2) { attempt ->
            val req = Request.Builder()
                .url("$BASE_URL/$path")
                .header("User-Agent", USER_AGENT)
                .header("Cache-Control", "no-store")
                .apply {
                    if (cookie.isNotEmpty()) header("Cookie", cookie)
                }
                .get()
                .build()
            httpClient.newCall(req).execute().use { res ->
                val text = res.body?.string().orEmpty()
                if (text.contains("slowAES.decrypt") && attempt == 0) {
                    cookie = solveInfinityFreeChallenge(text) ?: ensureCookie(true)
                } else {
                    return text
                }
            }
        }
        return ""
    }

    private fun executePost(path: String, formFields: Map<String, String>): String {
        var cookie = ensureCookie(false)
        repeat(2) { attempt ->
            val formBuilder = FormBody.Builder()
            formFields.forEach { (k, v) -> formBuilder.add(k, v) }
            val req = Request.Builder()
                .url("$BASE_URL/$path")
                .header("User-Agent", USER_AGENT)
                .header("Cache-Control", "no-store")
                .apply {
                    if (cookie.isNotEmpty()) header("Cookie", cookie)
                }
                .post(formBuilder.build())
                .build()
            httpClient.newCall(req).execute().use { res ->
                val text = res.body?.string().orEmpty()
                if (text.contains("slowAES.decrypt") && attempt == 0) {
                    cookie = solveInfinityFreeChallenge(text) ?: ensureCookie(true)
                } else {
                    return text
                }
            }
        }
        return ""
    }

    suspend fun checkIpStatus(): IpStatusResponse? = withContext(Dispatchers.IO) {
        val dev = URLEncoder.encode(getDeviceLabel(), "UTF-8")
        val raw = executeGet("api.php?action=get_ip&device=$dev&_t=${System.currentTimeMillis()}")
        if (raw.isBlank() || !raw.trimStart().startsWith("{")) return@withContext null
        gson.fromJson(raw, IpStatusResponse::class.java)
    }

    suspend fun registerUser(
        username: String,
        userId: String,
        whatsapp: String,
        network: String
    ): RegisterResponse? = withContext(Dispatchers.IO) {
        val raw = executePost(
            "api.php",
            mapOf(
                "action" to "register_user",
                "username" to username,
                "userid" to userId,
                "wa" to whatsapp,
                "device" to getDeviceLabel(),
                "network" to network
            )
        )
        if (raw.isBlank() || !raw.trimStart().startsWith("{")) return@withContext null
        val parsed = gson.fromJson(raw, RegisterResponse::class.java)
        parsed?.totalUsers?.let { if (it > 0) store.saveTotalUsers(it) }
        parsed
    }

    suspend fun sendHeartbeat(
        userId: String,
        channelId: String,
        channelName: String,
        watchDelta: Int,
        network: String,
        favorites: Set<String>
    ): HeartbeatResponse? = withContext(Dispatchers.IO) {
        val favJson = gson.toJson(favorites.toList())
        val raw = executePost(
            "api.php?_t=${System.currentTimeMillis()}",
            mapOf(
                "action" to "heartbeat",
                "userid" to userId,
                "channel_id" to channelId,
                "channel_name" to channelName,
                "watch_seconds" to watchDelta.coerceIn(0, 120).toString(),
                "network" to network,
                "device" to getDeviceLabel(),
                "favorites" to favJson
            )
        )
        if (raw.isBlank() || !raw.trimStart().startsWith("{")) return@withContext null
        gson.fromJson(raw, HeartbeatResponse::class.java)
    }

    suspend fun ackWarning(userId: String): Boolean = withContext(Dispatchers.IO) {
        if (userId.isBlank()) return@withContext false
        val raw = executePost(
            "api.php",
            mapOf(
                "action" to "ack_warning",
                "userid" to userId
            )
        )
        raw.isNotBlank()
    }

    suspend fun fetchChannels(): List<RawChannel> = withContext(Dispatchers.IO) {
        val raw = executeGet("api.php?action=get_channels&_t=${System.currentTimeMillis()}")
        if (raw.isBlank() || !raw.trimStart().startsWith("[")) {
            throw IllegalStateException("Invalid channels payload from website API")
        }
        val type = object : TypeToken<List<RawChannel>>() {}.type
        val parsed: List<RawChannel> = gson.fromJson(raw, type) ?: emptyList()
        val list = parsed.filter { !it.hidden }
        if (list.isNotEmpty()) {
            store.saveChannels(list)
        }
        list
    }

    suspend fun fetchVersionInfo(): VersionResponse? = withContext(Dispatchers.IO) {
        val raw = executeGet("api.php?action=check_version&_t=${System.currentTimeMillis()}")
        if (raw.isBlank() || !raw.trimStart().startsWith("{")) return@withContext null
        gson.fromJson(raw, VersionResponse::class.java)
    }

    suspend fun checkVersion(): String? = fetchVersionInfo()?.version

    suspend fun fetchTotalUsers(): Int? = withContext(Dispatchers.IO) {
        val raw = executeGet("api.php?_t=${System.currentTimeMillis()}")
        if (raw.isBlank() || !raw.trimStart().startsWith("{")) return@withContext null
        val stats = gson.fromJson(raw, UserStatsResponse::class.java)
        stats?.totalUsers?.also { store.saveTotalUsers(it) }
    }

    suspend fun checkAdminPopups(userId: String): List<AdminPopup> = withContext(Dispatchers.IO) {
        val raw = executeGet(
            "api.php?action=check_popups&userid=${URLEncoder.encode(userId, "UTF-8")}&_t=${System.currentTimeMillis()}"
        )
        if (raw.isBlank() || !raw.trimStart().startsWith("{")) return@withContext emptyList()
        gson.fromJson(raw, PopupsResponse::class.java)?.popups ?: emptyList()
    }

    suspend fun markPopupRead(userId: String, popupId: String) = withContext(Dispatchers.IO) {
        if (popupId.isBlank()) return@withContext
        try {
            executeGet(
                "api.php?action=mark_read&userid=${URLEncoder.encode(userId, "UTF-8")}&id=${URLEncoder.encode(popupId, "UTF-8")}"
            )
        } catch (_: Exception) {
        }
    }

    suspend fun fetchChatHistory(userId: String): List<ChatMessage> = withContext(Dispatchers.IO) {
        val raw = executeGet(
            "api.php?action=get_chat&userid=${URLEncoder.encode(userId, "UTF-8")}&_t=${System.currentTimeMillis()}"
        )
        if (raw.isBlank() || !raw.trimStart().startsWith("{")) return@withContext emptyList()
        gson.fromJson(raw, ChatHistoryResponse::class.java)?.chats ?: emptyList()
    }

    suspend fun sendChat(username: String, userId: String, whatsapp: String, message: String): Boolean =
        withContext(Dispatchers.IO) {
            val raw = executePost(
                "api.php",
                mapOf(
                    "action" to "send_chat",
                    "username" to username,
                    "userid" to userId,
                    "wa" to whatsapp,
                    "msg" to message
                )
            )
            raw.isNotBlank()
        }

    private val probeClient: OkHttpClient = httpClient.newBuilder()
        .connectTimeout(6, TimeUnit.SECONDS)
        .readTimeout(6, TimeUnit.SECONDS)
        .callTimeout(8, TimeUnit.SECONDS)
        .followRedirects(true)
        .followSslRedirects(true)
        .build()

    suspend fun probeChannelStatus(channel: RawChannel): com.markoking.livetv.model.ChannelStatus =
        withContext(Dispatchers.IO) {
            val candidates = channel.buildQualityLinks().values.distinct()
            for (url in candidates) {
                if (url.isBlank()) continue
                try {
                    val getReq = Request.Builder()
                        .url(url)
                        .header("User-Agent", USER_AGENT)
                        .header("Accept", "application/vnd.apple.mpegurl, application/x-mpegURL, */*")
                        .get()
                        .build()
                    probeClient.newCall(getReq).execute().use { res ->
                        if (res.code in 200..299) {
                            val source = res.body?.source()
                            if (source != null) {
                                source.request(1024)
                                val preview = source.buffer.clone().readUtf8(
                                    minOf(source.buffer.size, 1024L)
                                )
                                val contentType = res.header("Content-Type").orEmpty()
                                if (preview.contains("#EXTM3U") ||
                                    contentType.contains("mpegurl", ignoreCase = true) ||
                                    contentType.contains("video", ignoreCase = true) ||
                                    contentType.contains("octet-stream", ignoreCase = true) ||
                                    contentType.contains("mp2t", ignoreCase = true)
                                ) {
                                    return@withContext com.markoking.livetv.model.ChannelStatus.ONLINE
                                }
                            } else {
                                return@withContext com.markoking.livetv.model.ChannelStatus.ONLINE
                            }
                        }
                    }
                } catch (_: Exception) {
                }
            }
            com.markoking.livetv.model.ChannelStatus.OFFLINE
        }
}
