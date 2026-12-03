import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ExternalLink, QrCode, Smartphone, X } from 'lucide-react';
import { getServiceEndpoints } from '../config/endpoints';

export default function VolunteerQRModal({ open, onClose }) {
  const [networkInfo, setNetworkInfo] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);

    const { isDevVite, opsHttp, publicAppOrigin } = getServiceEndpoints();
    if (!isDevVite) {
      setNetworkInfo({
        lanIp: window.location.host,
        port: window.location.port || (window.location.protocol === 'https:' ? 443 : 80),
        defaultZoneUrl: `${publicAppOrigin}/volunteer/ZONE_EAST_EXIT`,
      });
      setLoading(false);
      return;
    }

    fetch(`${opsHttp}/api/network-info`)
      .then((r) => r.json())
      .then((data) => {
        if (active) setNetworkInfo(data);
      })
      .catch(() => {
        if (active) {
          const fallbackHost = window.location.hostname || 'localhost';
          setNetworkInfo({
            lanIp: fallbackHost,
            port: 5173,
            defaultZoneUrl: `http://${fallbackHost}:5173/volunteer/ZONE_EAST_EXIT`,
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  const qrUrl =
    networkInfo?.defaultZoneUrl ||
    `http://${window.location.hostname || 'localhost'}:5173/volunteer/ZONE_EAST_EXIT`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0B0F19] p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/40 bg-sky-500/15 text-sky-400">
              <QrCode className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">QR Volunteer Phone Dispatch</h3>
              <p className="text-[11px] text-slate-400">Zero app install · Same Wi-Fi / Hotspot</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR modal"
            className="rounded-lg border border-white/10 bg-slate-800/80 p-1.5 text-slate-300 hover:bg-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col items-center gap-4">
          <div className="rounded-2xl bg-white p-4 shadow-inner">
            <QRCodeSVG value={qrUrl} size={200} level="M" includeMargin={false} />
          </div>

          <div className="w-full rounded-xl border border-white/10 bg-slate-900/80 p-3 text-center">
            <div className="mb-1 flex items-center justify-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <Smartphone className="h-3.5 w-3.5 text-sky-400" />
              {loading ? 'Detecting LAN IP…' : `LAN IP: ${networkInfo?.lanIp || 'localhost'}`}
            </div>
            <code className="block break-all text-xs font-mono text-sky-300">{qrUrl}</code>
          </div>

          <div className="flex w-full gap-2">
            <a
              href="/volunteer/ZONE_EAST_EXIT"
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-sky-400"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open Volunteer Simulator Tab
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
