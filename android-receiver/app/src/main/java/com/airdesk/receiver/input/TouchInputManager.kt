package com.airdesk.receiver.input

import android.view.MotionEvent
import com.airdesk.receiver.models.TouchInputEvent

class TouchInputManager(
    private val onInputEventGenerated: (TouchInputEvent) -> Unit
) {
    fun handleTouchEvent(event: MotionEvent, viewWidth: Int, viewHeight: Int): Boolean {
        if (viewWidth <= 0 || viewHeight <= 0) return false

        val rawX = event.x.coerceIn(0f, viewWidth.toFloat())
        val rawY = event.y.coerceIn(0f, viewHeight.toFloat())

        // Normalize coordinates to 0.0 - 1.0 for cross-resolution scaling
        val normX = rawX / viewWidth
        val normY = rawY / viewHeight

        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                onInputEventGenerated(
                    TouchInputEvent(
                        type = "mouse_down",
                        x = normX,
                        y = normY,
                        normalized = true,
                        button = "left"
                    )
                )
                return true
            }

            MotionEvent.ACTION_MOVE -> {
                onInputEventGenerated(
                    TouchInputEvent(
                        type = "mouse_move",
                        x = normX,
                        y = normY,
                        normalized = true
                    )
                )
                return true
            }

            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                onInputEventGenerated(
                    TouchInputEvent(
                        type = "mouse_up",
                        x = normX,
                        y = normY,
                        normalized = true,
                        button = "left"
                    )
                )
                return true
            }
        }
        return false
    }

    fun handleScrollEvent(deltaY: Float) {
        onInputEventGenerated(
            TouchInputEvent(
                type = "mouse_wheel",
                x = 0f,
                y = 0f,
                normalized = false,
                deltaY = deltaY
            )
        )
    }
}
