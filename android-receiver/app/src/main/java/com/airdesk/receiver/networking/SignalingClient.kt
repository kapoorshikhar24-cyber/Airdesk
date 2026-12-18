package com.airdesk.receiver.networking

import android.util.Log
import com.airdesk.receiver.models.PairRequest
import com.airdesk.receiver.models.PairResponse
import com.google.gson.Gson
import com.google.gson.JsonObject
import okhttp3.*
import java.util.concurrent.TimeUnit

interface SignalingListener {
    fun onConnected()
    fun onPairApproved(response: PairResponse)
    fun onPairRejected(reason: String)
    fun onSdpOffer(sdp: String)
    fun onIceCandidate(sdpMid: String?, sdpMLineIndex: Int, candidate: String)
    fun onSessionEnded(reason: String)
    fun onError(error: String)
}

class SignalingClient(private val listener: SignalingListener) {
    private val TAG = "AirDeskSignaling"
    private val gson = Gson()
    private val client = OkHttpClient.Builder()
        .readTimeout(0, TimeUnit.MILLISECONDS)
        .build()

    private var webSocket: WebSocket? = null
    private var isConnected = false

    fun connect(hostIp: String, port: Int = 42889, pin: String, myDeviceId: String, myDeviceName: String) {
        val url = "ws://$hostIp:$port/ws"
        Log.d(TAG, "Connecting to signaling server at $url")

        val request = Request.Builder().url(url).build()
        webSocket = client.newWebSocket(request, object : WebSocketListener() {
            override fun onOpen(ws: WebSocket, response: Response) {
                isConnected = true
                Log.d(TAG, "Signaling connection established. Sending pair request with PIN.")
                listener.onConnected()

                // Send Pair Request
                val pairReq = PairRequest(
                    sessionId = "sess_android_${System.currentTimeMillis()}",
                    fromDeviceId = myDeviceId,
                    toDeviceId = "host",
                    requestedMode = "extended_display",
                    pinRequired = true,
                    pinCode = pin
                )
                ws.send(gson.toJson(pairReq))
            }

            override fun onMessage(ws: WebSocket, text: String) {
                handleMessage(text)
            }

            override fun onFailure(ws: WebSocket, t: Throwable, response: Response?) {
                isConnected = false
                Log.e(TAG, "Signaling failure: ${t.message}")
                listener.onError("Connection failed: ${t.message}")
            }

            override fun onClosed(ws: WebSocket, code: Int, reason: String) {
                isConnected = false
                listener.onSessionEnded(reason)
            }
        })
    }

    private fun handleMessage(json: String) {
        try {
            val obj = gson.fromJson(json, JsonObject::class.java)
            val type = obj.get("type")?.asString ?: return

            when (type) {
                "pair_response" -> {
                    val res = gson.fromJson(json, PairResponse::class.java)
                    if (res.approved) {
                        listener.onPairApproved(res)
                    } else {
                        listener.onPairRejected(res.reason ?: "Host rejected pairing")
                    }
                }
                "offer" -> {
                    val sdpObj = obj.getAsJsonObject("sdp")
                    val sdp = sdpObj.get("sdp")?.asString ?: ""
                    listener.onSdpOffer(sdp)
                }
                "ice_candidate" -> {
                    val candObj = obj.getAsJsonObject("candidate")
                    val candidate = candObj.get("candidate")?.asString ?: ""
                    val sdpMid = candObj.get("sdpMid")?.asString
                    val sdpMLineIndex = candObj.get("sdpMLineIndex")?.asInt ?: 0
                    listener.onIceCandidate(sdpMid, sdpMLineIndex, candidate)
                }
                "session_stop" -> {
                    val reason = obj.get("reason")?.asString ?: "Host ended session"
                    listener.onSessionEnded(reason)
                }
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error parsing signaling message: ${e.message}")
        }
    }

    fun sendSdpAnswer(sessionId: String, fromId: String, toId: String, sdpAnswer: String) {
        val msg = JsonObject().apply {
            addProperty("type", "answer")
            addProperty("sessionId", sessionId)
            addProperty("fromDeviceId", fromId)
            addProperty("toDeviceId", toId)
            addProperty("timestamp", System.currentTimeMillis())
            add("sdp", JsonObject().apply {
                addProperty("type", "answer")
                addProperty("sdp", sdpAnswer)
            })
        }
        webSocket?.send(gson.toJson(msg))
    }

    fun sendIceCandidate(sessionId: String, fromId: String, toId: String, sdpMid: String?, sdpMLineIndex: Int, candidate: String) {
        val msg = JsonObject().apply {
            addProperty("type", "ice_candidate")
            addProperty("sessionId", sessionId)
            addProperty("fromDeviceId", fromId)
            addProperty("toDeviceId", toId)
            addProperty("timestamp", System.currentTimeMillis())
            add("candidate", JsonObject().apply {
                addProperty("candidate", candidate)
                addProperty("sdpMid", sdpMid)
                addProperty("sdpMLineIndex", sdpMLineIndex)
            })
        }
        webSocket?.send(gson.toJson(msg))
    }

    fun disconnect() {
        try {
            webSocket?.close(1000, "Client closed")
            webSocket = null
        } catch (e: Exception) {
            // ignore
        }
    }
}
