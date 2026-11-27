package com.markoking.livetv.ui

import android.content.Context
import android.util.AttributeSet
import android.view.GestureDetector
import android.view.MotionEvent
import android.view.View
import kotlin.math.abs

class MxPlayerGestureView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null
) : View(context, attrs) {

    interface Listener {
        fun onSingleTap()
        fun onDoubleTapLeft()
        fun onDoubleTapCenter()
        fun onDoubleTapRight()
        fun onBrightnessDrag(deltaPercent: Float)
        fun onVolumeDrag(deltaPercent: Float)
        fun onHorizontalSeek(deltaSeconds: Int)
        fun onLongPressBoostStart()
        fun onLongPressBoostEnd()
        fun onGestureEnded()
        fun onLockedTap()
    }

    var listener: Listener? = null
    var isControlsLocked: Boolean = false

    private var startX = 0f
    private var startY = 0f
    private var activeMode = Mode.NONE
    private var isBoostActive = false
    private val touchSlop = 18f

    private enum class Mode {
        NONE, BRIGHTNESS, VOLUME, SEEK
    }

    private val gestureDetector = GestureDetector(
        context,
        object : GestureDetector.SimpleOnGestureListener() {
            override fun onSingleTapConfirmed(e: MotionEvent): Boolean {
                if (isControlsLocked) {
                    listener?.onLockedTap()
                } else {
                    listener?.onSingleTap()
                }
                return true
            }

            override fun onDoubleTap(e: MotionEvent): Boolean {
                if (isControlsLocked) {
                    listener?.onLockedTap()
                    return true
                }
                val w = width.toFloat().coerceAtLeast(1f)
                when {
                    e.x < w * 0.33f -> listener?.onDoubleTapLeft()
                    e.x > w * 0.67f -> listener?.onDoubleTapRight()
                    else -> listener?.onDoubleTapCenter()
                }
                return true
            }

            override fun onLongPress(e: MotionEvent) {
                if (!isControlsLocked && activeMode == Mode.NONE) {
                    isBoostActive = true
                    listener?.onLongPressBoostStart()
                }
            }
        }
    )

    override fun onTouchEvent(event: MotionEvent): Boolean {
        gestureDetector.onTouchEvent(event)

        if (isControlsLocked) {
            return true
        }

        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                startX = event.x
                startY = event.y
                activeMode = Mode.NONE
                isBoostActive = false
            }

            MotionEvent.ACTION_MOVE -> {
                if (isBoostActive) return true

                val dy = startY - event.y
                val dx = event.x - startX

                if (activeMode == Mode.NONE) {
                    if (abs(dy) > touchSlop && abs(dy) > abs(dx)) {
                        activeMode = if (startX < width / 2f) Mode.BRIGHTNESS else Mode.VOLUME
                        parent?.requestDisallowInterceptTouchEvent(true)
                    } else if (abs(dx) > touchSlop * 1.4f && abs(dx) > abs(dy)) {
                        activeMode = Mode.SEEK
                        parent?.requestDisallowInterceptTouchEvent(true)
                    }
                }

                when (activeMode) {
                    Mode.BRIGHTNESS -> if (height > 0) {
                        val deltaPercent = ((startY - event.y) / (height * 0.65f)) * 100f
                        startY = event.y
                        listener?.onBrightnessDrag(deltaPercent)
                    }
                    Mode.VOLUME -> if (height > 0) {
                        val deltaPercent = ((startY - event.y) / (height * 0.65f)) * 100f
                        startY = event.y
                        listener?.onVolumeDrag(deltaPercent)
                    }
                    Mode.SEEK -> if (width > 0) {
                        val deltaSec = (((event.x - startX) / width) * 60f).toInt()
                        if (deltaSec != 0) {
                            startX = event.x
                            listener?.onHorizontalSeek(deltaSec)
                        }
                    }
                    Mode.NONE -> Unit
                }
            }

            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                if (isBoostActive) {
                    isBoostActive = false
                    listener?.onLongPressBoostEnd()
                }
                if (activeMode != Mode.NONE) {
                    listener?.onGestureEnded()
                    parent?.requestDisallowInterceptTouchEvent(false)
                }
                activeMode = Mode.NONE
            }
        }
        return true
    }
}
