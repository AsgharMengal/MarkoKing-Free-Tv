package com.markoking.livetv

import android.app.PictureInPictureParams
import android.content.Context
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.res.Configuration
import android.media.AudioManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.TrafficStats
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.text.Editable
import android.text.TextWatcher
import android.util.Rational
import android.view.ContextThemeWrapper
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.CheckBox
import android.widget.EditText
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.annotation.OptIn
import androidx.appcompat.app.AppCompatActivity
import androidx.appcompat.widget.PopupMenu
import androidx.core.content.ContextCompat
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.lifecycleScope
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.TrackSelectionOverride
import androidx.media3.common.VideoSize
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.okhttp.OkHttpDataSource
import androidx.media3.exoplayer.DefaultLoadControl
import androidx.media3.exoplayer.DefaultRenderersFactory
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.exoplayer.trackselection.AdaptiveTrackSelection
import androidx.media3.exoplayer.trackselection.DefaultTrackSelector
import androidx.media3.exoplayer.upstream.DefaultBandwidthMeter
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.recyclerview.widget.GridLayoutManager
import androidx.recyclerview.widget.LinearLayoutManager
import coil.load
import com.google.android.material.chip.Chip
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.markoking.livetv.data.LocalStore
import com.markoking.livetv.data.MarkoApiClient
import com.markoking.livetv.databinding.ActivityMainBinding
import com.markoking.livetv.model.AdminPopup
import com.markoking.livetv.model.ChannelStatus
import com.markoking.livetv.model.RawChannel
import com.markoking.livetv.model.SavedNotification
import com.markoking.livetv.model.VersionResponse
import com.markoking.livetv.ui.ChannelAdapter
import com.markoking.livetv.ui.FullscreenChannelAdapter
import com.markoking.livetv.ui.MxPlayerGestureView
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit
import kotlin.math.roundToInt
import kotlin.random.Random

