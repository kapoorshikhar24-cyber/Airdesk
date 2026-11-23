import React, { useState } from 'react';
import { DeviceCard } from './DeviceCard';
import { DeviceInfo } from '@shared/protocol';
import { Search, Plus, Wifi, Globe, X, ArrowRight } from 'lucide-react';

interface DeviceListProps {
  peers: DeviceInfo[];
  localDevice: DeviceInfo | null;
  onConnectRemote: (device: DeviceInfo) => void;
  onConnectExtend: (device: DeviceInfo) => void;
  onManualConnect: (ip: string, port: number) => void;
}

export const DeviceList: React.FC<DeviceListProps> = ({
  peers,
  localDevice,
  onConnectRemote,
  onConnectExtend,
  onManualConnect,
}) => {
  const [searchFilter, setSearchFilter] = useState('');
  const [manualIp, setManualIp] = useState('');
  const [showManualModal, setShowManualModal] = useState(false);

  const filteredPeers = peers.filter(
    (p) =>
      p.name.toLowerCase().includes(searchFilter.toLowerCase()) ||
      p.ip.includes(searchFilter)
  );

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualIp.trim()) {
      onManualConnect(manualIp.trim(), 42889);
      setShowManualModal(false);
      setManualIp('');
    }
  };

  return (
    <div className="flex flex-col gap-8">
      {/* Top Header & Search Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
        <div className="flex flex-col gap-1">
          <h2 className="text-2xl font-bold text-white tracking-tight">Your Devices</h2>
          <p className="text-xs text-slate-400">
            Connect and stream screens across your computers, tablets, and phones over your local network.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by device name or IP..."
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className="pl-10 pr-4 py-2.5 bg-slate-800/90 border border-slate-700/80 rounded-xl text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-500 w-52 sm:w-68 transition shadow-inner"
            />
          </div>

          <button
            onClick={() => setShowManualModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800/90 hover:bg-slate-700/90 border border-slate-700 text-xs font-bold text-slate-200 hover:text-white transition cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4 text-cyan-400" />
            <span>Connect by IP</span>
          </button>
        </div>
      </div>

      {/* Grid of Devices */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Local Machine */}
        {localDevice && (
          <DeviceCard
            device={localDevice}
            isLocal={true}
            onConnectRemote={onConnectRemote}
            onConnectExtend={onConnectExtend}
          />
        )}

        {/* Remote Discovered Devices */}
        {filteredPeers.map((peer) => (
          <DeviceCard
            key={peer.id}
            device={peer}
            isLocal={false}
            onConnectRemote={onConnectRemote}
            onConnectExtend={onConnectExtend}
          />
        ))}

        {/* Empty state animation when no peers discovered yet */}
        {peers.length === 0 && (
          <div className="col-span-1 md:col-span-2 lg:col-span-2 p-12 rounded-3xl border border-dashed border-slate-800 flex flex-col items-center justify-center text-center gap-4 bg-slate-900/40">
            <div className="w-16 h-16 rounded-3xl bg-cyan-950/70 border border-cyan-800/60 flex items-center justify-center text-cyan-400 shadow-xl glow-cyan">
              <Wifi className="w-8 h-8 radar-sweep" />
            </div>

            <div className="flex flex-col gap-1.5 max-w-md">
              <h4 className="text-base font-bold text-slate-100">
                Searching for nearby AirDesk devices...
              </h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Make sure your other PC is connected to this Wi-Fi, or open{' '}
                <span className="text-cyan-300 font-mono font-bold">
                  http://{localDevice?.ip}:42889
                </span>{' '}
                on your tablet or phone browser to stream immediately.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Manual IP Modal */}
      {showManualModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(2, 6, 23, 0.85)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
          }}
          className="p-4"
        >
          <div className="w-full max-w-md p-7 rounded-3xl airdesk-card bg-slate-900 border border-slate-700/90 shadow-2xl relative">
            <button
              onClick={() => setShowManualModal(false)}
              className="absolute top-5 right-5 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3.5 mb-5">
              <div className="w-12 h-12 rounded-2xl bg-cyan-950 border border-cyan-800/80 flex items-center justify-center text-cyan-400 shadow-md glow-cyan">
                <Globe className="w-6 h-6" />
              </div>
              <div className="flex flex-col gap-0.5">
                <h3 className="text-lg font-bold text-white">Direct IP Connection</h3>
                <p className="text-xs text-slate-400">
                  Connect directly across different subnets, VPNs, or hotspots.
                </p>
              </div>
            </div>

            <form onSubmit={handleManualSubmit} className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-2">
                  Target Host IPv4 Address
                </label>
                <input
                  type="text"
                  placeholder="e.g. 192.168.1.150"
                  value={manualIp}
                  onChange={(e) => setManualIp(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-cyan-500 shadow-inner font-mono"
                  autoFocus
                  required
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
                  className="px-5 py-2.5 rounded-xl border border-slate-700 text-xs font-bold text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-control-remote"
                >
                  <span>Connect</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
