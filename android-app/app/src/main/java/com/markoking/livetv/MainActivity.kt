package com.markoking.livetv

import android.animation.Animator
import android.animation.AnimatorListenerAdapter
import android.animation.AnimatorSet
import android.animation.ObjectAnimator
import android.animation.PropertyValuesHolder
import android.animation.ValueAnimator
import android.app.PictureInPictureParams
import android.content.Context
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.drawable.ColorDrawable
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
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.view.animation.DecelerateInterpolator
import android.view.animation.LinearInterpolator
import android.view.animation.OvershootInterpolator
import android.widget.CheckBox
import android.widget.EditText
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.annotation.OptIn
import androidx.appcompat.app.AlertDialog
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
import com.google.gson.Gson
import com.google.gson.reflect.TypeToken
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

    // Account IP Binding, Warning, Ban Lock, Watch Telemetry State
    private var isUserBlocked = false
    private var totalWatchSeconds: Long = 0L
    private var pendingWatchDelta: Int = 0
    private val channelWatchHistory = LinkedHashMap<String, Long>()
    private var registerDialog: AlertDialog? = null
    private var welcomeDialog: AlertDialog? = null
    private var isLifecyclePaused = false
    private val preloaderAnimators = mutableListOf<Animator>()
    private var headerLiveDotAnimator: Animator? = null
    private var isPreloaderDismissed = false

    private var adminPollingJob: Job? = null
    private var autoSyncJob: Job? = null
    private var channelCheckJob: Job? = null
    private var heartbeatJob: Job? = null
    private var watchTickJob: Job? = null
    private var activeChatPollJob: Job? = null
    private var lastChannelsSignature: String = ""
    private var lastAutoSyncAtMs: Long = 0L
    private var updateDialogShownForVersion: String = ""
    private val channelStatusMap = mutableMapOf<String, ChannelStatus>()
    private val verifiedOnlineAtMap = mutableMapOf<String, Long>()

    private var lastRxBytes: Long = TrafficStats.UNSUPPORTED.toLong()
    private var lastSpeedTickMs: Long = 0L
    private var latestBytesPerSec: Long = 0L
    private var currentSpeedFormatted: String = "0 KB/s"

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
        "recent" to "Recent",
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

        totalWatchSeconds = store.getWatchSeconds()
        channelWatchHistory.putAll(store.getChannelHistory())

        mainHandler.postDelayed({ keepSplashOnScreen = false }, 220L)

        setupSystemBars()
        startHolographicPreloader()
        setupPlayer()
        setupMxControls()
        setupChannelGrid()
        setupHeaderActions()
        setupTickerAndTelemetryViews()
        setupSearchAndRefresh()
        setupBackHandler()

        loadInitialData()
        startServerAccountAndRegistrationFlow()
        startAdminPolling()
        startAutoSyncPolling()
        startWatchAndHeartbeatLoops()
        startPerSecondSpeedMeter()

        applyFullscreenState(
            resources.configuration.orientation == Configuration.ORIENTATION_LANDSCAPE,
            lockSensor = false
        )
    }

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
        ViewCompat.setOnApplyWindowInsetsListener(binding.blockedOverlay) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }
    }

    private fun setupTickerAndTelemetryViews() {
        applyLiveTicker(store.getTickerText())
        updateTelemetryViews()
        updateChatUnreadBadge()

        binding.tvWatchTimePill.setOnClickListener {
            showAccountWatchDialog()
        }

        binding.btnAckWarning.setOnClickListener {
            acknowledgeWarning()
        }

        attachStylishButtonAnimation(binding.btnNowReload)
        binding.btnNowReload.setOnClickListener {
            val ch = currentChannel ?: return@setOnClickListener
            Toast.makeText(this, "Reconnecting ${ch.name}…", Toast.LENGTH_SHORT).show()
            playChannel(ch, forceRefreshStream = true)
        }

        attachStylishButtonAnimation(binding.btnNowFav)
        binding.btnNowFav.setOnClickListener {
            val ch = currentChannel ?: return@setOnClickListener
            toggleChannelFavorite(ch)
        }

        binding.btnRequestChannelChat.setOnClickListener {
            val prefill = if (searchQuery.isNotBlank()) {
                "Please add channel: $searchQuery"
            } else {
                "Please add channel: "
            }
            showAdminChatDialog(prefill = prefill)
        }

        binding.btnBlockedSupport.setOnClickListener {
            val uid = store.getUserId() ?: "000000"
            showAdminChatDialog(prefill = "Account Appeal (#$uid): ")
        }

        binding.btnBlockedRetry.setOnClickListener {
            Toast.makeText(this, "Checking account status…", Toast.LENGTH_SHORT).show()
            verifyServerAccountAndStatus(showToastIfUnblocked = true)
        }
    }

    private fun applyLiveTicker(text: String?) {
        val clean = text?.trim().orEmpty()
        if (clean.isNotEmpty()) {
            store.saveTickerText(clean)
            binding.tvLiveTicker.text = clean
        } else {
            binding.tvLiveTicker.text = store.getTickerText()
        }
        binding.tvLiveTicker.isSelected = true
    }

    private fun updateTelemetryViews() {
        binding.tvWatchTimePill.text = LocalStore.formatWatchDuration(totalWatchSeconds)
    }

    private fun updateChatUnreadBadge() {
        binding.tvMoreUnreadDot.visibility = if (store.hasUnreadAdminChat()) View.VISIBLE else View.GONE
    }

    private fun updateNowPlayingBar(channel: RawChannel?) {
        if (channel == null) {
            binding.tvNowPlayingTitle.text = "Channels"
            binding.btnNowFav.setImageResource(R.drawable.ic_star_border_24)
            return
        }
        binding.tvNowPlayingTitle.text = channel.name
        val isFav = channel.id in store.getFavoriteIds()
        binding.btnNowFav.setImageResource(
            if (isFav) R.drawable.ic_star_24 else R.drawable.ic_star_border_24
        )
    }

    private fun toggleChannelFavorite(channel: RawChannel) {
        val added = store.toggleFavorite(channel.id)
        channelAdapter.favoriteIds = store.getFavoriteIds()
        updateNowPlayingBar(currentChannel)
        renderCategoryChips()
        if (selectedCategory == "favorites") renderFilteredChannels(autoPlayFirst = false)
        Toast.makeText(
            this,
            if (added) "${channel.name} added to Favorites" else "${channel.name} removed from Favorites",
            Toast.LENGTH_SHORT
        ).show()
        lifecycleScope.launch { sendHeartbeatNow() }
    }

    private fun setupPlayer() {
        bandwidthMeter = DefaultBandwidthMeter.Builder(this).build()

        fun createDedicatedTrackSelector(): DefaultTrackSelector {
            val adaptiveFactory = AdaptiveTrackSelection.Factory(
                1_500,
                2_500,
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
            return DefaultLoadControl.Builder()
                .setBufferDurationsMs(
                    1_200,
                    18_000,
                    150,
                    450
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
                            if (isUserBlocked) {
                                exo.pause()
                                return
                            }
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
                                if (playbackState == Player.STATE_READY && pendingChannel != null) {
                                    promoteStandbyToLive()
                                }
                            }
                        }

                        override fun onRenderedFirstFrame() {
                            if (isUserBlocked) return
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
                            if (isPlaying && !isUserBlocked) {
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
                            if (isUserBlocked) return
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
            estBps <= 0L || kbPerSec >= 220.0 -> Int.MAX_VALUE
            kbPerSec >= 90.0 -> 1_600_000
            else -> 700_000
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
        if (isUserBlocked) return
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
                if (controlsVisible && !isControlsLocked && !isUserBlocked) {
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
                if (isUserBlocked) return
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
            if (isUserBlocked) return@setOnClickListener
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
            if (isUserBlocked) return@setOnClickListener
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
        if (isUserBlocked || visibleChannels.isEmpty()) return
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
            onFavoriteToggle = { channel -> toggleChannelFavorite(channel) }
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

    private fun attachStylishButtonAnimation(view: View) {
        view.setOnTouchListener { v, event ->
            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    v.animate()
                        .scaleX(0.92f)
                        .scaleY(0.92f)
                        .alpha(0.88f)
                        .setDuration(85L)
                        .setInterpolator(DecelerateInterpolator())
                        .start()
                }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                    v.animate()
                        .scaleX(1f)
                        .scaleY(1f)
                        .alpha(1f)
                        .setDuration(200L)
                        .setInterpolator(OvershootInterpolator(1.6f))
                        .start()
                }
            }
            false
        }
    }

    private fun popView(view: View) {
        view.animate().cancel()
        view.scaleX = 0.88f
        view.scaleY = 0.88f
        view.animate()
            .scaleX(1f)
            .scaleY(1f)
            .setDuration(260L)
            .setInterpolator(OvershootInterpolator(1.7f))
            .start()
    }

    private fun startHolographicPreloader() {
        if (isPreloaderDismissed) return
        binding.preloaderOverlay.visibility = View.VISIBLE
        binding.preloaderOverlay.alpha = 1f

        val outerSpin = ObjectAnimator.ofFloat(binding.ivPreloaderRingOuter, View.ROTATION, 0f, 360f).apply {
            duration = 1400L
            repeatCount = ValueAnimator.INFINITE
            interpolator = LinearInterpolator()
            start()
        }
        val innerSpin = ObjectAnimator.ofFloat(binding.ivPreloaderRingInner, View.ROTATION, 360f, 0f).apply {
            duration = 1900L
            repeatCount = ValueAnimator.INFINITE
            interpolator = LinearInterpolator()
            start()
        }
        val logoPulse = ObjectAnimator.ofPropertyValuesHolder(
            binding.ivPreloaderLogo,
            PropertyValuesHolder.ofFloat(View.SCALE_X, 0.96f, 1.05f),
            PropertyValuesHolder.ofFloat(View.SCALE_Y, 0.96f, 1.05f)
        ).apply {
            duration = 900L
            repeatCount = ValueAnimator.INFINITE
            repeatMode = ValueAnimator.REVERSE
            start()
        }
        val progressAnim = ValueAnimator.ofInt(15, 100).apply {
            duration = 1250L
            interpolator = DecelerateInterpolator()
            addUpdateListener { anim ->
                val p = anim.animatedValue as Int
                binding.pbPreloader.progress = p
                binding.tvPreloaderStatus.text = "Initializing System: $p%"
            }
            addListener(object : AnimatorListenerAdapter() {
                override fun onAnimationEnd(animation: Animator) {
                    hidePreloaderSmoothly()
                }
            })
            start()
        }
        preloaderAnimators.clear()
        preloaderAnimators.addAll(listOf(outerSpin, innerSpin, logoPulse, progressAnim))
    }

    private fun hidePreloaderSmoothly() {
        if (isPreloaderDismissed) return
        isPreloaderDismissed = true
        binding.preloaderOverlay.animate()
            .alpha(0f)
            .scaleX(1.04f)
            .scaleY(1.04f)
            .setDuration(320L)
            .withEndAction {
                preloaderAnimators.forEach { it.cancel() }
                preloaderAnimators.clear()
                binding.preloaderOverlay.visibility = View.GONE
            }
            .start()
    }

    private fun hidePreloaderImmediately() {
        if (isPreloaderDismissed && binding.preloaderOverlay.visibility == View.GONE) return
        isPreloaderDismissed = true
        preloaderAnimators.forEach { it.cancel() }
        preloaderAnimators.clear()
        binding.preloaderOverlay.animate().cancel()
        binding.preloaderOverlay.visibility = View.GONE
    }

    private fun setupHeaderActions() {
        updateNetworkButtonText(animatePop = false)

        headerLiveDotAnimator?.cancel()
        headerLiveDotAnimator = ObjectAnimator.ofPropertyValuesHolder(
            binding.vLiveStatusDot,
            PropertyValuesHolder.ofFloat(View.SCALE_X, 1f, 0.80f),
            PropertyValuesHolder.ofFloat(View.SCALE_Y, 1f, 0.80f),
            PropertyValuesHolder.ofFloat(View.ALPHA, 1f, 0.42f)
        ).apply {
            duration = 900L
            repeatCount = ValueAnimator.INFINITE
            repeatMode = ValueAnimator.REVERSE
            start()
        }

        attachStylishButtonAnimation(binding.btnNetworkSwitch)
        attachStylishButtonAnimation(binding.btnNotifications)
        attachStylishButtonAnimation(binding.btnMoreMenu)
        attachStylishButtonAnimation(binding.tvWatchTimePill)

        binding.btnNetworkSwitch.setOnClickListener {
            val next = if (store.getNetwork() == "jazz_tv") "zong_tv" else "jazz_tv"
            store.saveNetwork(next)
            updateNetworkButtonText(animatePop = true)
            selectedCategory = "all"
            renderCategoryChips()
            renderFilteredChannels(autoPlayFirst = true)
            Toast.makeText(
                this,
                if (next == "jazz_tv") "Switched to Jazz TV" else "Switched to Zong TV",
                Toast.LENGTH_SHORT
            ).show()
            lifecycleScope.launch { sendHeartbeatNow() }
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
        if (store.hasUnreadAdminChat()) {
            popup.menu.findItem(R.id.menu_chats)?.title = "Chats (New Reply ●)"
        }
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
                R.id.menu_account -> {
                    showAccountWatchDialog()
                    true
                }
                R.id.menu_chats -> {
                    showAdminChatDialog()
                    true
                }
                R.id.menu_sleep_timer -> {
                    showSleepTimerDialog()
                    true
                }
                R.id.menu_channels_load -> {
                    Toast.makeText(this, "Loading & checking live channels…", Toast.LENGTH_SHORT).show()
                    syncFromWebsite(manual = true)
                    true
                }
                R.id.menu_whatsapp_channel -> {
                    openWhatsappChannel()
                    true
                }
                R.id.menu_share_app -> {
                    shareApp()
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

    private fun updateNetworkButtonText(animatePop: Boolean = true) {
        binding.btnNetworkSwitch.text = if (store.getNetwork() == "jazz_tv") "Jazz TV" else "Zong TV"
        if (animatePop) popView(binding.btnNetworkSwitch)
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

    private fun loadBundledFallbackChannels(): List<RawChannel> {
        return try {
            val raw = assets.open("channels_fallback.json").bufferedReader().use { it.readText() }
            val type = object : TypeToken<List<RawChannel>>() {}.type
            val parsed: List<RawChannel> = Gson().fromJson(raw, type) ?: emptyList()
            parsed.filter { !it.hidden }
        } catch (_: Exception) {
            emptyList()
        }
    }

    private fun loadInitialData() {
        val saved = store.getSavedChannels().filter { !it.hidden }
        val initial = saved.ifEmpty {
            val bundled = loadBundledFallbackChannels()
            if (bundled.isNotEmpty()) store.saveChannels(bundled)
            bundled
        }

        if (initial.isNotEmpty()) {
            allChannels = initial
            lastChannelsSignature = initial.joinToString("||") { it.contentSignature() }
            keepSplashOnScreen = false
            binding.offlineBanner.visibility = View.GONE
            renderCategoryChips()
            renderFilteredChannels(autoPlayFirst = true)
            if (isOnline()) {
                startChannelHealthChecks(initial)
            }
        }

        if (isOnline()) {
            syncFromWebsite(manual = false)
        } else if (initial.isEmpty()) {
            keepSplashOnScreen = false
            binding.offlineBanner.visibility = View.VISIBLE
        } else {
            binding.offlineBanner.visibility = View.VISIBLE
            binding.tvOfflineBannerText.text = getString(R.string.offline_cached_mode)
        }
    }

    private fun startAutoSyncPolling() {
        autoSyncJob?.cancel()
        autoSyncJob = lifecycleScope.launch {
            while (isActive) {
                delay(30_000L)
                if (isOnline() && !isUserBlocked) {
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
                versionInfo?.tickerText?.let { applyLiveTicker(it) }

                val channels = api.fetchChannels().filter { !it.hidden }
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

                        currentChannel?.let { liveCh ->
                            val updatedLive = channels.firstOrNull { it.uniqueKey() == liveCh.uniqueKey() }
                            if (updatedLive != null && updatedLive.contentSignature() != liveCh.contentSignature()) {
                                val oldUrl = liveCh.getAutoUrlForSpeed(latestBytesPerSec).first
                                val newUrl = updatedLive.getAutoUrlForSpeed(latestBytesPerSec).first
                                currentChannel = updatedLive
                                updateNowPlayingBar(updatedLive)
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
                    if (manual || savedV != "7.1") {
                        Toast.makeText(
                            this@MainActivity,
                            "Auto-updated to v$remoteVersion (${channels.size} channels)",
                            Toast.LENGTH_SHORT
                        ).show()
                    }
                } else if (manual && channels.isEmpty()) {
                    Toast.makeText(this@MainActivity, "Synced from website", Toast.LENGTH_SHORT).show()
                }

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
        if (info == null || isFinishing || isDestroyed || isUserBlocked) return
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
        val networkChannels = allChannels.filter { !it.hidden && it.network == network }
        val availableCats = networkChannels.map { it.mainCategory.lowercase() }.toSet()
        val networkIds = networkChannels.map { it.id }.toSet()
        val hasRecent = store.getRecentChannelOrder().any { it in networkIds }

        binding.chipGroupCategories.removeAllViews()
        categoryOrder.forEach { (key, label) ->
            val shouldShow = when (key) {
                "all", "favorites" -> true
                "recent" -> hasRecent
                else -> key in availableCats
            }
            if (shouldShow) {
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
                    attachStylishButtonAnimation(this)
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

        val baseList = allChannels
            .filter { !it.hidden && it.network == network }
            .filter {
                when (selectedCategory) {
                    "all" -> true
                    "recent" -> it.id in recentOrder
                    "favorites" -> it.id in favs
                    else -> it.mainCategory.equals(selectedCategory, ignoreCase = true)
                }
            }
            .filter { searchQuery.isEmpty() || it.name.contains(searchQuery, ignoreCase = true) }

        val filtered = if (selectedCategory == "recent") {
            baseList.sortedBy {
                val idx = recentOrder.indexOf(it.id)
                if (idx == -1) Int.MAX_VALUE else idx
            }
        } else {
            baseList.sortedWith(
                compareBy<RawChannel>(
                    { if (it.id in favs) 0 else 1 },
                    {
                        val idx = recentOrder.indexOf(it.id)
                        if (idx == -1) Int.MAX_VALUE else idx
                    }
                )
            )
        }

        visibleChannels = filtered
        channelAdapter.favoriteIds = favs
        channelAdapter.submitList(filtered)
        fsChannelAdapter.submit(filtered, currentChannel?.uniqueKey())

        binding.emptyStateContainer.visibility =
            if (filtered.isEmpty() && allChannels.isNotEmpty()) View.VISIBLE else View.GONE

        if (autoPlayFirst && filtered.isNotEmpty() && !isUserBlocked) {
            val lastId = store.getLastChannelId()
            val resumeCh = lastId?.let { id -> filtered.firstOrNull { it.id == id } }
            playChannel(resumeCh ?: filtered.first())
        }
    }

    private fun playChannel(channel: RawChannel, forceRefreshStream: Boolean = false) {
        if (isUserBlocked) return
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
        store.saveLastChannelId(channel.id)

        applyNetworkAwareAutoTrackConstraints(activeTrackSelector)

        updateNowPlayingBar(channel)
        binding.tvPlayerChannelTitle.text = channel.name
        binding.btnQuality.text = "Auto · $tierLabel"

        playStreamUrlDirect(autoUrl)
        lifecycleScope.launch { sendHeartbeatNow() }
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
        if (isUserBlocked) {
            cancelPendingSwitch()
            return
        }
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
        store.saveLastChannelId(nextCh.id)

        applyNetworkAwareAutoTrackConstraints(activeTrackSelector)

        updateNowPlayingBar(nextCh)
        binding.tvPlayerChannelTitle.text = nextCh.name
        binding.btnQuality.text = "Auto · $pendingTierLabel"

        markChannelOnlineVerified(nextCh)

        hidePlayerLoader()
        binding.btnPlayPause.setImageResource(R.drawable.ic_pause_24)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        updateStyledSpeedViews()
        lifecycleScope.launch { sendHeartbeatNow() }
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
            binding.warningBanner.visibility = View.GONE
            binding.tickerBar.visibility = View.GONE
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
            binding.tickerBar.visibility = View.VISIBLE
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
        if (isUserBlocked) return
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
            binding.tickerBar.visibility = View.GONE
            binding.controlsAndListContainer.visibility = View.GONE
        } else if (!isFullscreen) {
            binding.headerBar.visibility = View.VISIBLE
            binding.tickerBar.visibility = View.VISIBLE
            binding.controlsAndListContainer.visibility = View.VISIBLE
        }
    }

    // =========================================================================
    // IP-BOUND ACCOUNT RESTORE, REGISTRATION, WARNING BANNER & BLOCK LOCK
    // =========================================================================

    private fun startServerAccountAndRegistrationFlow() {
        verifyServerAccountAndStatus(showToastIfUnblocked = false, promptRegisterIfMissing = true)
    }

    private fun verifyServerAccountAndStatus(
        showToastIfUnblocked: Boolean = false,
        promptRegisterIfMissing: Boolean = false
    ) {
        if (!isOnline()) {
            if (promptRegisterIfMissing && (store.getUsername().isNullOrBlank() || store.getUserId().isNullOrBlank())) {
                showUserRegisterDialog()
            }
            return
        }

        lifecycleScope.launch {
            try {
                val status = api.checkIpStatus()
                if (status == null) {
                    if (promptRegisterIfMissing && (store.getUsername().isNullOrBlank() || store.getUserId().isNullOrBlank())) {
                        showUserRegisterDialog()
                    }
                    return@launch
                }

                status.tickerText?.let { applyLiveTicker(it) }

                if (status.blocked) {
                    enforceBlockedState(status.blockReason)
                    return@launch
                } else {
                    clearBlockedState(showUnlockedToast = showToastIfUnblocked)
                }

                val existing = status.existingUser
                if (status.hasAccount && existing != null && existing.id.isNotBlank()) {
                    val hadNoLocalAccount = store.getUsername().isNullOrBlank() || store.getUserId().isNullOrBlank()
                    val previousNetwork = store.getNetwork()

                    store.saveUser(existing.id, existing.name)
                    if (existing.watchSeconds > totalWatchSeconds) {
                        totalWatchSeconds = existing.watchSeconds
                        store.saveWatchSeconds(totalWatchSeconds)
                    }
                    val serverHist = existing.parsedChannelHistory()
                    if (serverHist.isNotEmpty()) {
                        serverHist.forEach { (ch, sec) ->
                            val cur = channelWatchHistory[ch] ?: 0L
                            if (sec > cur) channelWatchHistory[ch] = sec
                        }
                        store.saveChannelHistory(channelWatchHistory)
                    }
                    if (existing.favorites.isNotEmpty() && store.getFavoriteIds().isEmpty()) {
                        store.setFavoriteIds(existing.favorites)
                        channelAdapter.favoriteIds = store.getFavoriteIds()
                    }
                    if (existing.lastChannelId.isNotBlank() && store.getLastChannelId().isNullOrBlank()) {
                        store.saveLastChannelId(existing.lastChannelId)
                    }
                    if (existing.latestAdminChatId > 0L) {
                        store.saveLatestAdminChatId(existing.latestAdminChatId)
                        updateChatUnreadBadge()
                    }
                    if (existing.network == "jazz_tv" || existing.network == "zong_tv") {
                        if (hadNoLocalAccount || existing.network != previousNetwork) {
                            store.saveNetwork(existing.network)
                            updateNetworkButtonText()
                            renderCategoryChips()
                            renderFilteredChannels(autoPlayFirst = currentChannel == null)
                        }
                    }

                    registerDialog?.dismiss()
                    registerDialog = null
                    updateTelemetryViews()
                    updateNowPlayingBar(currentChannel)

                    if (existing.blocked) {
                        enforceBlockedState(existing.blockReason)
                        return@launch
                    }
                    if (existing.warningMsg.isNotBlank() && !existing.warningAcked) {
                        showWarningBanner(existing.warningMsg)
                    }

                    if (hadNoLocalAccount) {
                        Toast.makeText(
                            this@MainActivity,
                            "Welcome back, ${existing.name}! (Account #${existing.id} restored)",
                            Toast.LENGTH_LONG
                        ).show()
                        if (!store.isWelcomeHidden()) {
                            mainHandler.postDelayed({ showWelcomeDialog() }, 450L)
                        }
                    } else if (!store.isWelcomeHidden() && promptRegisterIfMissing && welcomeDialog == null) {
                        mainHandler.postDelayed({ showWelcomeDialog() }, 500L)
                    }

                    api.fetchTotalUsers()
                    sendHeartbeatNow()
                    return@launch
                }

                // No IP account matched on server
                val localName = store.getUsername()
                val localId = store.getUserId()
                if (localName.isNullOrBlank() || localId.isNullOrBlank()) {
                    if (promptRegisterIfMissing) {
                        showUserRegisterDialog()
                    }
                } else {
                    // Ensure existing local user is synced to server & check welcome
                    api.registerUser(localName, localId, store.getUserWhatsapp(), store.getNetwork())
                    if (!store.isWelcomeHidden() && promptRegisterIfMissing) {
                        mainHandler.postDelayed({ showWelcomeDialog() }, 500L)
                    }
                    sendHeartbeatNow()
                }
            } catch (_: Exception) {
                if (promptRegisterIfMissing && (store.getUsername().isNullOrBlank() || store.getUserId().isNullOrBlank())) {
                    showUserRegisterDialog()
                }
            }
        }
    }

    private fun showUserRegisterDialog() {
        if (isFinishing || isDestroyed || isUserBlocked) return
        if (registerDialog?.isShowing == true) return
        hidePreloaderImmediately()

        val dialogView = LayoutInflater.from(this).inflate(R.layout.dialog_user_register, null)
        val etName = dialogView.findViewById<EditText>(R.id.etUsername)
        val etWhatsapp = dialogView.findViewById<EditText>(R.id.etUserWhatsapp)

        val dialog = MaterialAlertDialogBuilder(this, R.style.ThemeOverlay_MarkoKing_Dialog)
            .setView(dialogView)
            .setCancelable(false)
            .setPositiveButton("Continue", null)
            .create()
        registerDialog = dialog

        dialog.setOnShowListener {
            val continueBtn = dialog.getButton(AlertDialog.BUTTON_POSITIVE)
            continueBtn.setOnClickListener {
                val inputName = etName.text.toString().trim()
                val inputWa = etWhatsapp.text.toString().trim()
                if (inputName.length < 3) {
                    etName.error = "Enter at least 3 characters"
                    return@setOnClickListener
                }
                continueBtn.isEnabled = false
                continueBtn.text = "Checking..."

                lifecycleScope.launch {
                    val generatedId = Random.nextInt(100000, 999999).toString()
                    var finalId = generatedId
                    var finalName = inputName
                    var restoredExisting = false

                    try {
                        val ipStatus = api.checkIpStatus()
                        if (ipStatus != null && ipStatus.blocked) {
                            dialog.dismiss()
                            registerDialog = null
                            enforceBlockedState(ipStatus.blockReason)
                            return@launch
                        }
                        if (ipStatus != null && ipStatus.hasAccount && ipStatus.existingUser != null) {
                            val ex = ipStatus.existingUser
                            finalId = ex.id
                            finalName = ex.name
                            restoredExisting = true
                            if (ex.watchSeconds > totalWatchSeconds) {
                                totalWatchSeconds = ex.watchSeconds
                                store.saveWatchSeconds(totalWatchSeconds)
                            }
                            if (ex.favorites.isNotEmpty()) {
                                store.setFavoriteIds(ex.favorites)
                                channelAdapter.favoriteIds = store.getFavoriteIds()
                            }
                            if (ex.network == "jazz_tv" || ex.network == "zong_tv") {
                                store.saveNetwork(ex.network)
                                updateNetworkButtonText()
                            }
                            if (ex.warningMsg.isNotBlank() && !ex.warningAcked) {
                                showWarningBanner(ex.warningMsg)
                            }
                        } else {
                            val reg = api.registerUser(inputName, generatedId, inputWa, store.getNetwork())
                            if (reg != null) {
                                if (reg.userid.isNotBlank()) finalId = reg.userid
                                if (reg.username.isNotBlank()) finalName = reg.username
                                restoredExisting = reg.existingAccount
                                if (reg.watchSeconds > totalWatchSeconds) {
                                    totalWatchSeconds = reg.watchSeconds
                                    store.saveWatchSeconds(totalWatchSeconds)
                                }
                                if (reg.favorites.isNotEmpty()) {
                                    store.setFavoriteIds(reg.favorites)
                                    channelAdapter.favoriteIds = store.getFavoriteIds()
                                }
                                if (reg.blocked) {
                                    store.saveUser(finalId, finalName, inputWa)
                                    dialog.dismiss()
                                    registerDialog = null
                                    enforceBlockedState(reg.blockReason)
                                    return@launch
                                }
                                if (reg.warningMsg.isNotBlank() && !reg.warningAcked) {
                                    showWarningBanner(reg.warningMsg)
                                }
                            }
                        }
                    } catch (_: Exception) {
                    }

                    store.saveUser(finalId, finalName, inputWa)
                    updateTelemetryViews()
                    dialog.dismiss()
                    registerDialog = null
                    Toast.makeText(
                        this@MainActivity,
                        if (restoredExisting) "Welcome back, $finalName! (ID #$finalId restored)"
                        else "Welcome, $finalName!",
                        Toast.LENGTH_SHORT
                    ).show()
                    renderCategoryChips()
                    renderFilteredChannels(autoPlayFirst = currentChannel == null)
                    showWelcomeDialog()
                    sendHeartbeatNow()
                }
            }
        }
        dialog.show()
    }

    private fun showWarningBanner(message: String) {
        if (message.isBlank() || isFullscreen) return
        binding.tvWarningMessage.text = message
        binding.warningBanner.visibility = View.VISIBLE
    }

    private fun acknowledgeWarning() {
        binding.warningBanner.visibility = View.GONE
        val uid = store.getUserId() ?: return
        lifecycleScope.launch {
            try {
                api.ackWarning(uid)
            } catch (_: Exception) {
            }
        }
    }

    private fun enforceBlockedState(reason: String) {
        isUserBlocked = true
        hidePreloaderImmediately()
        registerDialog?.dismiss()
        registerDialog = null
        welcomeDialog?.dismiss()
        welcomeDialog = null
        binding.warningBanner.visibility = View.GONE

        playerA?.pause()
        playerB?.pause()
        cancelPendingSwitch()
        hidePlayerLoader()
        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        if (isFullscreen) {
            applyFullscreenState(false, lockSensor = true)
        }

        val cleanReason = reason.trim().ifBlank {
            "Your account or network access has been restricted by Admin."
        }
        val uid = store.getUserId() ?: "------"
        binding.tvBlockedReason.text = cleanReason
        binding.tvBlockedAccountId.text = "Account ID: #$uid"
        binding.blockedOverlay.visibility = View.VISIBLE
    }

    private fun clearBlockedState(showUnlockedToast: Boolean = false) {
        val wasBlocked = isUserBlocked
        isUserBlocked = false
        binding.blockedOverlay.visibility = View.GONE
        if (wasBlocked) {
            if (showUnlockedToast) {
                Toast.makeText(this, "Access restored by Admin!", Toast.LENGTH_SHORT).show()
            }
            currentChannel?.let { playChannel(it, forceRefreshStream = true) }
                ?: renderFilteredChannels(autoPlayFirst = true)
        } else if (showUnlockedToast) {
            Toast.makeText(this, "Account is active!", Toast.LENGTH_SHORT).show()
        }
    }

    // =========================================================================
    // 1-SECOND WATCH TIMER, 15-SECOND HEARTBEAT & ACCOUNT WATCH TIME DIALOG
    // =========================================================================

    private fun startWatchAndHeartbeatLoops() {
        watchTickJob?.cancel()
        watchTickJob = lifecycleScope.launch {
            while (isActive) {
                delay(1_000L)
                val ch = currentChannel
                if (!isUserBlocked && !isLifecyclePaused && player?.isPlaying == true && ch != null) {
                    totalWatchSeconds += 1L
                    pendingWatchDelta += 1
                    channelWatchHistory[ch.name] = (channelWatchHistory[ch.name] ?: 0L) + 1L
                    updateTelemetryViews()
                    if (totalWatchSeconds % 5L == 0L) {
                        store.saveWatchSeconds(totalWatchSeconds)
                        store.saveChannelHistory(channelWatchHistory)
                    }
                }
            }
        }

        heartbeatJob?.cancel()
        heartbeatJob = lifecycleScope.launch {
            while (isActive) {
                delay(15_000L)
                if (!isLifecyclePaused && isOnline()) {
                    sendHeartbeatNow()
                }
            }
        }
    }

    private suspend fun sendHeartbeatNow() {
        val uid = store.getUserId() ?: return
        if (!isOnline() || store.getUsername().isNullOrBlank()) return

        val delta = pendingWatchDelta
        pendingWatchDelta = 0
        val ch = currentChannel

        try {
            val res = api.sendHeartbeat(
                userId = uid,
                channelId = ch?.id.orEmpty(),
                channelName = ch?.name ?: "Idle",
                watchDelta = delta,
                network = store.getNetwork(),
                favorites = store.getFavoriteIds()
            )
            if (res == null) {
                pendingWatchDelta += delta
                return
            }

            if (res.blocked) {
                enforceBlockedState(res.blockReason)
            } else {
                clearBlockedState(showUnlockedToast = false)
            }

            if (res.warningMsg.isNotBlank() && !res.warningAcked) {
                showWarningBanner(res.warningMsg)
            }
            if (!res.tickerText.isNullOrBlank()) {
                applyLiveTicker(res.tickerText)
            }
            if (res.latestAdminChatId > 0L) {
                store.saveLatestAdminChatId(res.latestAdminChatId)
                updateChatUnreadBadge()
            }
            if (res.watchSeconds > totalWatchSeconds) {
                totalWatchSeconds = res.watchSeconds
                store.saveWatchSeconds(totalWatchSeconds)
                updateTelemetryViews()
            }
        } catch (_: Exception) {
            pendingWatchDelta += delta
        }
    }

    private fun showAccountWatchDialog() {
        if (isFinishing || isDestroyed) return
        val view = LayoutInflater.from(this).inflate(R.layout.dialog_account_info, null)
        val tvName = view.findViewById<TextView>(R.id.tvAccNameHeader)
        val tvIdNet = view.findViewById<TextView>(R.id.tvAccIdAndNetwork)
        val tvWatch = view.findViewById<TextView>(R.id.tvAccWatchTime)
        val tvDevice = view.findViewById<TextView>(R.id.tvAccDeviceLabel)
        val tvCount = view.findViewById<TextView>(R.id.tvAccCommunityCount)
        val tvTopTitle = view.findViewById<TextView>(R.id.tvTopWatchedTitle)
        val llHistory = view.findViewById<LinearLayout>(R.id.llWatchedChannels)

        val name = store.getUsername() ?: "Guest"
        val uid = store.getUserId() ?: "------"
        val netLabel = if (store.getNetwork() == "jazz_tv") "Jazz TV" else "Zong TV"
        val total = store.getTotalUsers()

        tvName.text = name
        tvIdNet.text = "Account ID: #$uid · $netLabel"
        tvWatch.text = LocalStore.formatWatchDuration(totalWatchSeconds)
        tvDevice.text = "Device: ${api.getDeviceLabel()}"
        tvCount.text = if (total > 0) "Total Family Members: $total" else "Synced with markoking.free.nf"

        val sortedHistory = channelWatchHistory.entries
            .sortedByDescending { it.value }
            .take(6)

        if (sortedHistory.isEmpty()) {
            tvTopTitle.visibility = View.GONE
        } else {
            tvTopTitle.visibility = View.VISIBLE
            sortedHistory.forEach { (chName, secs) ->
                val row = TextView(this).apply {
                    text = "• $chName — ${LocalStore.formatWatchDuration(secs)}"
                    setTextColor(ContextCompat.getColor(context, R.color.marko_white))
                    textSize = 12f
                    setPadding(0, 6, 0, 6)
                }
                llHistory.addView(row)
            }
        }

        MaterialAlertDialogBuilder(this, R.style.ThemeOverlay_MarkoKing_Dialog)
            .setTitle("My Account & Watch Time")
            .setView(view)
            .setNeutralButton("Support Chat") { _, _ -> showAdminChatDialog() }
            .setPositiveButton("Close", null)
            .show()
    }

    private fun showWelcomeDialog() {
        if (isFinishing || isDestroyed || isUserBlocked) return
        if (welcomeDialog?.isShowing == true) return
        hidePreloaderImmediately()

        val view = LayoutInflater.from(this).inflate(R.layout.dialog_welcome, null)
        val rootCard = view.findViewById<View>(R.id.welcomeCardRoot)
        val btnClose = view.findViewById<View>(R.id.btnWelcomeClose)
        val ringOuter = view.findViewById<View>(R.id.ivWelcomeRingOuter)
        val ringInner = view.findViewById<View>(R.id.ivWelcomeRingInner)
        val ivLogo = view.findViewById<View>(R.id.ivWelcomeLogo)
        val tvEyebrow = view.findViewById<View>(R.id.tvWelcomeEyebrow)
        val tvBrand = view.findViewById<View>(R.id.tvWelcomeBrand)
        val tvInfo = view.findViewById<TextView>(R.id.tvWelcomeUserInfo)
        val motionStrip = view.findViewById<View>(R.id.welcomeMotionStrip)
        val vLiveDot = view.findViewById<View>(R.id.vWelcomeLiveDot)
        val eqBars = listOf<View>(
            view.findViewById(R.id.eqBar1),
            view.findViewById(R.id.eqBar2),
            view.findViewById(R.id.eqBar3),
            view.findViewById(R.id.eqBar4),
            view.findViewById(R.id.eqBar5)
        )
        val featuresCard = view.findViewById<View>(R.id.welcomeFeaturesCard)
        val btnStart = view.findViewById<View>(R.id.btnWelcomeStart)
        val vShimmer = view.findViewById<View>(R.id.vWelcomeStartShimmer)
        val btnChat = view.findViewById<View>(R.id.btnWelcomeChat)
        val btnWa = view.findViewById<View>(R.id.btnWelcomeWhatsapp)
        val btnShare = view.findViewById<View>(R.id.btnWelcomeShare)
        val btnAccount = view.findViewById<View>(R.id.btnWelcomeAccount)
        val row1 = view.findViewById<View>(R.id.welcomeBtnGridRow1)
        val row2 = view.findViewById<View>(R.id.welcomeBtnGridRow2)
        val cbHide = view.findViewById<CheckBox>(R.id.cbDontShowWelcome)

        val name = store.getUsername() ?: "Guest"
        val uid = store.getUserId() ?: "------"
        val total = store.getTotalUsers()
        tvInfo.text = if (total > 0) "Hi, $name (#$uid) · $total Family Members" else "Hi, $name (#$uid) · Live TV Ready"

        val animators = mutableListOf<Animator>()

        val dlg = MaterialAlertDialogBuilder(this, R.style.ThemeOverlay_MarkoKing_Dialog)
            .setView(view)
            .create()
        welcomeDialog = dlg
        dlg.window?.setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))

        fun dismissWithAnimation(afterAction: (() -> Unit)? = null) {
            if (cbHide.isChecked) {
                store.setWelcomeHidden(true)
            }
            rootCard.animate()
                .alpha(0f)
                .scaleX(0.88f)
                .scaleY(0.88f)
                .translationY(36f)
                .setDuration(220L)
                .withEndAction {
                    dlg.dismiss()
                    afterAction?.invoke()
                }
                .start()
        }

        listOf(btnClose, btnStart, btnChat, btnWa, btnShare, btnAccount).forEach {
            attachStylishButtonAnimation(it)
        }

        btnClose.setOnClickListener { dismissWithAnimation() }
        btnStart.setOnClickListener {
            dismissWithAnimation {
                if (currentChannel == null) {
                    renderFilteredChannels(autoPlayFirst = true)
                } else if (player?.isPlaying != true) {
                    player?.play()
                }
            }
        }
        btnChat.setOnClickListener { dismissWithAnimation { showAdminChatDialog() } }
        btnWa.setOnClickListener { openWhatsappChannel() }
        btnShare.setOnClickListener { shareApp() }
        btnAccount.setOnClickListener { dismissWithAnimation { showAccountWatchDialog() } }

        dlg.setOnShowListener {
            // 1. Entrance spring animation for the whole Welcome showcase card
            rootCard.alpha = 0f
            rootCard.scaleX = 0.84f
            rootCard.scaleY = 0.84f
            rootCard.translationY = 56f
            rootCard.animate()
                .alpha(1f)
                .scaleX(1f)
                .scaleY(1f)
                .translationY(0f)
                .setDuration(440L)
                .setInterpolator(OvershootInterpolator(1.06f))
                .start()

            // 2. Staggered reveal for inner elements
            val stagedViews = listOf(tvEyebrow, tvBrand, tvInfo, motionStrip, featuresCard, btnStart, row1, row2)
            stagedViews.forEachIndexed { idx, child ->
                child.alpha = 0f
                child.translationY = 24f
                child.animate()
                    .alpha(1f)
                    .translationY(0f)
                    .setStartDelay(90L + idx * 55L)
                    .setDuration(320L)
                    .setInterpolator(DecelerateInterpolator())
                    .start()
            }

            // 3. Holographic dual-ring + logo video/motion loop
            animators += ObjectAnimator.ofFloat(ringOuter, View.ROTATION, 0f, 360f).apply {
                duration = 2800L
                repeatCount = ValueAnimator.INFINITE
                interpolator = LinearInterpolator()
                start()
            }
            animators += ObjectAnimator.ofFloat(ringInner, View.ROTATION, 360f, 0f).apply {
                duration = 2100L
                repeatCount = ValueAnimator.INFINITE
                interpolator = LinearInterpolator()
                start()
            }
            animators += ObjectAnimator.ofPropertyValuesHolder(
                ivLogo,
                PropertyValuesHolder.ofFloat(View.SCALE_X, 0.96f, 1.06f),
                PropertyValuesHolder.ofFloat(View.SCALE_Y, 0.96f, 1.06f)
            ).apply {
                duration = 1100L
                repeatCount = ValueAnimator.INFINITE
                repeatMode = ValueAnimator.REVERSE
                start()
            }

            // 4. Live indicator dot & dancing equalizer video bars
            animators += ObjectAnimator.ofPropertyValuesHolder(
                vLiveDot,
                PropertyValuesHolder.ofFloat(View.ALPHA, 1f, 0.35f),
                PropertyValuesHolder.ofFloat(View.SCALE_X, 1f, 0.78f),
                PropertyValuesHolder.ofFloat(View.SCALE_Y, 1f, 0.78f)
            ).apply {
                duration = 700L
                repeatCount = ValueAnimator.INFINITE
                repeatMode = ValueAnimator.REVERSE
                start()
            }
            eqBars.forEachIndexed { index, bar ->
                bar.pivotY = bar.layoutParams.height.toFloat()
                animators += ObjectAnimator.ofFloat(bar, View.SCALE_Y, 0.25f, 1.0f).apply {
                    duration = (380L + index * 95L)
                    startDelay = index * 80L
                    repeatCount = ValueAnimator.INFINITE
                    repeatMode = ValueAnimator.REVERSE
                    start()
                }
            }

            // 5. Continuous shimmer sweep & subtle breathing pulse on primary Start CTA
            btnStart.post {
                val width = btnStart.width.toFloat().coerceAtLeast(320f)
                animators += ObjectAnimator.ofFloat(vShimmer, View.TRANSLATION_X, -110f, width + 110f).apply {
                    duration = 1800L
                    repeatCount = ValueAnimator.INFINITE
                    repeatDelay = 550L
                    interpolator = DecelerateInterpolator()
                    start()
                }
            }
            animators += ObjectAnimator.ofPropertyValuesHolder(
                btnStart,
                PropertyValuesHolder.ofFloat(View.SCALE_X, 1f, 1.022f),
                PropertyValuesHolder.ofFloat(View.SCALE_Y, 1f, 1.022f)
            ).apply {
                duration = 1200L
                repeatCount = ValueAnimator.INFINITE
                repeatMode = ValueAnimator.REVERSE
                start()
            }
        }

        dlg.setOnDismissListener {
            animators.forEach { it.cancel() }
            animators.clear()
            if (welcomeDialog === dlg) {
                welcomeDialog = null
            }
        }
        dlg.show()
    }

    private fun startAdminPolling() {
        updateNotificationBadge()
        adminPollingJob?.cancel()
        adminPollingJob = lifecycleScope.launch {
            while (isActive) {
                val userId = store.getUserId()
                if (!userId.isNullOrBlank() && isOnline() && !isUserBlocked) {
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
        if (isFinishing || isDestroyed || isUserBlocked) return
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
                        val ok = api.sendChat(user, uid, store.getUserWhatsapp(), "Reply from Pop-up: $reply")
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

    private fun showAdminChatDialog(prefill: String = "") {
        val view = LayoutInflater.from(this).inflate(R.layout.dialog_admin_chat, null)
        val container = view.findViewById<LinearLayout>(R.id.chatMessagesContainer)
        val etWa = view.findViewById<EditText>(R.id.etChatWhatsapp)
        val etMsg = view.findViewById<EditText>(R.id.etChatMessage)
        val btnSend = view.findViewById<View>(R.id.btnSendChat)

        val savedWa = store.getUserWhatsapp()
        if (savedWa.isNotBlank()) etWa.setText(savedWa)
        if (prefill.isNotBlank()) {
            etMsg.setText(prefill)
            etMsg.setSelection(prefill.length)
        }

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
                        var maxAdminId = 0L
                        chats.forEach { c ->
                            if (c.fromAdmin && c.id > maxAdminId) {
                                maxAdminId = c.id
                            }
                            val timeStr = c.date?.takeIf { it.isNotBlank() } ?: c.createdAt.orEmpty()
                            val tv = TextView(this@MainActivity).apply {
                                text = buildString {
                                    append(if (c.fromAdmin) "Support: " else "You: ")
                                    append(c.msg)
                                    if (timeStr.isNotBlank()) {
                                        append("\n")
                                        append(timeStr)
                                    }
                                }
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
                        if (maxAdminId > 0L) {
                            store.saveLastSeenAdminChatId(maxAdminId)
                            updateChatUnreadBadge()
                        }
                    }
                } catch (_: Exception) {
                }
            }
        }

        loadMessages()
        activeChatPollJob?.cancel()
        activeChatPollJob = lifecycleScope.launch {
            while (isActive) {
                delay(4_000L)
                if (isOnline()) loadMessages()
            }
        }

        btnSend.setOnClickListener {
            val msg = etMsg.text.toString().trim()
            val wa = etWa.text.toString().trim()
            if (msg.isEmpty()) {
                etMsg.error = "Write a message"
                return@setOnClickListener
            }
            if (wa.isNotBlank()) store.saveUserWhatsapp(wa)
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

        val dlg = MaterialAlertDialogBuilder(this, R.style.ThemeOverlay_MarkoKing_Dialog)
            .setTitle("Admin Support & Feedback ($user · #$uid)")
            .setView(view)
            .setNegativeButton("Close", null)
            .create()
        dlg.setOnDismissListener {
            activeChatPollJob?.cancel()
            activeChatPollJob = null
        }
        dlg.show()
    }

    private fun updateNotificationBadge() {
        val count = store.getUnreadNotificationCount()
        val wasVisible = binding.tvNotifBadge.visibility == View.VISIBLE
        binding.tvNotifBadge.visibility = if (count > 0) View.VISIBLE else View.GONE
        binding.tvNotifBadge.text = count.toString()
        if (count > 0 && !wasVisible) {
            popView(binding.tvNotifBadge)
        }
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
        isLifecyclePaused = false
        binding.markoLiveBackdrop.setAnimationsActive(true)
        if (isOnline()) {
            verifyServerAccountAndStatus(showToastIfUnblocked = false, promptRegisterIfMissing = false)
            if (!isUserBlocked && System.currentTimeMillis() - lastAutoSyncAtMs > 15_000L) {
                syncFromWebsite(manual = false)
            }
        }
    }

    override fun onPause() {
        super.onPause()
        isLifecyclePaused = true
        store.saveWatchSeconds(totalWatchSeconds)
        store.saveChannelHistory(channelWatchHistory)
        binding.markoLiveBackdrop.setAnimationsActive(false)
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N || !isInPictureInPictureMode) {
            player?.pause()
            cancelPendingSwitch()
        }
    }

    override fun onDestroy() {
        preloaderAnimators.forEach { it.cancel() }
        preloaderAnimators.clear()
        headerLiveDotAnimator?.cancel()
        headerLiveDotAnimator = null
        adminPollingJob?.cancel()
        autoSyncJob?.cancel()
        channelCheckJob?.cancel()
        heartbeatJob?.cancel()
        watchTickJob?.cancel()
        activeChatPollJob?.cancel()
        mainHandler.removeCallbacksAndMessages(null)
        playerA?.release()
        playerB?.release()
        playerA = null
        playerB = null
        super.onDestroy()
    }
}
