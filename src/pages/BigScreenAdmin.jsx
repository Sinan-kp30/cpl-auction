import { ExternalLink, Maximize, Radio, Info, Copy } from 'lucide-react';
import { PageHeader, toast } from '../components/ui.jsx';
import { useDisplayPresence } from '../store/hooks.js';

export default function BigScreenAdmin() {
  const online = useDisplayPresence();
  const url = `${window.location.origin}/display`;

  const copy = async () => {
    try { await navigator.clipboard.writeText(url); toast('Display link copied', 'success'); } catch { toast(url, 'success'); }
  };

  return (
    <>
      <PageHeader title="Big Screen" subtitle="The projector / LED display lives on its own page with no admin controls.">
        <span className={`chip ${online ? 'bg-sold/15 text-sold' : 'bg-white/[0.06] text-muted'}`}><Radio size={12} /> {online ? 'Display connected' : 'No display open'}</span>
        <button className="btn-ghost" onClick={copy}><Copy size={15} /> Copy link</button>
        <button className="btn-gold" onClick={() => window.open('/display', 'cpl-display')}><ExternalLink size={16} /> Open big screen</button>
      </PageHeader>

      <div className="grid grid-cols-[1fr_20rem] items-start gap-5">
        <div className="panel p-4">
          <div className="mb-3 flex items-center justify-between px-1">
            <span className="label">Live preview</span>
            <span className="text-xs font-medium text-muted">Exactly what the audience sees</span>
          </div>
          {/* same-origin iframe: it syncs through BroadcastChannel just like a separate tab */}
          <div className="aspect-video overflow-hidden rounded-xl bg-bg ring-1 ring-white/10">
            <iframe title="Big screen preview" src="/display" className="h-full w-full border-0" />
          </div>
        </div>

        <div className="space-y-4">
          <div className="panel p-5">
            <h3 className="mb-3 text-sm font-semibold">Run it on the projector</h3>
            <ol className="space-y-3 text-sm text-muted">
              {[
                ['Open the big screen', 'in a new tab or window on this computer.'],
                ['Drag that window', 'to the projector / LED display.'],
                ['Click the full-screen button', 'in its top-right corner (or press F).'],
                ['Run the auction from this tab.', 'The display updates instantly.'],
              ].map(([b, t], i) => (
                <li key={i} className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-gold/15 text-xs font-medium text-gold">{i + 1}</span><span><b className="font-semibold text-white">{b}</b> {t}</span></li>
              ))}
            </ol>
            <button className="btn-ghost mt-4 w-full" onClick={() => window.open('/display', 'cpl-display')}><Maximize size={15} /> Open &amp; go full screen</button>
          </div>

          <div className="rounded-2xl border border-gold/25 bg-gold/[0.06] p-5 text-sm leading-relaxed">
            <div className="mb-1.5 flex items-center gap-2 font-semibold text-gold"><Info size={16} /> Same computer only</div>
            <span className="text-muted">Admin and display sync through the browser (LocalStorage + BroadcastChannel), so both tabs must be open in the <b className="font-semibold text-white">same browser on the same computer</b>. A phone or second laptop will not receive updates.</span>
          </div>
        </div>
      </div>
    </>
  );
}
