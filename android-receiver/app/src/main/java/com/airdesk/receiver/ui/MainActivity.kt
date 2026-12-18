package com.airdesk.receiver.ui

import android.content.pm.ActivityInfo
import android.os.Bundle
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.animation.*
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.airdesk.receiver.discovery.DiscoveryManager
import com.airdesk.receiver.input.TouchInputManager
import com.airdesk.receiver.models.DiscoveredHost
import com.airdesk.receiver.models.PairResponsePayload
import com.airdesk.receiver.networking.SignalingClient
import com.airdesk.receiver.networking.SignalingListener
import com.airdesk.receiver.streaming.StreamEventListener
import com.airdesk.receiver.streaming.WebRtcReceiver
import com.airdesk.receiver.ui.theme.AirDeskTheme
import com.airdesk.receiver.ui.theme.DarkNavy
import com.airdesk.receiver.ui.theme.TealAccent
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.webrtc.*

enum class AppState {
    DISCOVERY,
    CONNECTING,
    STREAMING
}

class MainActivity : ComponentActivity(), StreamEventListener, SignalingListener {

    private lateinit var discoveryManager: DiscoveryManager
    private lateinit var signalingClient: SignalingClient
    private var webRtcReceiver: WebRtcReceiver? = null
    private var touchInputManager: TouchInputManager? = null

    private lateinit var rootEglBase: EglBase
    private var surfaceViewRenderer: SurfaceViewRenderer? = null
    private var remoteVideoTrack: VideoTrack? = null

    // State holders
    private val appState = mutableStateOf(AppState.DISCOVERY)
    private val activeHost = mutableStateOf<DiscoveredHost?>(null)
    private val statusMessage = mutableStateOf("Ready to connect")
    private val isHudVisible = mutableStateOf(true)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Keep screen on during wireless monitor sessions
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        // Initialize WebRTC EglBase
        rootEglBase = EglBase.create()

        // Discovery & Signaling managers
        discoveryManager = DiscoveryManager(this)
        signalingClient = SignalingClient()

        discoveryManager.startListening()

