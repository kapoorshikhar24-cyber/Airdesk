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
    <div className="space-y-6">
      {/* Top Header & Search Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pb-2 border-b border-slate-800/60">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Your Devices</h2>
          <p className="text-xs text-slate-400 mt-1">
            Connect and stream screens across your computers, tablets, and mobile phones seamlessly.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by device or IP..."
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className="pl-10 pr-4 py-2 bg-slate-800/80 border border-slate-700/80 rounded-xl text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-500 w-48 sm:w-64 transition shadow-inner"
            />
          </div>

          <button
            onClick={() => setShowManualModal(true)}
            className="btn-secondary !py-2 !px-3.5 !text-xs whitespace-nowrap cursor-pointer"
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

        {/* Empty state animation when no other devices found */}
        {peers.length === 0 && (
          <div className="col-span-1 md:col-span-2 lg:col-span-2 p-10 rounded-2xl border border-dashed border-slate-800/90 flex flex-col items-center justify-center text-center space-y-4 bg-slate-900/30">
            <div className="w-14 h-14 rounded-2xl bg-cyan-950/60 border border-cyan-800/50 flex items-center justify-center text-cyan-400 shadow-lg glow-cyan">
              <Wifi className="w-7 h-7 pulse-indicator" />
            </div>

            <div>
              <h4 className="text-sm font-bold text-slate-200">
                Searching for nearby AirDesk devices...
              </h4>
              <p className="text-xs text-slate-400 max-w-md mt-1.5 leading-relaxed">
                Open AirDesk on another Windows PC, or open{' '}
                <span className="text-cyan-300 font-mono font-medium selection:bg-cyan-950">
                  http://{localDevice?.ip}:42889
                </span>{' '}
                in Chrome or Safari on an iPad or Android phone on this Wi-Fi.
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
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
          }}
          className="p-4"
        >
          <div className="w-full max-w-md p-6 rounded-2xl glass-panel bg-slate-900 border border-slate-700/80 shadow-2xl relative">
            <button
              onClick={() => setShowManualModal(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center space-x-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-cyan-950 border border-cyan-800/70 flex items-center justify-center text-cyan-400 shadow-md">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Direct IP Connection</h3>
                <p className="text-xs text-slate-400">
                  Connect across subnets, VPNs, or mobile hotspots.
                </p>
              </div>
            </div>

            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Host IPv4 Address
                </label>
                <input
                  type="text"
                  placeholder="e.g. 192.168.1.150"
                  value={manualIp}
                  onChange={(e) => setManualIp(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-cyan-500 shadow-inner font-mono"
                  autoFocus
                  required
                />
              </div>

              <div className="flex justify-end space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
                  className="btn-secondary !py-2 !px-4 !text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary !py-2 !px-4 !text-xs cursor-pointer"
                >
                  <span>Connect</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
