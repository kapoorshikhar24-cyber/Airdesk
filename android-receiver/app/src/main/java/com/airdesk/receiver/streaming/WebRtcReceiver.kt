package com.airdesk.receiver.streaming

import android.content.Context
import android.util.Log
import com.airdesk.receiver.models.TouchInputEvent
import com.google.gson.Gson
import org.webrtc.*
import java.nio.ByteBuffer

interface StreamEventListener {
    fun onTrackReceived(videoTrack: VideoTrack)
    fun onIceCandidateGenerated(sdpMid: String?, sdpMLineIndex: Int, candidate: String)
    fun onDataChannelReady()
    fun onConnectionStateChanged(state: PeerConnection.PeerConnectionState)
}

class WebRtcReceiver(
    private val context: Context,
    private val eglBase: EglBase,
    private val listener: StreamEventListener
) {
    private val TAG = "AirDeskWebRtc"
    private val gson = Gson()

    private var factory: PeerConnectionFactory? = null
    private var peerConnection: PeerConnection? = null
    private var dataChannel: DataChannel? = null

    init {
        initPeerConnectionFactory()
    }

    private fun initPeerConnectionFactory() {
        val options = PeerConnectionFactory.InitializationOptions.builder(context)
            .setEnableInternalTracer(false)
            .createInitializationOptions()
        PeerConnectionFactory.initialize(options)

        // Hardware-accelerated H.264 / VP8 / VP9 video decoder using Android MediaCodec
        val decoderFactory = DefaultVideoDecoderFactory(eglBase.eglBaseContext)
        val encoderFactory = DefaultVideoEncoderFactory(eglBase.eglBaseContext, true, true)

        factory = PeerConnectionFactory.builder()
            .setVideoDecoderFactory(decoderFactory)
            .setVideoEncoderFactory(encoderFactory)
            .createPeerConnectionFactory()
    }

    fun createPeerConnection() {
        val iceServers = listOf(
            PeerConnection.IceServer.builder("stun:stun.l.google.com:19302").createIceServer(),
            PeerConnection.IceServer.builder("stun:stun.cloudflare.com:3478").createIceServer()
        )

        val rtcConfig = PeerConnection.RTCConfiguration(iceServers).apply {
            sdpSemantics = PeerConnection.SdpSemantics.UNIFIED_PLAN
            continualGatheringPolicy = PeerConnection.ContinualGatheringPolicy.GATHER_CONTINUALLY
            enableCpuOveruseDetection = false
        }

        peerConnection = factory?.createPeerConnection(rtcConfig, object : PeerConnection.Observer {
            override fun onIceCandidate(candidate: IceCandidate) {
                listener.onIceCandidateGenerated(
                    candidate.sdpMid,
                    candidate.sdpMLineIndex,
                    candidate.sdp
                )
            }

            override fun onTrack(transceiver: RtpTransceiver) {
                val track = transceiver.receiver.track()
                if (track is VideoTrack) {
                    Log.i(TAG, "Received remote VideoTrack from Windows host")
                    listener.onTrackReceived(track)
                }
            }

            override fun onDataChannel(dc: DataChannel) {
                Log.i(TAG, "WebRTC DataChannel connected: ${dc.label()}")
                dataChannel = dc
                dc.registerObserver(object : DataChannel.Observer {
                    override fun onBufferedAmountChange(previousAmount: Long) {}
                    override fun onStateChange() {
                        if (dc.state() == DataChannel.ChannelState.OPEN) {
                            listener.onDataChannelReady()
                        }
                    }
                    override fun onMessage(buffer: DataChannel.Buffer) {}
                })
            }

            override fun onConnectionChange(newState: PeerConnection.PeerConnectionState) {
                Log.d(TAG, "PeerConnection state changed: $newState")
                listener.onConnectionStateChanged(newState)
            }

            override fun onSignalingChange(state: PeerConnection.SignalingState) {}
            override fun onIceConnectionChange(state: PeerConnection.IceConnectionState) {}
            override fun onIceConnectionReceivingChange(receiving: Boolean) {}
            override fun onIceGatheringChange(state: PeerConnection.IceGatheringState) {}
            override fun onIceCandidatesRemoved(candidates: Array<out IceCandidate>) {}
            override fun onAddStream(stream: MediaStream) {}
            override fun onRemoveStream(stream: MediaStream) {}
            override fun onRenegotiationNeeded() {}
            override fun onAddTrack(receiver: RtpReceiver, streams: Array<out MediaStream>) {}
        })
    }

    fun handleRemoteOffer(sdpOffer: String, onAnswerReady: (String) -> Unit) {
        val sessionDesc = SessionDescription(SessionDescription.Type.OFFER, sdpOffer)
        peerConnection?.setRemoteDescription(object : SimpleSdpObserver() {
            override fun onSetSuccess() {
                val constraints = MediaConstraints()
                peerConnection?.createAnswer(object : SimpleSdpObserver() {
                    override fun onCreateSuccess(answerDesc: SessionDescription) {
                        peerConnection?.setLocalDescription(object : SimpleSdpObserver() {
                            override fun onSetSuccess() {
                                onAnswerReady(answerDesc.description)
                            }
                        }, answerDesc)
                    }
                }, constraints)
            }
        }, sessionDesc)
    }

    fun addRemoteIceCandidate(sdpMid: String?, sdpMLineIndex: Int, candidate: String) {
        val iceCandidate = IceCandidate(sdpMid, sdpMLineIndex, candidate)
        peerConnection?.addIceCandidate(iceCandidate)
    }

    fun sendInputEvent(event: TouchInputEvent) {
        val dc = dataChannel
        if (dc != null && dc.state() == DataChannel.ChannelState.OPEN) {
            val json = gson.toJson(event)
            val buffer = ByteBuffer.wrap(json.toByteArray(Charsets.UTF_8))
            dc.send(DataChannel.Buffer(buffer, false))
        }
    }

    fun close() {
        try {
            dataChannel?.close()
            dataChannel = null
            peerConnection?.close()
            peerConnection = null
        } catch (e: Exception) {
            // ignore
        }
    }

    open class SimpleSdpObserver : SdpObserver {
        override fun onCreateSuccess(desc: SessionDescription) {}
        override fun onSetSuccess() {}
        override fun onCreateFailure(error: String) { Log.e("WebRtc", "SDP Create Failure: $error") }
        override fun onSetFailure(error: String) { Log.e("WebRtc", "SDP Set Failure: $error") }
    }
}