        setContent {
            AirDeskTheme {
                val state by appState
                val host by activeHost
                val hosts by discoveryManager.discoveredHosts.collectAsState()
                val status by statusMessage
                val hudVisible by isHudVisible

                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = DarkNavy
                ) {
                    when (state) {
                        AppState.DISCOVERY -> {
                            setImmersiveMode(false)
                            DiscoveryScreen(
                                hosts = hosts,
                                onConnectHost = { targetHost, pin ->
                                    initiateConnection(targetHost, pin)
                                },
                                onManualConnect = { ip, port, pin ->
                                    val manualHost = DiscoveredHost(
                                        id = "manual_$ip",
                                        name = "Windows PC ($ip)",
                                        ip = ip,
                                        port = port,
                                        os = "windows",
                                        version = "1.0.0",
                                        hostRemoteDesktop = true,
                                        hostExtendedDisplay = true,
                                        lastSeen = System.currentTimeMillis()
                                    )
                                    initiateConnection(manualHost, pin)
                                }
                            )
                        }
                        AppState.CONNECTING -> {
                            setImmersiveMode(true)
                            ConnectingScreen(
                                host = host,
                                status = status,
                                onCancel = { resetToDiscovery() }
                            )
                        }
                        AppState.STREAMING -> {
                            setImmersiveMode(true)
                            StreamScreen(
                                host = host,
                                eglBase = rootEglBase,
                                videoTrack = remoteVideoTrack,
                                hudVisible = hudVisible,
                                onTouchAction = { x, y, action ->
                                    touchInputManager?.processMotionEvent(action, x, y)?.let { event ->
                                        webRtcReceiver?.sendInputEvent(event)
                                    }
                                },
                                onToggleHud = { isHudVisible.value = !isHudVisible.value },
                                onDisconnect = { resetToDiscovery() },
                                onRendererReady = { renderer ->
                                    surfaceViewRenderer = renderer
                                    remoteVideoTrack?.addSink(renderer)
                                }
                            )
                        }
                    }
                }
            }
        }
    }

    private fun setImmersiveMode(enable: Boolean) {
        val windowInsetsController = WindowCompat.getInsetsController(window, window.decorView)
        if (enable) {
            windowInsetsController.systemBarsBehavior =
                WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            windowInsetsController.hide(WindowInsetsCompat.Type.systemBars())
        } else {
            windowInsetsController.show(WindowInsetsCompat.Type.systemBars())
        }
    }

    private fun initiateConnection(host: DiscoveredHost, pin: String) {
        activeHost.value = host
        appState.value = AppState.CONNECTING
        statusMessage.value = "Connecting to ${host.name} (${host.ip})..."

        // Setup touch manager with phone display dimensions
        val displayMetrics = resources.displayMetrics
        touchInputManager = TouchInputManager(displayMetrics.widthPixels, displayMetrics.heightPixels)

        // Setup WebRTC Engine
        webRtcReceiver = WebRtcReceiver(this, rootEglBase, this)
        webRtcReceiver?.createPeerConnection()

        // Connect WebSocket Signaling
        signalingClient.connect(host.ip, host.port, this)
        signalingClient.sendPairRequest(pin, "extended_display")
    }

    private fun resetToDiscovery() {
        try {
            remoteVideoTrack?.let { track ->
                surfaceViewRenderer?.let { renderer -> track.removeSink(renderer) }
            }
            webRtcReceiver?.close()
            webRtcReceiver = null
            signalingClient.disconnect()
        } catch (e: Exception) {
            e.printStackTrace()
        }
        appState.value = AppState.DISCOVERY
        activeHost.value = null
        statusMessage.value = "Ready to connect"
    }

    // --- Signaling Callbacks ---
    override fun onConnected() {
        runOnUiThread { statusMessage.value = "Authenticating pairing with Host..." }
    }

    override fun onPairResponse(approved: Boolean, payload: PairResponsePayload?) {
        runOnUiThread {
            if (approved) {
                statusMessage.value = "Pairing Approved! Starting extended monitor stream..."
                appState.value = AppState.STREAMING
            } else {
                statusMessage.value = "Pairing rejected: ${payload?.reason ?: "Invalid PIN"}"
                resetToDiscovery()
            }
        }
    }

    override fun onRemoteOffer(sdp: String) {
        webRtcReceiver?.handleRemoteOffer(sdp) { answerSdp ->
            signalingClient.sendAnswer(answerSdp)
        }
    }

    override fun onRemoteAnswer(sdp: String) {}

    override fun onRemoteIceCandidate(sdpMid: String?, sdpMLineIndex: Int, candidate: String) {
        webRtcReceiver?.addRemoteIceCandidate(sdpMid, sdpMLineIndex, candidate)
    }

    override fun onError(error: String) {
        runOnUiThread {
            statusMessage.value = "Error: $error"
            resetToDiscovery()
        }
    }

    override fun onDisconnected() {
        runOnUiThread { resetToDiscovery() }
    }

    // --- WebRTC Callbacks ---
    override fun onTrackReceived(videoTrack: VideoTrack) {
        runOnUiThread {
            remoteVideoTrack = videoTrack
            surfaceViewRenderer?.let { renderer ->
                videoTrack.addSink(renderer)
            }
        }
    }

    override fun onIceCandidateGenerated(sdpMid: String?, sdpMLineIndex: Int, candidate: String) {
        signalingClient.sendIceCandidate(sdpMid, sdpMLineIndex, candidate)
    }

    override fun onDataChannelReady() {}

    override fun onConnectionStateChanged(state: PeerConnection.PeerConnectionState) {
        if (state == PeerConnection.PeerConnectionState.DISCONNECTED ||
            state == PeerConnection.PeerConnectionState.FAILED
        ) {
            runOnUiThread { resetToDiscovery() }
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        discoveryManager.stopListening()
        resetToDiscovery()
        rootEglBase.release()
    }
}

