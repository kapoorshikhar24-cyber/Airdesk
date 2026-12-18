package com.airdesk.receiver.discovery

import android.content.Context
import android.net.wifi.WifiManager
import android.util.Log
import com.airdesk.receiver.models.DiscoveryBeacon
import com.airdesk.receiver.models.DiscoveredHost
import com.google.gson.Gson
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.net.InetSocketAddress

class DiscoveryManager(private val context: Context) {
    private val TAG = "AirDeskDiscovery"
    private val DISCOVERY_PORT = 42888
    private val gson = Gson()

    private val _hosts = MutableStateFlow<List<DiscoveredHost>>(emptyList())
    val hosts: StateFlow<List<DiscoveredHost>> = _hosts.asStateFlow()

    private var socket: DatagramSocket? = null
    private var listenJob: Job? = null
    private var pruneJob: Job? = null
    private var multicastLock: WifiManager.MulticastLock? = null

    fun startDiscovery(scope: CoroutineScope) {
        if (listenJob != null) return

        // Acquire Multicast lock to ensure UDP broadcast packets are received on Android Wi-Fi
        try {
            val wifi = context.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
            multicastLock = wifi.createMulticastLock("AirDeskMulticastLock").apply {
                setReferenceCounted(true)
                acquire()
            }
        } catch (e: Exception) {
            Log.w(TAG, "Could not acquire multicast lock: ${e.message}")
        }

        listenJob = scope.launch(Dispatchers.IO) {
            try {
                socket = DatagramSocket(null).apply {
                    reuseAddress = true
                    broadcast = true
                    bind(InetSocketAddress(DISCOVERY_PORT))
                }
                Log.d(TAG, "Listening for AirDesk Windows hosts on UDP port $DISCOVERY_PORT")

                val buffer = ByteArray(2048)
                val packet = DatagramPacket(buffer, buffer.size)

                while (isActive) {
                    socket?.receive(packet)
                    val json = String(packet.data, 0, packet.length, Charsets.UTF_8)
                    val senderIp = packet.address.hostAddress ?: continue

                    try {
                        val beacon = gson.fromJson(json, DiscoveryBeacon::class.java)
                        if (beacon != null && beacon.magic == "AIRDESK_DISCOVER") {
                            val host = beacon.device
                            host.ip = senderIp
                            host.lastSeen = System.currentTimeMillis()
                            addOrUpdateHost(host)
                        }
                    } catch (e: Exception) {
                        // ignore malformed packets
                    }
                }
            } catch (e: Exception) {
                Log.e(TAG, "UDP listener error: ${e.message}")
            }
        }

        // Periodically prune offline hosts (stale > 8 seconds)
        pruneJob = scope.launch(Dispatchers.IO) {
            while (isActive) {
                delay(4000)
                val now = System.currentTimeMillis()
                _hosts.value = _hosts.value.filter { now - it.lastSeen < 8000 }
            }
        }
    }

    private fun addOrUpdateHost(host: DiscoveredHost) {
        val current = _hosts.value.toMutableList()
        val index = current.indexOfFirst { it.id == host.id || it.ip == host.ip }
        if (index >= 0) {
            current[index] = host
        } else {
            current.add(host)
            Log.i(TAG, "Discovered AirDesk Host: ${host.name} (${host.ip})")
        }
        _hosts.value = current
    }

    fun stopDiscovery() {
        listenJob?.cancel()
        listenJob = null
        pruneJob?.cancel()
        pruneJob = null

        try {
            socket?.close()
            socket = null
        } catch (e: Exception) {
            // ignore
        }

        try {
            multicastLock?.release()
            multicastLock = null
        } catch (e: Exception) {
            // ignore
        }
    }
}
