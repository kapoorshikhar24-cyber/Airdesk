import React, { useState } from 'react';
import { DeviceCard } from './DeviceCard';
import { DeviceInfo } from '@shared/protocol';
import { Search, Plus, Radio, Cast, Wifi, ShieldAlert } from 'lucide-react';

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
      {/* Controls & Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white tracking-tight">Your Devices</h2>
          <p className="text-xs text-slate-400">
            Connect and work across your PCs, laptops, and mobile devices seamlessly.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="Filter devices..."
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className="pl-9 pr-3.5 py-1.5 bg-slate-800/80 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 w-44 sm:w-56"
            />
          </div>

          <button
            onClick={() => setShowManualModal(true)}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-300 hover:text-white transition"
          >
            <Plus className="w-3.5 h-3.5 text-cyan-400" />
            <span>Connect by IP</span>
          </button>
        </div>
      </div>

      {/* Grid of Devices */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {/* Local Machine Always Displayed First */}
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

        {/* Empty state animation if no peers discovered yet */}
        {peers.length === 0 && (
          <div className="col-span-1 md:col-span-2 lg:col-span-2 p-8 rounded-2xl border border-dashed border-slate-800 flex flex-col items-center justify-center text-center space-y-3 bg-slate-900/40">
            <div className="w-12 h-12 rounded-full bg-cyan-950/60 border border-cyan-800/50 flex items-center justify-center text-cyan-400 animate-pulse">
              <Wifi className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-slate-200">
                Searching for nearby devices...
              </h4>
              <p className="text-xs text-slate-500 max-w-sm mt-1">
                Open AirDesk on your other Windows PC, or visit{' '}
                <span className="text-cyan-400 font-mono">http://{localDevice?.ip}:42889</span> on your
                tablet or phone on the same Wi-Fi.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Manual IP Modal */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md p-6 rounded-2xl glass-panel bg-slate-900 border border-slate-700 shadow-2xl">
            <h3 className="text-base font-bold text-white mb-1">Direct IP Connection</h3>
            <p className="text-xs text-slate-400 mb-4">
              Connect directly to a machine on a different subnet, VPN, or mobile hotspot.
            </p>

            <form onSubmit={handleManualSubmit}>
              <div className="mb-4">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Host IP Address
                </label>
                <input
                  type="text"
                  placeholder="e.g. 192.168.1.150"
                  value={manualIp}
                  onChange={(e) => setManualIp(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-cyan-500"
                  autoFocus
                  required
                />
              </div>

              <div className="flex justify-end space-x-2.5">
                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shadow glow-cyan transition"
                >
                  Connect
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