// -------------------------------------------------------------
// Jetpack Compose UI Screens
// -------------------------------------------------------------

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DiscoveryScreen(
    hosts: List<DiscoveredHost>,
    onConnectHost: (DiscoveredHost, String) -> Unit,
    onManualConnect: (String, Int, String) -> Unit
) {
    var selectedHostForPin by remember { mutableStateOf<DiscoveredHost?>(null) }
    var pinText by remember { mutableStateOf("") }
    var showManualDialog by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .padding(horizontal = 20.dp, vertical = 16.dp)
    ) {
        // App Header
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    modifier = Modifier
                        .size(44.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(TealAccent.copy(alpha = 0.2f))
                        .border(1.dp, TealAccent, RoundedCornerShape(12.dp)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.Tv,
                        contentDescription = "AirDesk Logo",
                        tint = TealAccent,
                        modifier = Modifier.size(24.dp)
                    )
                }

                Spacer(modifier = Modifier.width(12.dp))

                Column {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            text = "AirDesk",
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold,
                            color = Color.White
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = "Receiver",
                            style = MaterialTheme.typography.labelSmall,
                            color = TealAccent,
                            modifier = Modifier
                                .background(TealAccent.copy(alpha = 0.15f), RoundedCornerShape(4.dp))
                                .padding(horizontal = 6.dp, vertical = 2.dp)
                        )
                    }
                    Text(
                        text = "Wireless Extended Desktop Monitor",
                        style = MaterialTheme.typography.bodySmall,
                        color = Color.Gray
                    )
                }
            }

            IconButton(
                onClick = { showManualDialog = true },
                modifier = Modifier
                    .clip(RoundedCornerShape(10.dp))
                    .background(Color(0xFF1E293B))
            ) {
                Icon(
                    imageVector = Icons.Default.AddLink,
                    contentDescription = "Direct IP",
                    tint = TealAccent
                )
            }
        }

        Spacer(modifier = Modifier.height(20.dp))

        // Hero Explainer Card
        Card(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(16.dp),
            colors = CardDefaults.cardColors(containerColor = Color(0xFF111827))
        ) {
            Column(modifier = Modifier.padding(16.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = Icons.Default.CastConnected,
                        contentDescription = null,
                        tint = TealAccent,
                        modifier = Modifier.size(20.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = "Extended Monitor Mode",
                        fontWeight = FontWeight.SemiBold,
                        color = Color.White,
                        fontSize = 15.sp
                    )
                }
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = "Select your Windows PC below to turn this smartphone into Display 2. Windows will treat your phone as an independent secondary screen.",
                    color = Color.LightGray,
                    fontSize = 12.sp,
                    lineHeight = 16.sp
                )
            }
        }

        Spacer(modifier = Modifier.height(20.dp))

        // Discovered Hosts Title
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "Nearby Windows Hosts",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.SemiBold,
                color = Color.White
            )
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    modifier = Modifier
                        .size(8.dp)
                        .clip(CircleShape)
                        .background(Color(0xFF10B981))
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = "Scanning (UDP 42888)",
                    fontSize = 11.sp,
                    color = Color.Gray
                )
            }
        }

        Spacer(modifier = Modifier.height(12.dp))

        if (hosts.isEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f),
                contentAlignment = Alignment.Center
            ) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    CircularProgressIndicator(
                        color = TealAccent,
                        modifier = Modifier.size(36.dp),
                        strokeWidth = 3.dp
                    )
                    Spacer(modifier = Modifier.height(16.dp))
                    Text(
                        text = "Searching for AirDesk on Wi-Fi...",
                        color = Color.White,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Medium
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = "Ensure AirDesk Host is open on your Windows PC and both devices are on the same Wi-Fi.",
                        color = Color.Gray,
                        fontSize = 12.sp,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.padding(horizontal = 32.dp)
                    )
                }
            }
        } else {
            LazyColumn(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                items(hosts) { host ->
                    HostCard(
                        host = host,
                        onConnect = { selectedHostForPin = host }
                    )
                }
            }
        }
    }

    // PIN Entry Dialog
    selectedHostForPin?.let { host ->
        AlertDialog(
            onDismissRequest = { selectedHostForPin = null },
            title = {
                Text(
                    text = "Pair with ${host.name}",
                    fontWeight = FontWeight.Bold,
                    color = Color.White
                )
            },
            text = {
                Column {
                    Text(
                        text = "Enter the 6-digit Host PIN displayed in AirDesk on your Windows PC:",
                        color = Color.LightGray,
                        fontSize = 13.sp
                    )
                    Spacer(modifier = Modifier.height(16.dp))
                    OutlinedTextField(
                        value = pinText,
                        onValueChange = { if (it.length <= 6) pinText = it },
                        label = { Text("6-Digit PIN") },
                        placeholder = { Text("123456") },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = TealAccent,
                            focusedLabelColor = TealAccent,
                            cursorColor = TealAccent
                        ),
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val pin = pinText.trim()
                        if (pin.length == 6) {
                            val target = selectedHostForPin!!
                            selectedHostForPin = null
                            pinText = ""
                            onConnectHost(target, pin)
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = TealAccent)
                ) {
                    Text("Connect", color = DarkNavy, fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { selectedHostForPin = null }) {
                    Text("Cancel", color = Color.Gray)
                }
            },
            containerColor = Color(0xFF1E293B)
        )
    }

    // Manual Direct IP Dialog
    if (showManualDialog) {
        var ipInput by remember { mutableStateOf("") }
        var pinInput by remember { mutableStateOf("") }

        AlertDialog(
            onDismissRequest = { showManualDialog = false },
            title = {
                Text(
                    text = "Direct IP Connection",
                    fontWeight = FontWeight.Bold,
                    color = Color.White
                )
            },
            text = {
                Column {
                    Text(
                        text = "Connect directly across subnets, VPN, or phone mobile hotspot:",
                        color = Color.LightGray,
                        fontSize = 12.sp
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                    OutlinedTextField(
                        value = ipInput,
                        onValueChange = { ipInput = it },
                        label = { Text("Windows PC IP Address") },
                        placeholder = { Text("192.168.1.100") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    OutlinedTextField(
                        value = pinInput,
                        onValueChange = { if (it.length <= 6) pinInput = it },
                        label = { Text("Host Security PIN") },
                        placeholder = { Text("6-digit PIN") },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        if (ipInput.isNotBlank() && pinInput.length == 6) {
                            showManualDialog = false
                            onManualConnect(ipInput.trim(), 42889, pinInput.trim())
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = TealAccent)
                ) {
                    Text("Connect", color = DarkNavy, fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { showManualDialog = false }) {
                    Text("Cancel", color = Color.Gray)
                }
            },
            containerColor = Color(0xFF1E293B)
        )
    }
}

@Composable
fun HostCard(
    host: DiscoveredHost,
    onConnect: () -> Unit
) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onConnect() },
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF1E293B)),
        border = CardDefaults.outlinedCardBorder().copy(brush = androidx.compose.ui.graphics.SolidColor(Color(0xFF334155)))
    ) {
        Row(
            modifier = Modifier
                .padding(16.dp)
                .fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    modifier = Modifier
                        .size(48.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(Color(0xFF0F172A)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.LaptopWindows,
                        contentDescription = "Windows PC",
                        tint = TealAccent,
                        modifier = Modifier.size(28.dp)
                    )
                }

                Spacer(modifier = Modifier.width(14.dp))

                Column {
                    Text(
                        text = host.name,
                        fontWeight = FontWeight.Bold,
                        color = Color.White,
                        fontSize = 15.sp
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = "${host.ip}:${host.port}",
                        fontFamily = FontFamily.Monospace,
                        fontSize = 12.sp,
                        color = Color.Gray
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Row {
                        Text(
                            text = "Extended Display Ready",
                            fontSize = 10.sp,
                            color = TealAccent,
                            modifier = Modifier
                                .background(TealAccent.copy(alpha = 0.15f), RoundedCornerShape(4.dp))
                                .padding(horizontal = 6.dp, vertical = 2.dp)
                        )
                    }
                }
            }

            Button(
                onClick = onConnect,
                colors = ButtonDefaults.buttonColors(containerColor = TealAccent),
                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
                shape = RoundedCornerShape(10.dp)
            ) {
                Text(
                    text = "Connect",
                    color = DarkNavy,
                    fontWeight = FontWeight.Bold,
                    fontSize = 13.sp
                )
            }
        }
    }
}

