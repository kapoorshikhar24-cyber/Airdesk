package com.airdesk.receiver.models

import com.google.gson.annotations.SerializedName

data class DeviceCapabilities(
    @SerializedName("hostRemoteDesktop") val hostRemoteDesktop: Boolean = false,
    @SerializedName("receiveRemoteDesktop") val receiveRemoteDesktop: Boolean = true,
    @SerializedName("hostExtendedDisplay") val hostExtendedDisplay: Boolean = false,
    @SerializedName("receiveExtendedDisplay") val receiveExtendedDisplay: Boolean = true,
    @SerializedName("touchInput") val touchInput: Boolean = true,
    @SerializedName("audioStreaming") val audioStreaming: Boolean = true,
    @SerializedName("clipboardSync") val clipboardSync: Boolean = true
)

data class DiscoveredHost(
    @SerializedName("id") val id: String,
    @SerializedName("name") val name: String,
    @SerializedName("os") val os: String,
    @SerializedName("ip") var ip: String,
    @SerializedName("port") val port: Int = 42889,
    @SerializedName("version") val version: String = "1.0.0",
    @SerializedName("capabilities") val capabilities: DeviceCapabilities = DeviceCapabilities(),
    var lastSeen: Long = System.currentTimeMillis()
)

data class DiscoveryBeacon(
    @SerializedName("magic") val magic: String,
    @SerializedName("device") val device: DiscoveredHost
)

enum class SessionMode {
    @SerializedName("extended_display")
    EXTENDED_DISPLAY,
    @SerializedName("remote_desktop")
    REMOTE_DESKTOP
}

data class PairRequest(
    val type: String = "pair_request",
    val sessionId: String,
    val fromDeviceId: String,
    val toDeviceId: String,
    val timestamp: Long = System.currentTimeMillis(),
    val requestedMode: String = "extended_display",
    val pinRequired: Boolean = true,
    val pinCode: String
)

data class PairResponse(
    val type: String,
    val sessionId: String,
    val fromDeviceId: String,
    val toDeviceId: String,
    val approved: Boolean,
    val reason: String?,
    val authToken: String?
)

data class TouchInputEvent(
    val type: String, // mouse_move, mouse_down, mouse_up, mouse_wheel
    val x: Float,
    val y: Float,
    val normalized: Boolean = true,
    val button: String? = null,
    val deltaX: Float = 0f,
    val deltaY: Float = 0f
)