@OptIn(UnstableApi::class)
class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding
    private lateinit var store: LocalStore
    private lateinit var api: MarkoApiClient
    private lateinit var channelAdapter: ChannelAdapter
    private lateinit var fsChannelAdapter: FullscreenChannelAdapter

    private var playerA: ExoPlayer? = null
    private var playerB: ExoPlayer? = null
    private var trackSelectorA: DefaultTrackSelector? = null
    private var trackSelectorB: DefaultTrackSelector? = null
    private var activeSlot: Int = 0
    private val player: ExoPlayer?
        get() = if (activeSlot == 0) playerA else playerB
    private val standbyPlayer: ExoPlayer?
        get() = if (activeSlot == 0) playerB else playerA
    private val activeTrackSelector: DefaultTrackSelector?
        get() = if (activeSlot == 0) trackSelectorA else trackSelectorB
    private val standbyTrackSelector: DefaultTrackSelector?
        get() = if (activeSlot == 0) trackSelectorB else trackSelectorA

    private lateinit var bandwidthMeter: DefaultBandwidthMeter

    private var allChannels: List<RawChannel> = emptyList()
    private var visibleChannels: List<RawChannel> = emptyList()
    private var currentChannel: RawChannel? = null
    private var pendingChannel: RawChannel? = null
    private var pendingUrl: String? = null
    private var pendingTierLabel: String = "Auto"
    private var pendingSwitchPercent: Int = 0
    private var activeFailoverQueue: List<Pair<String, String>> = emptyList()
    private var activeFailoverIndex: Int = 0
    private var pendingFailoverQueue: List<Pair<String, String>> = emptyList()
    private var pendingFailoverIndex: Int = 0
    private var hasLiveVideoFrame: Boolean = false
    private var selectedCategory: String = "all"
    private var selectedQualityLabel: String = "Auto"
    private var isPlayerAutoAbr: Boolean = true
    private var searchQuery: String = ""

    private var isFullscreen = false
    private var isControlsLocked = false
    private var isMuted = false
    private var controlsVisible = true
    private var speedIndex = 1
    private val speedValues = floatArrayOf(0.5f, 1.0f, 1.25f, 1.5f, 2.0f)
    private val speedLabels = arrayOf("0.5x", "1.0x", "1.25x", "1.5x", "2.0x")

    private var resizeModeIndex = 0
    private val resizeModes = intArrayOf(
        AspectRatioFrameLayout.RESIZE_MODE_FIT,
        AspectRatioFrameLayout.RESIZE_MODE_ZOOM,
        AspectRatioFrameLayout.RESIZE_MODE_FILL
    )
    private val resizeLabels = arrayOf("Fit", "Crop", "Stretch")

    private var currentBrightnessPercent = 55f
    private lateinit var audioManager: AudioManager
    private var maxVolume = 15
    private var currentVolumeFloat = 8f

    private var keepSplashOnScreen = true
    private var loaderPercent = 0
    private val mainHandler = Handler(Looper.getMainLooper())
    private val hideControlsRunnable = Runnable { setControlsVisible(false) }
    private val hideGestureHudRunnable = Runnable { binding.gestureHud.visibility = View.GONE }
    private val sleepTimerRunnable = Runnable {
        player?.pause()
        Toast.makeText(this, "Sleep timer finished — playback paused", Toast.LENGTH_LONG).show()
        finish()
    }

    private val loaderTickRunnable = object : Runnable {
        override fun run() {
            if (binding.playerLoaderOverlay.visibility == View.VISIBLE) {
                val online = isOnline()
                if (!online) {
                    binding.tvPlayerLoadingPercent.text = "Offline · 0%"
                    binding.tvPlayerNetworkStatus.text = "Offline · 0 KB/s"
                    binding.tvPlayerNetworkStatus.setTextColor(
                        ContextCompat.getColor(this@MainActivity, R.color.marko_red)
                    )
                } else {
                    val exoBuf = player?.bufferedPercentage ?: 0
                    loaderPercent = if (exoBuf > loaderPercent && exoBuf < 100) {
                        exoBuf
                    } else {
                        (loaderPercent + 6).coerceAtMost(96)
                    }
                    binding.tvPlayerLoadingPercent.text = "Loading... $loaderPercent%"
                    updateStyledSpeedViews()
                }
                mainHandler.postDelayed(this, 140L)
            }
        }
    }

    private val pendingTickRunnable = object : Runnable {
        override fun run() {
            val target = pendingChannel ?: return
            if (binding.pendingSwitchPill.visibility == View.VISIBLE) {
                val exoBuf = standbyPlayer?.bufferedPercentage ?: 0
                pendingSwitchPercent = if (exoBuf > pendingSwitchPercent && exoBuf < 100) {
                    exoBuf
                } else {
                    (pendingSwitchPercent + 8).coerceAtMost(95)
                }
                binding.tvPendingSwitchText.text =
                    "Preparing ${target.name}… $pendingSwitchPercent% · ↓ $currentSpeedFormatted"
                mainHandler.postDelayed(this, 150L)
            }
        }
    }

    private var adminPollingJob: Job? = null
    private var autoSyncJob: Job? = null
    private var channelCheckJob: Job? = null
    private var lastChannelsSignature: String = ""
    private var lastAutoSyncAtMs: Long = 0L
    private var updateDialogShownForVersion: String = ""
    private val channelStatusMap = mutableMapOf<String, ChannelStatus>()
    private val verifiedOnlineAtMap = mutableMapOf<String, Long>()

    private var lastRxBytes: Long = TrafficStats.UNSUPPORTED.toLong()
    private var lastSpeedTickMs: Long = 0L
    private var latestBytesPerSec: Long = 0L
    private var currentSpeedFormatted: String = "0 KB/s"

    private val speedMeterRunnable = object : Runnable {
        override fun run() {
            val online = isOnline()
            if (!online) {
                latestBytesPerSec = 0L
                currentSpeedFormatted = "Offline · 0 KB/s"
            } else {
                val nowMs = System.currentTimeMillis()
                val currentRx = TrafficStats.getTotalRxBytes()
                var bytesPerSec = 0L
                if (currentRx != TrafficStats.UNSUPPORTED.toLong() &&
                    lastRxBytes != TrafficStats.UNSUPPORTED.toLong() &&
                    lastSpeedTickMs > 0L
                ) {
                    val deltaBytes = (currentRx - lastRxBytes).coerceAtLeast(0L)
                    val deltaMs = (nowMs - lastSpeedTickMs).coerceAtLeast(250L)
                    bytesPerSec = (deltaBytes * 1000L) / deltaMs
                }
                lastRxBytes = currentRx
                lastSpeedTickMs = nowMs

                if (bytesPerSec <= 0L && ::bandwidthMeter.isInitialized) {
                    val estBps = bandwidthMeter.bitrateEstimate
                    if (estBps > 0L && player?.isPlaying == true) {
                        bytesPerSec = estBps / 8L
                    }
                }

                latestBytesPerSec = bytesPerSec
                currentSpeedFormatted = formatBytesPerSecond(bytesPerSec)
                if (isPlayerAutoAbr) {
                    applyNetworkAwareAutoTrackConstraints()
                }
            }
            updateStyledSpeedViews()
            mainHandler.postDelayed(this, 1000L)
        }
    }

    private val categoryOrder = listOf(
        "all" to "All",
        "favorites" to "★ Favorites",
        "sports" to "Sports",
        "news" to "News",
        "drama" to "Drama",
        "entertainment" to "Entertainment",
        "islamic" to "Islamic",
        "movies" to "Movies",
        "music" to "Music",
        "others" to "Others"
    )

    override fun onCreate(savedInstanceState: Bundle?) {
        val splash = installSplashScreen()
        splash.setKeepOnScreenCondition { keepSplashOnScreen }

        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        store = LocalStore(this)
        api = MarkoApiClient(store)
        audioManager = getSystemService(Context.AUDIO_SERVICE) as AudioManager
        maxVolume = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC).coerceAtLeast(1)
        currentVolumeFloat = audioManager.getStreamVolume(AudioManager.STREAM_MUSIC).toFloat()

        mainHandler.postDelayed({ keepSplashOnScreen = false }, 850L)

        setupSystemBars()
        setupPlayer()
        setupMxControls()
        setupChannelGrid()
        setupHeaderActions()
        setupSearchAndRefresh()
        setupBackHandler()

        loadInitialData()
        ensureUserRegistrationAndWelcome()
        startAdminPolling()
        startAutoSyncPolling()
        startPerSecondSpeedMeter()

        // Sync initial physical orientation if launched in landscape
        applyFullscreenState(
            resources.configuration.orientation == Configuration.ORIENTATION_LANDSCAPE,
            lockSensor = false
        )
    }

    /**
     * Auto Rotate Screen: Automatically enters Fullscreen Landscape on horizontal rotation
     * and returns to Portrait docked view when held vertically.
     */
    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        val isLand = newConfig.orientation == Configuration.ORIENTATION_LANDSCAPE
        if (isLand != isFullscreen) {
            applyFullscreenState(isLand, lockSensor = false)
        }
    }

    private fun setupSystemBars() {
        val controller = WindowCompat.getInsetsController(window, window.decorView)
        controller.isAppearanceLightStatusBars = false
        controller.isAppearanceLightNavigationBars = false

        ViewCompat.setOnApplyWindowInsetsListener(binding.rootContainer) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            if (!isFullscreen) {
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            } else {
                view.setPadding(0, 0, 0, 0)
            }
            insets
        }
    }

    private fun setupPlayer() {
        bandwidthMeter = DefaultBandwidthMeter.Builder(this).build()

        fun createDedicatedTrackSelector(): DefaultTrackSelector {
            val adaptiveFactory = AdaptiveTrackSelection.Factory(
                1_500, // Fast upgrade to Full HD when net is fast
                2_500, // Fast step-down if bandwidth dips
                2_500,
                0.82f
            )
            return DefaultTrackSelector(this, adaptiveFactory).apply {
                setParameters(
                    buildUponParameters()
                        .setAllowVideoMixedMimeTypeAdaptiveness(true)
                        .setAllowVideoNonSeamlessAdaptiveness(true)
                )
            }
        }

        fun createFastLoadControl(): DefaultLoadControl {
            // Ultra-fast Live TV LoadControl (~150ms instant start)
            return DefaultLoadControl.Builder()
                .setBufferDurationsMs(
                    1_200,  // minBufferMs
                    18_000, // maxBufferMs
                    150,    // bufferForPlaybackMs (instant start)
                    450     // bufferForPlaybackAfterRebufferMs
                )
                .setPrioritizeTimeOverSizeThresholds(true)
                .build()
        }

        val renderersFactory = DefaultRenderersFactory(this)
            .setExtensionRendererMode(DefaultRenderersFactory.EXTENSION_RENDERER_MODE_PREFER)
            .setEnableDecoderFallback(true)

        val dataSourceFactory = OkHttpDataSource.Factory(api.httpClient)
            .setUserAgent("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36")
            .setDefaultRequestProperties(
                mapOf(
                    "Accept" to "*/*",
                    "Connection" to "keep-alive"
                )
            )

        val audioAttributes = AudioAttributes.Builder()
            .setUsage(C.USAGE_MEDIA)
            .setContentType(C.AUDIO_CONTENT_TYPE_MOVIE)
            .build()

        trackSelectorA = createDedicatedTrackSelector()
        trackSelectorB = createDedicatedTrackSelector()

        fun buildExoSlot(slotIndex: Int, dedicatedSelector: DefaultTrackSelector): ExoPlayer {
            val mediaSourceFactory = DefaultMediaSourceFactory(this)
                .setDataSourceFactory(dataSourceFactory)
                .setLiveMaxOffsetMs(6_000L)

            return ExoPlayer.Builder(this, renderersFactory)
                .setTrackSelector(dedicatedSelector)
                .setLoadControl(createFastLoadControl())
                .setBandwidthMeter(bandwidthMeter)
                .setMediaSourceFactory(mediaSourceFactory)
                .build().also { exo ->
                    exo.setAudioAttributes(audioAttributes, true)
                    exo.setWakeMode(C.WAKE_MODE_NETWORK)
                    exo.playWhenReady = true
                    exo.addListener(object : Player.Listener {
                        private fun isActiveSlot(): Boolean = activeSlot == slotIndex

                        override fun onPlaybackStateChanged(playbackState: Int) {
                            if (isActiveSlot()) {
                                when (playbackState) {
                                    Player.STATE_BUFFERING -> {
                                        if (pendingChannel == null && !hasLiveVideoFrame) {
                                            showPlayerLoader()
                                        }
                                    }
                                    Player.STATE_READY -> {
                                        hasLiveVideoFrame = true
                                        if (exo.playWhenReady) {
                                            hidePlayerLoader()
                                        }
                                        currentChannel?.let { markChannelOnlineVerified(it) }
                                        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                                        updateStyledSpeedViews()
                                        binding.btnPlayPause.setImageResource(
                                            if (exo.isPlaying) R.drawable.ic_pause_24 else R.drawable.ic_play_24
                                        )
                                    }
                                    Player.STATE_ENDED -> {
                                        hidePlayerLoader()
                                        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                                    }
                                    else -> Unit
                                }
                            } else {
                                // Standby slot: promote live immediately once ready!
                                if (playbackState == Player.STATE_READY && pendingChannel != null) {
                                    promoteStandbyToLive()
                                }
                            }
                        }

                        override fun onRenderedFirstFrame() {
                            if (isActiveSlot()) {
                                hasLiveVideoFrame = true
                                hidePlayerLoader()
                                currentChannel?.let { markChannelOnlineVerified(it) }
                            } else if (pendingChannel != null) {
                                promoteStandbyToLive()
                            }
                        }

                        override fun onIsPlayingChanged(isPlaying: Boolean) {
                            if (!isActiveSlot()) return
                            binding.btnPlayPause.setImageResource(
                                if (isPlaying) R.drawable.ic_pause_24 else R.drawable.ic_play_24
                            )
                            if (isPlaying) {
                                hasLiveVideoFrame = true
                                hidePlayerLoader()
                                currentChannel?.let { markChannelOnlineVerified(it) }
                                window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                            } else {
                                window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                            }
                        }

                        override fun onVideoSizeChanged(videoSize: VideoSize) {
                            if (!isActiveSlot()) return
                            if (isPlayerAutoAbr && videoSize.height > 0) {
                                binding.btnQuality.text = "Auto · ${videoSize.height}p"
                            }
                            updateStyledSpeedViews()
                        }

                        override fun onPlayerError(error: PlaybackException) {
                            // Auto-recover live stream if buffer slipped behind live HLS window
                            if (error.errorCode == PlaybackException.ERROR_CODE_BEHIND_LIVE_WINDOW) {
                                exo.seekToDefaultPosition()
                                exo.prepare()
                                exo.playWhenReady = true
                                return
                            }

                            if (isActiveSlot()) {
                                val nextIdx = activeFailoverIndex + 1
                                if (nextIdx < activeFailoverQueue.size) {
                                    activeFailoverIndex = nextIdx
                                    val (nextUrl, nextTier) = activeFailoverQueue[nextIdx]
                                    if (isPlayerAutoAbr) {
                                        binding.btnQuality.text = "Auto · $nextTier"
                                    }
                                    playStreamUrlDirect(nextUrl)
                                    return
                                }

                                hasLiveVideoFrame = false
                                hidePlayerLoader()
                                currentChannel?.let { ch ->
                                    val key = ch.uniqueKey()
                                    verifiedOnlineAtMap.remove(key)
                                    channelStatusMap[key] = ChannelStatus.OFFLINE
                                    channelAdapter.updateSingleStatus(key, ChannelStatus.OFFLINE)
                                    fsChannelAdapter.updateStatus(key, ChannelStatus.OFFLINE)
                                }
                                Toast.makeText(
                                    this@MainActivity,
                                    if (isOnline()) "Stream unavailable. Try switching network or quality."
                                    else "No internet connection.",
                                    Toast.LENGTH_SHORT
                                ).show()
                            } else {
                                val failedCh = pendingChannel ?: return
                                val nextIdx = pendingFailoverIndex + 1
                                if (nextIdx < pendingFailoverQueue.size) {
                                    pendingFailoverIndex = nextIdx
                                    val (nextUrl, nextTier) = pendingFailoverQueue[nextIdx]
                                    pendingUrl = nextUrl
                                    pendingTierLabel = nextTier
                                    prepareMediaOn(exo, nextUrl)
                                } else {
                                    cancelPendingSwitch()
                                    val key = failedCh.uniqueKey()
                                    verifiedOnlineAtMap.remove(key)
                                    channelStatusMap[key] = ChannelStatus.OFFLINE
                                    channelAdapter.updateSingleStatus(key, ChannelStatus.OFFLINE)
                                    fsChannelAdapter.updateStatus(key, ChannelStatus.OFFLINE)
                                    Toast.makeText(
                                        this@MainActivity,
                                        "${failedCh.name} unavailable — keeping ${currentChannel?.name ?: "current"} live",
                                        Toast.LENGTH_SHORT
                                    ).show()
                                }
                            }
                        }
                    })
                }
        }

        playerA = buildExoSlot(0, trackSelectorA!!)
        playerB = buildExoSlot(1, trackSelectorB!!)
        activeSlot = 0
        binding.playerView.player = playerA
        binding.playerViewStandby.player = playerB
        binding.playerView.alpha = 1f
        binding.playerViewStandby.alpha = 0f
    }

    private fun markChannelOnlineVerified(ch: RawChannel) {
        val key = ch.uniqueKey()
        verifiedOnlineAtMap[key] = System.currentTimeMillis()
        channelStatusMap[key] = ChannelStatus.ONLINE
        channelAdapter.updateSingleStatus(key, ChannelStatus.ONLINE)
        fsChannelAdapter.updateStatus(key, ChannelStatus.ONLINE)
    }

    private fun applyNetworkAwareAutoTrackConstraints(selector: DefaultTrackSelector? = activeTrackSelector) {
        if (selector == null || !isPlayerAutoAbr) return
        val estBps = maxOf(latestBytesPerSec * 8L, bandwidthMeter.bitrateEstimate)
        val kbPerSec = estBps / 8192.0
        val maxBitrate = when {
            estBps <= 0L || kbPerSec >= 220.0 -> Int.MAX_VALUE // Full HD 1080p unlocked
            kbPerSec >= 90.0 -> 1_600_000                      // Smooth Normal HD/SD
            else -> 700_000                                    // Smooth Low on weak network
        }
        selector.setParameters(
            selector.buildUponParameters()
                .clearOverridesOfType(C.TRACK_TYPE_VIDEO)
                .setMaxVideoBitrate(maxBitrate)
        )
    }

    private fun startPerSecondSpeedMeter() {
        lastRxBytes = TrafficStats.getTotalRxBytes()
        lastSpeedTickMs = System.currentTimeMillis()
        mainHandler.removeCallbacks(speedMeterRunnable)
        mainHandler.post(speedMeterRunnable)
    }

    private fun formatBytesPerSecond(bytesPerSec: Long): String {
        val kb = bytesPerSec / 1024.0
        return if (kb >= 1024.0) {
            String.format("%.2f MB/s", kb / 1024.0)
        } else {
            "${kb.roundToInt()} KB/s"
        }
    }

    private fun getNetworkSummaryText(): String {
        val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val net = cm.activeNetwork
        val caps = cm.getNetworkCapabilities(net)
        val transport = when {
            caps == null -> "Offline"
            caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> "Wi-Fi"
            caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> "Mobile 4G/5G"
            caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) -> "Ethernet"
            else -> "Online"
        }
        return if (isOnline()) "$transport · ↓ $currentSpeedFormatted" else "Offline · 0 KB/s"
    }

    private fun updateStyledSpeedViews() {
        val online = isOnline()
        val kb = latestBytesPerSec / 1024.0
        val colorRes = when {
            !online -> R.color.marko_red
            kb >= 220.0 -> R.color.marko_green
            kb >= 90.0 -> R.color.marko_cyan
            else -> R.color.marko_amber
        }
        val colorInt = ContextCompat.getColor(this, colorRes)
        val summary = getNetworkSummaryText()
        binding.tvPlayerNetworkStatus.text = summary
        binding.tvPlayerNetworkStatus.setTextColor(colorInt)
        binding.tvNetSpeedBadge.text = if (online) "↓ $currentSpeedFormatted" else "Offline"
        binding.tvNetSpeedBadge.setTextColor(colorInt)
    }

    private fun showPlayerLoader() {
        binding.tvLoadingChannelTitle.text = currentChannel?.name ?: "MarkoKING Live Tv"
        binding.mxControlsOverlay.visibility = View.GONE
        if (binding.playerLoaderOverlay.visibility != View.VISIBLE) {
            loaderPercent = if (isOnline()) 12 else 0
            binding.tvPlayerLoadingPercent.text = if (isOnline()) "Loading... $loaderPercent%" else "Offline · 0%"
            updateStyledSpeedViews()
            binding.playerLoaderOverlay.visibility = View.VISIBLE
            mainHandler.removeCallbacks(loaderTickRunnable)
            mainHandler.postDelayed(loaderTickRunnable, 100L)
        }
    }

    private fun hidePlayerLoader() {
        mainHandler.removeCallbacks(loaderTickRunnable)
        if (binding.playerLoaderOverlay.visibility == View.VISIBLE) {
            binding.tvPlayerLoadingPercent.text = "Loading... 100%"
            mainHandler.postDelayed({
                binding.playerLoaderOverlay.visibility = View.GONE
                if (controlsVisible && !isControlsLocked) {
                    binding.mxControlsOverlay.visibility = View.VISIBLE
                }
            }, 120L)
        }
    }

    private fun setupMxControls() {
        try {
            val sysBrightness = Settings.System.getInt(contentResolver, Settings.System.SCREEN_BRIGHTNESS)
            currentBrightnessPercent = (sysBrightness / 255f) * 100f
        } catch (_: Exception) {
            currentBrightnessPercent = 55f
        }

        binding.mxGestureView.listener = object : MxPlayerGestureView.Listener {
            override fun onSingleTap() {
                toggleControlsVisibility()
            }

            override fun onDoubleTapLeft() {
                val exo = player ?: return
                val target = (exo.currentPosition - 10_000L).coerceAtLeast(0L)
                exo.seekTo(target)
                showGestureHud(R.drawable.ic_skip_prev_24, "-10s", 35)
                mainHandler.postDelayed(hideGestureHudRunnable, 650L)
            }

            override fun onDoubleTapCenter() {
                val exo = player ?: return
                if (exo.isPlaying) exo.pause() else exo.play()
                showControlsTemporarily()
            }

            override fun onDoubleTapRight() {
                val exo = player ?: return
                val maxPos = exo.duration.takeIf { it > 0 } ?: Long.MAX_VALUE
                val target = (exo.currentPosition + 10_000L).coerceAtMost(maxPos)
                exo.seekTo(target)
                showGestureHud(R.drawable.ic_skip_next_24, "+10s", 75)
                mainHandler.postDelayed(hideGestureHudRunnable, 650L)
            }

            override fun onBrightnessDrag(deltaPercent: Float) {
                currentBrightnessPercent = (currentBrightnessPercent + deltaPercent).coerceIn(2f, 100f)
                val lp = window.attributes
                lp.screenBrightness = currentBrightnessPercent / 100f
                window.attributes = lp
                showGestureHud(
                    R.drawable.ic_brightness_24,
                    "${currentBrightnessPercent.roundToInt()}%",
                    currentBrightnessPercent.roundToInt()
                )
            }

            override fun onVolumeDrag(deltaPercent: Float) {
                val deltaSteps = (deltaPercent / 100f) * maxVolume
                currentVolumeFloat = (currentVolumeFloat + deltaSteps).coerceIn(0f, maxVolume.toFloat())
                val targetVol = currentVolumeFloat.roundToInt()
                audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, targetVol, 0)
                val pct = ((targetVol.toFloat() / maxVolume) * 100f).roundToInt()
                showGestureHud(R.drawable.ic_volume_24, "$pct%", pct)
            }

            override fun onHorizontalSeek(deltaSeconds: Int) {
                val exo = player ?: return
                val maxPos = exo.duration.takeIf { it > 0 } ?: Long.MAX_VALUE
                val target = (exo.currentPosition + deltaSeconds * 1000L).coerceIn(0L, maxPos)
                exo.seekTo(target)
                val label = if (deltaSeconds > 0) "+${deltaSeconds}s" else "${deltaSeconds}s"
                showGestureHud(
                    if (deltaSeconds > 0) R.drawable.ic_skip_next_24 else R.drawable.ic_skip_prev_24,
                    label,
                    if (deltaSeconds > 0) 75 else 30
                )
            }

            override fun onLongPressBoostStart() {
                player?.setPlaybackSpeed(2.0f)
                binding.tvSpeedBoostBadge.visibility = View.VISIBLE
            }

            override fun onLongPressBoostEnd() {
                player?.setPlaybackSpeed(speedValues[speedIndex])
                binding.tvSpeedBoostBadge.visibility = View.GONE
            }

            override fun onGestureEnded() {
                mainHandler.removeCallbacks(hideGestureHudRunnable)
                mainHandler.postDelayed(hideGestureHudRunnable, 650L)
            }

            override fun onLockedTap() {
                binding.btnUnlockFloating.visibility = View.VISIBLE
                mainHandler.removeCallbacks(hideControlsRunnable)
                mainHandler.postDelayed({
                    if (isControlsLocked) binding.btnUnlockFloating.visibility = View.GONE
                }, 2200L)
            }
        }

        binding.btnPlayPause.setOnClickListener {
            val exo = player ?: return@setOnClickListener
            if (exo.isPlaying) exo.pause() else exo.play()
            showControlsTemporarily()
        }

        binding.btnPrevChannel.setOnClickListener {
            zapChannel(-1)
            showControlsTemporarily()
        }

        binding.btnNextChannel.setOnClickListener {
            zapChannel(+1)
            showControlsTemporarily()
        }

        binding.btnMute.setOnClickListener {
            val exo = player ?: return@setOnClickListener
            isMuted = !isMuted
            exo.volume = if (isMuted) 0f else 1f
            binding.btnMute.setImageResource(
                if (isMuted) R.drawable.ic_mute_24 else R.drawable.ic_volume_24
            )
            showControlsTemporarily()
        }

        binding.btnSpeed.setOnClickListener {
            speedIndex = (speedIndex + 1) % speedValues.size
            player?.setPlaybackSpeed(speedValues[speedIndex])
            binding.btnSpeed.text = speedLabels[speedIndex]
            showControlsTemporarily()
        }

        binding.btnSleepTimer.setOnClickListener {
            showSleepTimerDialog()
            showControlsTemporarily()
        }

        binding.btnLiveSync.setOnClickListener {
            player?.seekToDefaultPosition()
            player?.play()
            Toast.makeText(this, "Synced to Live", Toast.LENGTH_SHORT).show()
            showControlsTemporarily()
        }

        binding.btnLockControls.setOnClickListener {
            isControlsLocked = true
            binding.mxGestureView.isControlsLocked = true
            setControlsVisible(false)
            binding.btnUnlockFloating.visibility = View.VISIBLE
            mainHandler.postDelayed({
                if (isControlsLocked) binding.btnUnlockFloating.visibility = View.GONE
            }, 2000L)
        }

        binding.btnUnlockFloating.setOnClickListener {
            isControlsLocked = false
            binding.mxGestureView.isControlsLocked = false
            binding.btnUnlockFloating.visibility = View.GONE
            showControlsTemporarily()
        }

        binding.btnResizeMode.setOnClickListener {
            resizeModeIndex = (resizeModeIndex + 1) % resizeModes.size
            binding.playerView.resizeMode = resizeModes[resizeModeIndex]
            binding.playerViewStandby.resizeMode = resizeModes[resizeModeIndex]
            Toast.makeText(this, "Aspect: ${resizeLabels[resizeModeIndex]}", Toast.LENGTH_SHORT).show()
            showControlsTemporarily()
        }

        binding.btnQuality.setOnClickListener {
            showPlayerQualityDialog()
            showControlsTemporarily()
        }

        binding.btnPip.setOnClickListener {
            enterPipSafely()
        }

        binding.btnFullscreen.setOnClickListener {
            applyFullscreenState(!isFullscreen, lockSensor = true)
        }

        binding.btnFsChannels.setOnClickListener {
            toggleFullscreenDrawer()
            showControlsTemporarily()
        }

        binding.btnCloseFsDrawer.setOnClickListener {
            binding.fsChannelDrawer.visibility = View.GONE
        }

        showControlsTemporarily()
    }

    private fun showSleepTimerDialog() {
        val options = arrayOf("Off", "15 Minutes", "30 Minutes", "60 Minutes")
        val minutes = intArrayOf(0, 15, 30, 60)
        MaterialAlertDialogBuilder(this, R.style.ThemeOverlay_MarkoKing_Dialog)
            .setTitle("Sleep Timer")
            .setItems(options) { _, which ->
                mainHandler.removeCallbacks(sleepTimerRunnable)
                val mins = minutes[which]
                if (mins > 0) {
                    mainHandler.postDelayed(sleepTimerRunnable, mins * 60_000L)
                    Toast.makeText(this, "Sleep timer set for $mins min", Toast.LENGTH_SHORT).show()
                } else {
                    Toast.makeText(this, "Sleep timer turned off", Toast.LENGTH_SHORT).show()
                }
            }
            .show()
    }

    private fun zapChannel(delta: Int) {
        if (visibleChannels.isEmpty()) return
        val currentIdx = visibleChannels.indexOfFirst { it.uniqueKey() == currentChannel?.uniqueKey() }
        val nextIdx = if (currentIdx == -1) 0 else (currentIdx + delta + visibleChannels.size) % visibleChannels.size
        playChannel(visibleChannels[nextIdx])
    }

    private fun showGestureHud(iconRes: Int, label: String, progress: Int) {
        mainHandler.removeCallbacks(hideGestureHudRunnable)
        binding.gestureHud.visibility = View.VISIBLE
        binding.ivGestureIcon.setImageResource(iconRes)
        binding.tvGestureValue.text = label
        binding.gestureProgress.progress = progress.coerceIn(0, 100)
    }

    private fun toggleControlsVisibility() {
        setControlsVisible(!controlsVisible)
    }

    private fun setControlsVisible(visible: Boolean) {
        controlsVisible = visible
        binding.mxControlsOverlay.visibility = if (visible && !isControlsLocked) View.VISIBLE else View.GONE
        mainHandler.removeCallbacks(hideControlsRunnable)
        if (visible && !isControlsLocked) {
            mainHandler.postDelayed(hideControlsRunnable, 3600L)
        }
    }

    private fun showControlsTemporarily() {
        setControlsVisible(true)
    }

    private fun setupChannelGrid() {
        channelAdapter = ChannelAdapter(
            onChannelClick = { channel -> playChannel(channel) },
            onFavoriteToggle = { channel ->
                val added = store.toggleFavorite(channel.id)
                channelAdapter.favoriteIds = store.getFavoriteIds()
                if (selectedCategory == "favorites") renderFilteredChannels(autoPlayFirst = false)
                Toast.makeText(
                    this,
                    if (added) "${channel.name} added to Favorites" else "${channel.name} removed from Favorites",
                    Toast.LENGTH_SHORT
                ).show()
            }
        )
        channelAdapter.favoriteIds = store.getFavoriteIds()
        binding.rvChannels.layoutManager = GridLayoutManager(this, 3)
        binding.rvChannels.adapter = channelAdapter

        fsChannelAdapter = FullscreenChannelAdapter { channel ->
            playChannel(channel)
            binding.fsChannelDrawer.visibility = View.GONE
        }
        binding.rvFsChannels.layoutManager = LinearLayoutManager(this)
        binding.rvFsChannels.adapter = fsChannelAdapter
    }

    private fun setupHeaderActions() {
        updateNetworkButtonText()

        binding.btnNetworkSwitch.setOnClickListener {
            val next = if (store.getNetwork() == "jazz_tv") "zong_tv" else "jazz_tv"
            store.saveNetwork(next)
            updateNetworkButtonText()
            selectedCategory = "all"
            renderCategoryChips()
            renderFilteredChannels(autoPlayFirst = true)
            Toast.makeText(
                this,
                if (next == "jazz_tv") "Switched to Jazz TV" else "Switched to Zong TV",
                Toast.LENGTH_SHORT
            ).show()
        }

        binding.btnNotifications.setOnClickListener {
            showNotificationsDialog()
        }

        binding.btnMoreMenu.setOnClickListener { anchor ->
            showThreeDotMenu(anchor)
        }
    }

    private fun showThreeDotMenu(anchor: View) {
        val wrapper = ContextThemeWrapper(this, R.style.ThemeOverlay_MarkoKing_Dialog)
        val popup = PopupMenu(wrapper, anchor)
        popup.menuInflater.inflate(R.menu.menu_main_more, popup.menu)
        try {
            val field = popup.javaClass.getDeclaredField("mPopup")
            field.isAccessible = true
            val menuPopupHelper = field.get(popup)
            menuPopupHelper.javaClass
                .getDeclaredMethod("setForceShowIcon", Boolean::class.javaPrimitiveType)
                .invoke(menuPopupHelper, true)
        } catch (_: Exception) {
        }
        popup.setOnMenuItemClickListener { item ->
            when (item.itemId) {
                R.id.menu_share_app -> {
                    shareApp()
                    true
                }
                R.id.menu_whatsapp_channel -> {
                    openWhatsappChannel()
                    true
                }
                R.id.menu_chats -> {
                    showAdminChatDialog()
                    true
                }
                R.id.menu_channels_load -> {
                    Toast.makeText(this, "Loading & checking live channels…", Toast.LENGTH_SHORT).show()
                    syncFromWebsite(manual = true)
                    true
                }
                else -> false
            }
        }
        popup.show()
    }

    private fun shareApp() {
        val sendIntent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_SUBJECT, "MarkoKING Live Tv")
            putExtra(
                Intent.EXTRA_TEXT,
                "Watch Free Live Sports & TV Channels on MarkoKING Live Tv! https://markoking.free.nf/"
            )
        }
        startActivity(Intent.createChooser(sendIntent, "Share MarkoKING Live Tv"))
    }

    private fun openWhatsappChannel() {
        try {
            startActivity(
                Intent(
                    Intent.ACTION_VIEW,
                    Uri.parse("https://whatsapp.com/channel/0029VbBJZvC5Ui2OhMKedO3m")
                )
            )
        } catch (_: Exception) {
            Toast.makeText(this, "Unable to open WhatsApp link", Toast.LENGTH_SHORT).show()
        }
    }

    private fun updateNetworkButtonText() {
        binding.btnNetworkSwitch.text = if (store.getNetwork() == "jazz_tv") "Jazz TV" else "Zong TV"
    }

    private fun setupSearchAndRefresh() {
        binding.etSearch.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                searchQuery = s?.toString()?.trim().orEmpty()
                renderFilteredChannels(autoPlayFirst = false)
            }
            override fun afterTextChanged(s: Editable?) = Unit
        })

        binding.swipeRefresh.setColorSchemeColors(
            ContextCompat.getColor(this, R.color.marko_cyan),
            ContextCompat.getColor(this, R.color.marko_white)
        )
        binding.swipeRefresh.setProgressBackgroundColorSchemeColor(
            ContextCompat.getColor(this, R.color.marko_surface)
        )
        binding.swipeRefresh.setOnRefreshListener {
            syncFromWebsite(manual = true)
        }

        binding.btnRetrySync.setOnClickListener {
            syncFromWebsite(manual = true)
        }
    }

    private fun loadInitialData() {
        val cached = store.getSavedChannels()
        if (cached.isNotEmpty()) {
            allChannels = cached
            lastChannelsSignature = cached.joinToString("||") { it.contentSignature() }
            keepSplashOnScreen = false
            binding.offlineBanner.visibility = View.GONE
            renderCategoryChips()
            renderFilteredChannels(autoPlayFirst = true)
            if (isOnline()) {
                startChannelHealthChecks(cached)
            }
        }

        if (isOnline()) {
            syncFromWebsite(manual = false)
        } else if (cached.isEmpty()) {
            keepSplashOnScreen = false
            binding.offlineBanner.visibility = View.VISIBLE
        } else {
            binding.offlineBanner.visibility = View.VISIBLE
            binding.tvOfflineBannerText.text = getString(R.string.offline_cached_mode)
        }
    }

    /**
     * Background Real-Time Auto Sync: polls markoking.free.nf every 30 seconds
     * so newly added/updated channels or app updates take effect automatically.
     */
    private fun startAutoSyncPolling() {
        autoSyncJob?.cancel()
        autoSyncJob = lifecycleScope.launch {
            while (isActive) {
                delay(30_000L)
                if (isOnline()) {
                    syncFromWebsite(manual = false)
                }
            }
        }
    }

    private fun syncFromWebsite(manual: Boolean) {
        if (!isOnline()) {
            binding.swipeRefresh.isRefreshing = false
            if (allChannels.isEmpty()) {
                binding.offlineBanner.visibility = View.VISIBLE
            }
            if (manual) {
                Toast.makeText(this, getString(R.string.still_offline), Toast.LENGTH_SHORT).show()
            }
            return
        }

        lastAutoSyncAtMs = System.currentTimeMillis()
        binding.syncBar.visibility = View.VISIBLE
        lifecycleScope.launch {
            try {
                val versionInfo = api.fetchVersionInfo()
                val channels = api.fetchChannels()
                if (channels.isNotEmpty()) {
                    val newSignature = channels.joinToString("||") { it.contentSignature() }
                    val channelsChanged = newSignature != lastChannelsSignature
                    val oldByKey = allChannels.associateBy { it.uniqueKey() }
                    val addedCount = channels.count { !oldByKey.containsKey(it.uniqueKey()) }
                    val hadPriorData = lastChannelsSignature.isNotEmpty()

                    if (channelsChanged || allChannels.isEmpty()) {
                        lastChannelsSignature = newSignature
                        allChannels = channels
                        binding.offlineBanner.visibility = View.GONE
                        renderCategoryChips()
                        renderFilteredChannels(autoPlayFirst = currentChannel == null)
                        startChannelHealthChecks(channels)

                        // If current live channel's stream link updated in API, switch seamlessly
                        currentChannel?.let { liveCh ->
                            val updatedLive = channels.firstOrNull { it.uniqueKey() == liveCh.uniqueKey() }
                            if (updatedLive != null && updatedLive.contentSignature() != liveCh.contentSignature()) {
                                val oldUrl = liveCh.getAutoUrlForSpeed(latestBytesPerSec).first
                                val newUrl = updatedLive.getAutoUrlForSpeed(latestBytesPerSec).first
                                currentChannel = updatedLive
                                if (!newUrl.isNullOrBlank() && newUrl != oldUrl) {
                                    playChannel(updatedLive, forceRefreshStream = true)
                                }
                            }
                        }

                        if (hadPriorData) {
                            val summaryMsg = if (addedCount > 0) {
                                "Auto-updated: +$addedCount new channels synced!"
                            } else {
                                "Channels auto-updated from website API"
                            }
                            store.addNotification(
                                SavedNotification(
                                    id = "ch_auto_${System.currentTimeMillis()}",
                                    title = "Channels Auto-Updated",
                                    message = summaryMsg,
                                    link = null,
                                    timestamp = System.currentTimeMillis()
                                )
                            )
                            updateNotificationBadge()
                            Toast.makeText(this@MainActivity, summaryMsg, Toast.LENGTH_SHORT).show()
                        }
                    } else if (manual) {
                        startChannelHealthChecks(channels)
                        Toast.makeText(
                            this@MainActivity,
                            "All ${channels.size} channels up to date",
                            Toast.LENGTH_SHORT
                        ).show()
                    }
                }

                val remoteVersion = versionInfo?.version
                val savedV = store.getSavedVersion()
                if (!remoteVersion.isNullOrBlank() && remoteVersion != savedV) {
                    store.saveVersion(remoteVersion)
                    store.addNotification(
                        SavedNotification(
                            id = "ver_$remoteVersion",
                            title = "App Data Updated (v$remoteVersion)",
                            message = versionInfo.message ?: "Fresh channel links & updates synced from markoking.free.nf.",
                            link = versionInfo.resolvedDownloadUrl(),
                            timestamp = System.currentTimeMillis()
                        )
                    )
                    updateNotificationBadge()
                    if (manual || savedV != "1.0") {
                        Toast.makeText(
                            this@MainActivity,
                            "Auto-updated to v$remoteVersion (${channels.size} channels)",
                            Toast.LENGTH_SHORT
                        ).show()
                    }
                } else if (manual && channels.isEmpty()) {
                    Toast.makeText(this@MainActivity, "Synced from website", Toast.LENGTH_SHORT).show()
                }

                // Check for APK / App binary update if API provides app_version or apk_url
                checkAndPromptApkUpdate(versionInfo)
            } catch (_: Exception) {
                if (allChannels.isEmpty()) {
                    binding.offlineBanner.visibility = View.VISIBLE
                }
                if (manual) {
                    Toast.makeText(
                        this@MainActivity,
                        "Could not refresh channels right now.",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            } finally {
                keepSplashOnScreen = false
                binding.syncBar.visibility = View.GONE
                binding.swipeRefresh.isRefreshing = false
            }
        }
    }

    private fun checkAndPromptApkUpdate(info: VersionResponse?) {
        if (info == null || isFinishing || isDestroyed) return
        val downloadUrl = info.resolvedDownloadUrl()
        val remoteAppVer = info.appVersion?.trim().takeUnless { it.isNullOrBlank() } ?: return
        if (remoteAppVer == BuildConfig.VERSION_NAME) return
        if (updateDialogShownForVersion == remoteAppVer) return
        if (info.forceUpdate != true && store.getLastNotifiedAppUpdate() == remoteAppVer) return

        updateDialogShownForVersion = remoteAppVer
        store.saveLastNotifiedAppUpdate(remoteAppVer)

        val builder = MaterialAlertDialogBuilder(this, R.style.ThemeOverlay_MarkoKing_Dialog)
            .setTitle("New MarkoKING Live Tv Update (v$remoteAppVer)")
            .setMessage(
                info.message?.takeIf { it.isNotBlank() }
                    ?: "A new version of MarkoKING Live Tv is ready from markoking.free.nf."
            )
            .setCancelable(info.forceUpdate != true)

        if (!downloadUrl.isNullOrBlank()) {
            builder.setPositiveButton("Update Now") { _, _ ->
                try {
                    val target = if (downloadUrl.startsWith("http")) downloadUrl else "${MarkoApiClient.BASE_URL}/$downloadUrl"
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(target)))
                } catch (_: Exception) {
                    Toast.makeText(this, "Unable to open update link", Toast.LENGTH_SHORT).show()
                }
            }
        }
        if (info.forceUpdate != true) {
            builder.setNegativeButton("Later", null)
        }
        builder.show()
    }

    private fun startChannelHealthChecks(channels: List<RawChannel>) {
        if (!isOnline() || channels.isEmpty()) return
        channelCheckJob?.cancel()
        val activeNetwork = store.getNetwork()
        val prioritized = channels.sortedBy { if (it.network == activeNetwork) 0 else 1 }

        // Preserve already verified ONLINE badges so UI never flickers back to Checking
        var addedChecking = false
        prioritized.forEach { ch ->
            val key = ch.uniqueKey()
            if (!channelStatusMap.containsKey(key)) {
                channelStatusMap[key] = ChannelStatus.CHECKING
                addedChecking = true
            }
        }
        if (addedChecking) {
            channelAdapter.setChannelStatuses(channelStatusMap)
        }

        channelCheckJob = lifecycleScope.launch {
            val semaphore = Semaphore(4)
            prioritized.forEach { ch ->
                launch {
                    val key = ch.uniqueKey()
                    val status = semaphore.withPermit {
                        api.probeChannelStatus(ch)
                    }
                    // If verified online via actual playback recently (<5m) or currently active, keep Online
                    val recentlyPlayedOk =
                        (System.currentTimeMillis() - (verifiedOnlineAtMap[key] ?: 0L)) < 300_000L
                    val isCurrentlyLive =
                        currentChannel?.uniqueKey() == key && (hasLiveVideoFrame || player?.isPlaying == true)

                    val finalStatus = if (status == ChannelStatus.OFFLINE && (recentlyPlayedOk || isCurrentlyLive)) {
                        ChannelStatus.ONLINE
                    } else {
                        if (status == ChannelStatus.ONLINE) {
                            verifiedOnlineAtMap[key] = System.currentTimeMillis()
                        }
                        status
                    }
                    channelStatusMap[key] = finalStatus
                    channelAdapter.updateSingleStatus(key, finalStatus)
                    fsChannelAdapter.updateStatus(key, finalStatus)
                }
            }
        }
    }

    private fun renderCategoryChips() {
        val network = store.getNetwork()
        val networkChannels = allChannels.filter { it.network == network }
        val availableCats = networkChannels.map { it.mainCategory.lowercase() }.toSet()

        binding.chipGroupCategories.removeAllViews()
        categoryOrder.forEach { (key, label) ->
            if (key == "all" || key == "favorites" || key in availableCats) {
                val chip = Chip(this).apply {
                    text = label
                    isCheckable = true
                    isChecked = (key == selectedCategory)
                    setTextColor(
                        ContextCompat.getColor(
                            context,
                            if (isChecked) R.color.marko_black else R.color.marko_white
                        )
                    )
                    setChipBackgroundColorResource(
                        if (isChecked) R.color.marko_cyan else R.color.marko_surface_elevated
                    )
                    chipStrokeWidth = 1f
                    setChipStrokeColorResource(
                        if (isChecked) R.color.marko_cyan else R.color.marko_border
                    )
                    setOnClickListener {
                        selectedCategory = key
                        renderCategoryChips()
                        renderFilteredChannels(autoPlayFirst = false)
                    }
                }
                binding.chipGroupCategories.addView(chip)
            }
        }
    }

    private fun renderFilteredChannels(autoPlayFirst: Boolean) {
        val network = store.getNetwork()
        val recentOrder = store.getRecentChannelOrder()
        val favs = store.getFavoriteIds()

        val filtered = allChannels
            .filter { it.network == network }
            .filter {
                when (selectedCategory) {
                    "all" -> true
                    "favorites" -> it.id in favs
                    else -> it.mainCategory.equals(selectedCategory, ignoreCase = true)
                }
            }
            .filter { searchQuery.isEmpty() || it.name.contains(searchQuery, ignoreCase = true) }
            .sortedWith(
                compareBy<RawChannel>(
                    { if (it.id in favs) 0 else 1 },
                    {
                        val idx = recentOrder.indexOf(it.id)
                        if (idx == -1) Int.MAX_VALUE else idx
                    }
                )
            )

        visibleChannels = filtered
        channelAdapter.favoriteIds = favs
        channelAdapter.submitList(filtered)
        fsChannelAdapter.submit(filtered, currentChannel?.uniqueKey())

        binding.tvEmptyState.visibility = if (filtered.isEmpty() && allChannels.isNotEmpty()) View.VISIBLE else View.GONE

        if (autoPlayFirst && filtered.isNotEmpty()) {
            playChannel(filtered.first())
        }
    }

    private fun playChannel(channel: RawChannel, forceRefreshStream: Boolean = false) {
        val speedSnapshot = maxOf(latestBytesPerSec, bandwidthMeter.bitrateEstimate / 8L)
        val orderedLinks = channel.getOrderedPlayUrls(speedSnapshot)
        if (orderedLinks.isEmpty()) {
            Toast.makeText(this, "No playable link for ${channel.name}", Toast.LENGTH_SHORT).show()
            return
        }
        val (autoUrl, tierLabel) = orderedLinks.first()

        if (!forceRefreshStream && pendingChannel?.uniqueKey() == channel.uniqueKey()) {
            return
        }

        val livePlayer = player
        val canSeamlessSwitch =
            currentChannel != null &&
                (hasLiveVideoFrame || livePlayer?.isPlaying == true || livePlayer?.playbackState == Player.STATE_READY) &&
                (forceRefreshStream || currentChannel?.uniqueKey() != channel.uniqueKey())

        if (canSeamlessSwitch && standbyPlayer != null) {
            // Keep Channel A playing LIVE while Channel B pre-buffers silently in background!
            pendingChannel = channel
            pendingFailoverQueue = orderedLinks
            pendingFailoverIndex = 0
            pendingUrl = autoUrl
            pendingTierLabel = tierLabel
            pendingSwitchPercent = 14
            binding.pendingSwitchPill.visibility = View.VISIBLE
            binding.tvPendingSwitchText.text =
                "Preparing ${channel.name}… $pendingSwitchPercent% · ↓ $currentSpeedFormatted"
            mainHandler.removeCallbacks(pendingTickRunnable)
            mainHandler.postDelayed(pendingTickRunnable, 120L)

            applyNetworkAwareAutoTrackConstraints(standbyTrackSelector)
            standbyPlayer?.apply {
                volume = 0f
                prepareMediaOn(this, autoUrl)
            }
            return
        }

        // Initial playback or recovery from offline/stopped state: play directly with full animated loader
        cancelPendingSwitch()
        currentChannel = channel
        activeFailoverQueue = orderedLinks
        activeFailoverIndex = 0
        hasLiveVideoFrame = false
        isPlayerAutoAbr = true
        selectedQualityLabel = "Auto"
        channelAdapter.activeChannelKey = channel.uniqueKey()
        fsChannelAdapter.activeChannelKey = channel.uniqueKey()
        store.recordRecentChannel(channel.id)

        applyNetworkAwareAutoTrackConstraints(activeTrackSelector)

        binding.tvNowPlayingTitle.text = channel.name
        binding.tvPlayerChannelTitle.text = channel.name
        binding.btnQuality.text = "Auto · $tierLabel"

        playStreamUrlDirect(autoUrl)
    }

    private fun prepareMediaOn(exo: ExoPlayer, url: String) {
        val mediaItem = MediaItem.Builder()
            .setUri(url)
            .apply {
                if (url.contains(".m3u8", ignoreCase = true)) {
                    setMimeType(MimeTypes.APPLICATION_M3U8)
                }
            }
            .build()
        exo.setMediaItem(mediaItem)
        exo.prepare()
        exo.playWhenReady = true
    }

    private fun playStreamUrlDirect(url: String) {
        showPlayerLoader()
        player?.let { prepareMediaOn(it, url) }
    }

    private fun playStreamUrl(url: String) {
        playStreamUrlDirect(url)
    }

    private fun promoteStandbyToLive() {
        val nextCh = pendingChannel ?: return
        val newSlot = 1 - activeSlot
        val newPlayer = if (newSlot == 0) playerA else playerB
        val oldPlayer = if (activeSlot == 0) playerA else playerB
        val newView = if (newSlot == 0) binding.playerView else binding.playerViewStandby
        val oldView = if (activeSlot == 0) binding.playerView else binding.playerViewStandby

        activeFailoverQueue = pendingFailoverQueue
        activeFailoverIndex = pendingFailoverIndex
        pendingChannel = null
        pendingUrl = null
        pendingFailoverQueue = emptyList()
        pendingFailoverIndex = 0
        mainHandler.removeCallbacks(pendingTickRunnable)
        binding.pendingSwitchPill.visibility = View.GONE

        // Swap smoothly: bring prepared channel live, then silence & stop old channel
        newView.resizeMode = resizeModes[resizeModeIndex]
        newView.alpha = 1f
        oldView.alpha = 0f

        newPlayer?.volume = if (isMuted) 0f else 1f
        newPlayer?.setPlaybackSpeed(speedValues[speedIndex])

        oldPlayer?.apply {
            volume = 0f
            stop()
            clearMediaItems()
        }

        activeSlot = newSlot
        hasLiveVideoFrame = true
        currentChannel = nextCh
        isPlayerAutoAbr = true
        selectedQualityLabel = "Auto"
        channelAdapter.activeChannelKey = nextCh.uniqueKey()
        fsChannelAdapter.activeChannelKey = nextCh.uniqueKey()
        store.recordRecentChannel(nextCh.id)

        applyNetworkAwareAutoTrackConstraints(activeTrackSelector)

        binding.tvNowPlayingTitle.text = nextCh.name
        binding.tvPlayerChannelTitle.text = nextCh.name
        binding.btnQuality.text = "Auto · $pendingTierLabel"

        markChannelOnlineVerified(nextCh)

        hidePlayerLoader()
        binding.btnPlayPause.setImageResource(R.drawable.ic_pause_24)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        updateStyledSpeedViews()
    }

    private fun cancelPendingSwitch() {
        pendingChannel = null
        pendingUrl = null
        pendingFailoverQueue = emptyList()
        pendingFailoverIndex = 0
        mainHandler.removeCallbacks(pendingTickRunnable)
        binding.pendingSwitchPill.visibility = View.GONE
        standbyPlayer?.apply {
            volume = 0f
            stop()
            clearMediaItems()
        }
    }

    private fun showPlayerQualityDialog() {
        val exo = player ?: return
        val selector = activeTrackSelector ?: return
        val channel = currentChannel ?: return

        data class QualityChoice(
            val label: String,
            val action: () -> Unit
        )

        val choices = mutableListOf<QualityChoice>()
        choices.add(
            QualityChoice("Auto (Smart Network HD/SD)") {
                isPlayerAutoAbr = true
                selectedQualityLabel = "Auto"
                applyNetworkAwareAutoTrackConstraints(selector)
                val speedSnapshot = maxOf(latestBytesPerSec, bandwidthMeter.bitrateEstimate / 8L)
                val ordered = channel.getOrderedPlayUrls(speedSnapshot)
                if (ordered.isNotEmpty()) {
                    activeFailoverQueue = ordered
                    activeFailoverIndex = 0
                    binding.btnQuality.text = "Auto · ${ordered.first().second}"
                    playStreamUrl(ordered.first().first)
                }
            }
        )

        val tracks = exo.currentTracks
        for (group in tracks.groups) {
            if (group.type == C.TRACK_TYPE_VIDEO) {
                for (i in 0 until group.length) {
                    if (!group.isTrackSupported(i)) continue
                    val format = group.getTrackFormat(i)
                    val height = format.height
                    if (height <= 0) continue
                    val kbps = if (format.bitrate > 0) " (${format.bitrate / 1000} kbps)" else ""
                    val label = "${height}p$kbps"
                    choices.add(
                        QualityChoice(label) {
                            isPlayerAutoAbr = false
                            selectedQualityLabel = "${height}p"
                            selector.setParameters(
                                selector.buildUponParameters()
                                    .setOverrideForType(TrackSelectionOverride(group.mediaTrackGroup, i))
                            )
                            binding.btnQuality.text = "${height}p"
                        }
                    )
                }
            }
        }

        val extraLinks = channel.buildQualityLinks()
        if (extraLinks.size > 1) {
            extraLinks.forEach { (key, url) ->
                choices.add(
                    QualityChoice("Source: $key") {
                        isPlayerAutoAbr = false
                        selectedQualityLabel = key
                        selector.setParameters(
                            selector.buildUponParameters().clearOverridesOfType(C.TRACK_TYPE_VIDEO)
                        )
                        activeFailoverQueue = listOf(url to key) + channel.getOrderedPlayUrls(latestBytesPerSec).filter { it.first != url }
                        activeFailoverIndex = 0
                        binding.btnQuality.text = key
                        playStreamUrl(url)
                    }
                )
            }
        }

        val labels = choices.map { it.label }.toTypedArray()
        val checkedIdx = if (isPlayerAutoAbr) 0 else choices.indexOfFirst {
            it.label.startsWith(selectedQualityLabel) || it.label.endsWith(selectedQualityLabel)
        }.coerceAtLeast(0)

        MaterialAlertDialogBuilder(this, R.style.ThemeOverlay_MarkoKing_Dialog)
            .setTitle("Player Video Quality — ${channel.name}")
            .setSingleChoiceItems(labels, checkedIdx) { dialog, which ->
                choices[which].action.invoke()
                dialog.dismiss()
            }
            .show()
    }

    private fun applyFullscreenState(fullscreen: Boolean, lockSensor: Boolean) {
        isFullscreen = fullscreen
        if (fullscreen) {
            binding.headerBar.visibility = View.GONE
            binding.controlsAndListContainer.visibility = View.GONE
            binding.btnFsChannels.visibility = View.VISIBLE
            binding.btnFullscreen.setImageResource(R.drawable.ic_fullscreen_exit_24)

            val lp = binding.playerContainer.layoutParams
            lp.height = ViewGroup.LayoutParams.MATCH_PARENT
            binding.playerContainer.layoutParams = lp

            if (lockSensor) {
                requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
            }
            hideSystemBars()
        } else {
            binding.fsChannelDrawer.visibility = View.GONE
            binding.headerBar.visibility = View.VISIBLE
            binding.controlsAndListContainer.visibility = View.VISIBLE
            binding.btnFsChannels.visibility = View.GONE
            binding.btnFullscreen.setImageResource(R.drawable.ic_fullscreen_24)

            val lp = binding.playerContainer.layoutParams
            lp.height = resources.getDimensionPixelSize(R.dimen.player_portrait_height)
            binding.playerContainer.layoutParams = lp

            if (lockSensor) {
                requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_FULL_SENSOR
            }
            showSystemBars()
        }
        showControlsTemporarily()
    }

    private fun toggleFullscreenDrawer() {
        val visible = binding.fsChannelDrawer.visibility == View.VISIBLE
        binding.fsChannelDrawer.visibility = if (visible) View.GONE else View.VISIBLE
    }

    private fun enterPipSafely() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val params = PictureInPictureParams.Builder()
                .setAspectRatio(Rational(16, 9))
                .build()
            enterPictureInPictureMode(params)
        }
    }

    override fun onPictureInPictureModeChanged(
        isInPictureInPictureMode: Boolean,
        newConfig: Configuration
    ) {
        super.onPictureInPictureModeChanged(isInPictureInPictureMode, newConfig)
        if (isInPictureInPictureMode) {
            setControlsVisible(false)
            binding.headerBar.visibility = View.GONE
            binding.controlsAndListContainer.visibility = View.GONE
        } else if (!isFullscreen) {
            binding.headerBar.visibility = View.VISIBLE
            binding.controlsAndListContainer.visibility = View.VISIBLE
        }
    }

    private fun ensureUserRegistrationAndWelcome() {
        val existingName = store.getUsername()
        val existingId = store.getUserId()
        if (!existingName.isNullOrBlank() && !existingId.isNullOrBlank()) {
            lifecycleScope.launch {
                try {
                    api.fetchTotalUsers()
                } catch (_: Exception) {
                }
            }
            if (!store.isWelcomeHidden()) {
                mainHandler.postDelayed({ showWelcomeDialog() }, 500L)
            }
            return
        }

        val dialogView = LayoutInflater.from(this).inflate(R.layout.dialog_user_register, null)
        val etName = dialogView.findViewById<EditText>(R.id.etUsername)

        val dialog = MaterialAlertDialogBuilder(this, R.style.ThemeOverlay_MarkoKing_Dialog)
            .setView(dialogView)
            .setCancelable(false)
            .setPositiveButton("Continue", null)
            .create()

        dialog.setOnShowListener {
            dialog.getButton(android.app.AlertDialog.BUTTON_POSITIVE).setOnClickListener {
                val name = etName.text.toString().trim()
                if (name.length < 3) {
                    etName.error = "Enter at least 3 characters"
                    return@setOnClickListener
                }
                val newId = Random.nextInt(100000, 999999).toString()
                store.saveUser(newId, name)
                dialog.dismiss()
                lifecycleScope.launch {
                    try {
                        api.registerUserAndGetCount(name, newId)
                    } catch (_: Exception) {
                    }
                    showWelcomeDialog()
                }
            }
        }
        dialog.show()
    }

    private fun showWelcomeDialog() {
        if (isFinishing || isDestroyed) return
        val view = LayoutInflater.from(this).inflate(R.layout.dialog_welcome, null)
        val tvInfo = view.findViewById<TextView>(R.id.tvWelcomeUserInfo)
        val btnWa = view.findViewById<View>(R.id.btnWelcomeWhatsapp)
        val btnShare = view.findViewById<View>(R.id.btnWelcomeShare)
        val cbHide = view.findViewById<CheckBox>(R.id.cbDontShowWelcome)

        val name = store.getUsername() ?: "Guest"
        val total = store.getTotalUsers()
        tvInfo.text = if (total > 0) "Hi, $name · $total Family Members" else "Hi, $name · Live TV Ready"

        btnWa.setOnClickListener {
            openWhatsappChannel()
        }

        btnShare.setOnClickListener {
            shareApp()
        }

        MaterialAlertDialogBuilder(this, R.style.ThemeOverlay_MarkoKing_Dialog)
            .setView(view)
            .setPositiveButton("Start Watching") { _, _ ->
                if (cbHide.isChecked) {
                    store.setWelcomeHidden(true)
                }
            }
            .show()
    }

    private fun startAdminPolling() {
        updateNotificationBadge()
        adminPollingJob?.cancel()
        adminPollingJob = lifecycleScope.launch {
            while (isActive) {
                val userId = store.getUserId()
                if (!userId.isNullOrBlank() && isOnline()) {
                    try {
                        val popups = api.checkAdminPopups(userId)
                        for (p in popups) {
                            if (p.id.isBlank() || !store.isPopupSeen(p.id)) {
                                if (p.id.isNotBlank()) store.markPopupSeen(p.id)
                                val title = if (p.target == "all") "Admin Announcement" else "Admin Reply"
                                store.addNotification(
                                    SavedNotification(
                                        id = p.id.ifBlank { System.currentTimeMillis().toString() },
                                        title = title,
                                        message = p.msg,
                                        link = p.link,
                                        timestamp = System.currentTimeMillis()
                                    )
                                )
                                updateNotificationBadge()
                                showAdminPopupDialog(p, title)
                                api.markPopupRead(userId, p.id)
                                break
                            }
                        }
                    } catch (_: Exception) {
                    }
                }
                delay(12_000L)
            }
        }
    }

    private fun showAdminPopupDialog(popup: AdminPopup, title: String) {
        if (isFinishing || isDestroyed) return
        val view = LayoutInflater.from(this).inflate(R.layout.dialog_admin_popup, null)
        val tvTitle = view.findViewById<TextView>(R.id.tvPopupTitle)
        val tvBody = view.findViewById<TextView>(R.id.tvPopupMessage)
        val ivMedia = view.findViewById<ImageView>(R.id.ivPopupMedia)
        val etReply = view.findViewById<EditText>(R.id.etQuickReply)
        val btnOpenLink = view.findViewById<View>(R.id.btnOpenPopupLink)

        tvTitle.text = title
        tvBody.text = popup.msg

        if (popup.mediaType == "image" && !popup.mediaUrl.isNullOrBlank()) {
            ivMedia.visibility = View.VISIBLE
            ivMedia.load(popup.mediaUrl)
        } else {
            ivMedia.visibility = View.GONE
        }

        if (!popup.link.isNullOrBlank()) {
            btnOpenLink.visibility = View.VISIBLE
            btnOpenLink.setOnClickListener {
                val target = if (popup.link.startsWith("http")) popup.link else "https://${popup.link}"
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(target)))
            }
        } else {
            btnOpenLink.visibility = View.GONE
        }

        MaterialAlertDialogBuilder(this, R.style.ThemeOverlay_MarkoKing_Dialog)
            .setView(view)
            .setNegativeButton("Close", null)
            .setPositiveButton("Send Reply") { _, _ ->
                val reply = etReply.text.toString().trim()
                if (reply.isNotEmpty()) {
                    val user = store.getUsername() ?: "Guest"
                    val uid = store.getUserId() ?: "000000"
                    lifecycleScope.launch {
                        val ok = api.sendChat(user, uid, "", "Reply from Pop-up: $reply")
                        Toast.makeText(
                            this@MainActivity,
                            if (ok) "Reply sent to Admin!" else "Failed to send reply",
                            Toast.LENGTH_SHORT
                        ).show()
                    }
                }
            }
            .show()
    }

    private fun showNotificationsDialog() {
        store.markAllNotificationsRead()
        updateNotificationBadge()

        val items = store.getNotifications()
        val message = if (items.isEmpty()) {
            "No admin notifications yet. Announcements and updates from markoking.free.nf appear here."
        } else {
            items.joinToString("\n\n") { "• ${it.title}\n  ${it.message}" }
        }

        val totalUsers = store.getTotalUsers()
        val subtitle = if (totalUsers > 0) "Notifications · $totalUsers Total Users" else "Notifications"

        MaterialAlertDialogBuilder(this, R.style.ThemeOverlay_MarkoKing_Dialog)
            .setTitle(subtitle)
            .setMessage(message)
            .setPositiveButton("Close", null)
            .show()
    }

    private fun showAdminChatDialog() {
        val view = LayoutInflater.from(this).inflate(R.layout.dialog_admin_chat, null)
        val container = view.findViewById<LinearLayout>(R.id.chatMessagesContainer)
        val etWa = view.findViewById<EditText>(R.id.etChatWhatsapp)
        val etMsg = view.findViewById<EditText>(R.id.etChatMessage)
        val btnSend = view.findViewById<View>(R.id.btnSendChat)

        val user = store.getUsername() ?: "Guest"
        val uid = store.getUserId() ?: "000000"

        fun loadMessages() {
            lifecycleScope.launch {
                try {
                    val chats = api.fetchChatHistory(uid)
                    container.removeAllViews()
                    if (chats.isEmpty()) {
                        val emptyTv = TextView(this@MainActivity).apply {
                            text = "No messages yet. Ask admin anything!"
                            setTextColor(ContextCompat.getColor(context, R.color.marko_muted))
                            textSize = 13f
                        }
                        container.addView(emptyTv)
                    } else {
                        chats.forEach { c ->
                            val tv = TextView(this@MainActivity).apply {
                                text = if (c.fromAdmin) "Admin: ${c.msg}" else "You: ${c.msg}"
                                setTextColor(
                                    ContextCompat.getColor(
                                        context,
                                        if (c.fromAdmin) R.color.marko_cyan else R.color.marko_white
                                    )
                                )
                                textSize = 13f
                                setPadding(18, 12, 18, 12)
                            }
                            container.addView(tv)
                        }
                    }
                } catch (_: Exception) {
                }
            }
        }

        loadMessages()

        btnSend.setOnClickListener {
            val msg = etMsg.text.toString().trim()
            val wa = etWa.text.toString().trim()
            if (msg.isEmpty()) {
                etMsg.error = "Write a message"
                return@setOnClickListener
            }
            btnSend.isEnabled = false
            lifecycleScope.launch {
                val ok = api.sendChat(user, uid, wa, msg)
                btnSend.isEnabled = true
                if (ok) {
                    etMsg.setText("")
                    loadMessages()
                    Toast.makeText(this@MainActivity, "Message sent to Admin!", Toast.LENGTH_SHORT).show()
                } else {
                    Toast.makeText(this@MainActivity, "Unable to send message.", Toast.LENGTH_SHORT).show()
                }
            }
        }

        MaterialAlertDialogBuilder(this, R.style.ThemeOverlay_MarkoKing_Dialog)
            .setTitle("Admin Support & Feedback ($user · ID $uid)")
            .setView(view)
            .setNegativeButton("Close", null)
            .show()
    }

    private fun updateNotificationBadge() {
        val count = store.getUnreadNotificationCount()
        binding.tvNotifBadge.visibility = if (count > 0) View.VISIBLE else View.GONE
        binding.tvNotifBadge.text = count.toString()
    }

    private fun setupBackHandler() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (binding.fsChannelDrawer.visibility == View.VISIBLE) {
                    binding.fsChannelDrawer.visibility = View.GONE
                    return
                }
                if (isFullscreen) {
                    applyFullscreenState(false, lockSensor = true)
                    return
                }
                MaterialAlertDialogBuilder(this@MainActivity, R.style.ThemeOverlay_MarkoKing_Dialog)
                    .setTitle(R.string.exit_dialog_title)
                    .setMessage(R.string.exit_dialog_message)
                    .setNegativeButton(R.string.exit_dialog_stay, null)
                    .setPositiveButton(R.string.exit_dialog_exit) { _, _ -> finish() }
                    .show()
            }
        })
    }

    private fun hideSystemBars() {
        val controller = WindowCompat.getInsetsController(window, window.decorView)
        controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.hide(WindowInsetsCompat.Type.systemBars())
        ViewCompat.requestApplyInsets(binding.rootContainer)
    }

    private fun showSystemBars() {
        val controller = WindowCompat.getInsetsController(window, window.decorView)
        controller.show(WindowInsetsCompat.Type.systemBars())
        ViewCompat.requestApplyInsets(binding.rootContainer)
    }

    private fun isOnline(): Boolean {
        val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val net = cm.activeNetwork ?: return false
        val caps = cm.getNetworkCapabilities(net) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }

    override fun onResume() {
        super.onResume()
        binding.markoLiveBackdrop.setAnimationsActive(true)
        if (isOnline() && System.currentTimeMillis() - lastAutoSyncAtMs > 15_000L) {
            syncFromWebsite(manual = false)
        }
    }

    override fun onPause() {
        super.onPause()
        binding.markoLiveBackdrop.setAnimationsActive(false)
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N || !isInPictureInPictureMode) {
            player?.pause()
            cancelPendingSwitch()
        }
    }

    override fun onDestroy() {
        adminPollingJob?.cancel()
        autoSyncJob?.cancel()
        channelCheckJob?.cancel()
        mainHandler.removeCallbacksAndMessages(null)
        playerA?.release()
        playerB?.release()
        playerA = null
        playerB = null
        super.onDestroy()
    }
}
