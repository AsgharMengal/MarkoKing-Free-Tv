package com.markoking.livetv.ui

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RadialGradient
import android.graphics.Shader
import android.util.AttributeSet
import android.view.View
import android.view.animation.LinearInterpolator
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin
import kotlin.random.Random

/**
 * Animated MarkoKING Live TV Player Backdrop:
 * - Deep cyber-midnight animated gradient
 * - Stylish multi-colored glowing floating bubbles (Cyan, Emerald, Blue, Violet, Gold, Rose)
 * - Soft live-broadcast radar pulse rings behind the loading overlay
 */
class MarkoLiveBackdropView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
    defStyleAttr: Int = 0
) : View(context, attrs, defStyleAttr) {

    private data class Bubble(
        var xFrac: Float,
        var yFrac: Float,
        val radiusDp: Float,
        val speedPerSec: Float,
        val swayAmp: Float,
        val swayFreq: Float,
        val phase: Float,
        val color: Int,
        val alpha: Int
    )

    private val palette = intArrayOf(
        Color.parseColor("#00FFFF"), // Electric Cyan
        Color.parseColor("#22C55E"), // Emerald Green
        Color.parseColor("#38BDF8"), // Sky Blue
        Color.parseColor("#A855F7"), // Vivid Violet
        Color.parseColor("#F59E0B"), // Warm Gold
        Color.parseColor("#F43F5E")  // Crimson Rose
    )

    private val bubbles: List<Bubble> = List(18) { i ->
        val rng = Random(i * 997 + 42)
        Bubble(
            xFrac = rng.nextFloat(),
            yFrac = rng.nextFloat(),
            radiusDp = 12f + rng.nextFloat() * 34f,
            speedPerSec = 0.06f + rng.nextFloat() * 0.11f,
            swayAmp = 0.015f + rng.nextFloat() * 0.03f,
            swayFreq = 1.1f + rng.nextFloat() * 1.4f,
            phase = rng.nextFloat() * (2f * PI.toFloat()),
            color = palette[i % palette.size],
            alpha = 48 + rng.nextInt(75)
        )
    }

    private val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val bubbleFillPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val bubbleRimPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = 2f
    }
    private val pulseRingPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = 2.5f
    }

    private var elapsedSec = 0f
    private var lastFrameTimeNanos = System.nanoTime()
    private val density = resources.displayMetrics.density

    private val animator = ValueAnimator.ofFloat(0f, 1f).apply {
        duration = 16_000L
        repeatCount = ValueAnimator.INFINITE
        interpolator = LinearInterpolator()
        addUpdateListener {
            val now = System.nanoTime()
            val dt = ((now - lastFrameTimeNanos) / 1_000_000_000f).coerceIn(0f, 0.05f)
            lastFrameTimeNanos = now
            elapsedSec += dt
            for (b in bubbles) {
                b.yFrac -= b.speedPerSec * dt
                if (b.yFrac < -0.2f) {
                    b.yFrac = 1.2f
                }
            }
            invalidate()
        }
    }

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        lastFrameTimeNanos = System.nanoTime()
        if (!animator.isStarted) animator.start()
    }

    override fun onDetachedFromWindow() {
        animator.cancel()
        super.onDetachedFromWindow()
    }

    fun setAnimationsActive(active: Boolean) {
        if (active) {
            if (!animator.isStarted) animator.start() else if (animator.isPaused) animator.resume()
        } else {
            if (animator.isRunning) animator.pause()
        }
    }

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        super.onSizeChanged(w, h, oldw, oldh)
        if (w > 0 && h > 0) {
            bgPaint.shader = LinearGradient(
                0f, 0f, w.toFloat(), h.toFloat(),
                intArrayOf(
                    Color.parseColor("#040710"),
                    Color.parseColor("#0A1526"),
                    Color.parseColor("#110B24"),
                    Color.parseColor("#040914")
                ),
                null,
                Shader.TileMode.CLAMP
            )
        }
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val w = width.toFloat()
        val h = height.toFloat()
        if (w <= 0f || h <= 0f) return

        // Base deep gradient backdrop
        canvas.drawRect(0f, 0f, w, h, bgPaint)

        // Subtle live broadcast pulse waves from center
        val cx = w * 0.5f
        val cy = h * 0.5f
        val maxR = minOf(w, h) * 0.62f
        for (ring in 0..2) {
            val t = ((elapsedSec * 0.42f + ring * 0.33f) % 1f)
            val r = maxR * (0.22f + t * 0.85f)
            val a = ((1f - t) * 70f).toInt().coerceIn(0, 255)
            pulseRingPaint.color = Color.argb(a, 0, 255, 255)
            canvas.drawCircle(cx, cy, r, pulseRingPaint)
        }

        // Stylish multi-colored glowing floating bubbles
        for (b in bubbles) {
            val swayX = sin((elapsedSec * b.swayFreq + b.phase).toDouble()).toFloat() * b.swayAmp
            val bx = ((b.xFrac + swayX) * w)
            val by = b.yFrac * h
            val r = b.radiusDp * density

            val red = Color.red(b.color)
            val green = Color.green(b.color)
            val blue = Color.blue(b.color)

            val centerColor = Color.argb(b.alpha, red, green, blue)
            val midColor = Color.argb((b.alpha * 0.5f).toInt(), red, green, blue)
            val edgeColor = Color.argb(0, red, green, blue)

            bubbleFillPaint.shader = RadialGradient(
                bx - r * 0.25f,
                by - r * 0.25f,
                r,
                intArrayOf(centerColor, midColor, edgeColor),
                floatArrayOf(0f, 0.62f, 1f),
                Shader.TileMode.CLAMP
            )
            canvas.drawCircle(bx, by, r, bubbleFillPaint)

            // Crisp specular bubble rim + tiny glint
            val rimAlpha = (b.alpha * 0.75f).toInt().coerceIn(0, 180)
            bubbleRimPaint.color = Color.argb(rimAlpha, red, green, blue)
            canvas.drawCircle(bx, by, r * 0.88f, bubbleRimPaint)

            // Small glossy highlight dot
            bubbleFillPaint.shader = null
            bubbleFillPaint.color = Color.argb((b.alpha * 0.9f).toInt().coerceIn(0, 190), 255, 255, 255)
            val hx = bx + cos((b.phase + 0.8f).toDouble()).toFloat() * r * 0.34f
            val hy = by - r * 0.34f
            canvas.drawCircle(hx, hy, r * 0.11f, bubbleFillPaint)
        }
    }
}