@Composable
fun ConnectingScreen(
    host: DiscoveredHost?,
    status: String,
    onCancel: () -> Unit
) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(DarkNavy),
        contentAlignment = Alignment.Center
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.padding(32.dp)
        ) {
            CircularProgressIndicator(
                color = TealAccent,
                modifier = Modifier.size(56.dp),
                strokeWidth = 4.dp
            )
            Spacer(modifier = Modifier.height(28.dp))
            Text(
                text = "Connecting to Display 2...",
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold,
                color = Color.White
            )
            Spacer(modifier = Modifier.height(8.dp))
            Text(
                text = status,
                color = Color.LightGray,
                fontSize = 13.sp,
                textAlign = TextAlign.Center
            )
            Spacer(modifier = Modifier.height(32.dp))
            OutlinedButton(
                onClick = onCancel,
                colors = ButtonDefaults.outlinedButtonColors(contentColor = Color.White)
            ) {
                Text("Cancel")
            }
        }
    }
}

@Composable
fun StreamScreen(
    host: DiscoveredHost?,
    eglBase: EglBase,
    videoTrack: VideoTrack?,
    hudVisible: Boolean,
    onTouchAction: (Float, Float, String) -> Unit,
    onToggleHud: () -> Unit,
    onDisconnect: () -> Unit,
    onRendererReady: (SurfaceViewRenderer) -> Unit
) {
    val context = LocalContext.current

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Black)
            .pointerInput(Unit) {
                detectTapGestures(
                    onTap = { offset ->
                        onTouchAction(offset.x, offset.y, "mouse_down")
                        onTouchAction(offset.x, offset.y, "mouse_up")
                        onToggleHud()
                    },
                    onDoubleTap = { offset ->
                        onTouchAction(offset.x, offset.y, "double_click")
                    },
                    onLongPress = { offset ->
                        onTouchAction(offset.x, offset.y, "right_click")
                    }
                )
            }
            .pointerInput(Unit) {
                detectDragGestures(
                    onDragStart = { offset ->
                        onTouchAction(offset.x, offset.y, "mouse_down")
                    },
                    onDrag = { change, _ ->
                        change.consume()
                        onTouchAction(change.position.x, change.position.y, "mouse_move")
                    },
                    onDragEnd = {
                        onTouchAction(0f, 0f, "mouse_up")
                    },
                    onDragCancel = {
                        onTouchAction(0f, 0f, "mouse_up")
                    }
                )
            }
    ) {
        // Hardware-Accelerated Video Surface
        AndroidView(
            modifier = Modifier.fillMaxSize(),
            factory = {
                SurfaceViewRenderer(context).apply {
                    init(eglBase.eglBaseContext, null)
                    setScalingType(RendererCommon.ScalingType.SCALE_ASPECT_FIT)
                    setEnableHardwareScaler(true)
                    onRendererReady(this)
                }
            }
        )

        // Floating HUD Overlay
        AnimatedVisibility(
            visible = hudVisible,
            enter = fadeIn() + slideInVertically(),
            exit = fadeOut() + slideOutVertically(),
            modifier = Modifier
                .align(Alignment.TopCenter)
                .statusBarsPadding()
                .padding(16.dp)
        ) {
            Row(
                modifier = Modifier
                    .clip(RoundedCornerShape(30.dp))
                    .background(Color(0xCC080C14))
                    .border(1.dp, Color(0x4400B4D8), RoundedCornerShape(30.dp))
                    .padding(horizontal = 16.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier
                        .size(8.dp)
                        .clip(CircleShape)
                        .background(Color(0xFF10B981))
                )
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    text = "${host?.name ?: "PC"} • Display 2 (60 FPS)",
                    color = Color.White,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium
                )
                Spacer(modifier = Modifier.width(16.dp))
                Button(
                    onClick = onDisconnect,
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFEF4444)),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier.height(28.dp)
                ) {
                    Text("Disconnect", fontSize = 11.sp, color = Color.White)
                }
            }
        }
    }
}
