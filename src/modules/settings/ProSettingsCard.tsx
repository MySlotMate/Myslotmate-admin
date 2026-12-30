import React, { useEffect, useState } from 'react';
import { Card } from '../../components/ui/Card';
import { fetchHosts } from '../../api/directory';
import { fetchProSettings, saveProSettings, type ProMode, type ProSettings } from '../../api/pro';
import type { Host } from '../../types';

const MODES: { id: ProMode; label: string; note: string }[] = [
  { id: 'off', label: 'Off', note: 'No host sees Pro or direct UPI. Co-hosting, codes, private events and guest upload are free.' },
  { id: 'pilot', label: 'Pilot hosts only', note: 'Only the hosts below can buy Pro, and need it for those tools. Nothing changes for other hosts.' },
  { id: 'all', label: 'All hosts', note: 'Every host can buy Pro, and needs it for those tools.' },
];

/** Open Pro to nobody, the pilot hosts picked here, or every host. */
export const ProSettingsCard: React.FC = () => {
  const [s, setS] = useState<ProSettings | null>(null);
  const [search, setSearch] = useState('');
  const [found, setFound] = useState<Host[]>([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetchProSettings()
      .then(setS)
      .catch((e: Error) => setMsg(e.message));
  }, []);

  useEffect(() => {
    if (search.trim().length < 2) return;
    const t = setTimeout(() => {
      fetchHosts({ page: 1, pageSize: 8, search: search.trim() })
        .then((r) => setFound(r.items))
        .catch(() => setFound([]));
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const save = async (next: ProSettings) => {
    const before = s;
    setS(next);
    setSaving(true);
    setMsg('');
    try {
      await saveProSettings(next);
      setMsg('Saved.');
    } catch (e) {
      setS(before); // show what the servers still use
      setMsg((e as Error).message || 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  if (!s) return <Card className="p-6 bg-white/95 text-sm text-slate-400">{msg || 'Loading…'}</Card>;

  const matches = search.trim().length < 2 ? [] : found;
  return (
    <Card className="p-6 bg-white/95 space-y-4 col-span-full">
      <div>
        <h4 className="font-display text-lg font-semibold text-ink">Who can use Pro</h4>
        <p className="mt-1 text-xs text-mist">Hosts who already pay keep Pro until it ends, whatever you choose here.</p>
      </div>

      <fieldset className="space-y-2" disabled={saving}>
        <legend className="sr-only">Who can use Pro</legend>
        {MODES.map((m) => (
          <label key={m.id} className="flex items-start gap-2 text-sm text-ink">
            <input
              type="radio"
              name="proMode"
              className="mt-0.5 h-4 w-4"
              checked={s.mode === m.id}
              onChange={() => void save({ ...s, mode: m.id })}
            />
            <span>
              <span className="font-semibold">{m.label}</span>
              <span className="block text-xs text-mist">{m.note}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <div>
        <p className="mb-2 text-xs font-semibold text-slate-500">
          Pilot hosts ({s.hosts.length})
          {s.mode === 'pilot' && s.hosts.length === 0 && '. Add one, or nobody can buy Pro.'}
        </p>
        <div className="flex flex-wrap gap-2">
          {s.hosts.map((h) => (
            <span key={h.id} className="flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1 text-xs text-ink">
              {h.name}
              <button
                aria-label={`Remove ${h.name}`}
                disabled={saving}
                className="ml-1 text-slate-400 hover:text-red-500"
                onClick={() => void save({ ...s, hosts: s.hosts.filter((x) => x.id !== h.id) })}
              >
                ×
              </button>
            </span>
          ))}
        </div>
        <div className="relative mt-3 max-w-sm">
          <input
            className="w-full rounded-xl border border-brand-100 bg-white px-3 py-2 text-sm text-ink"
            placeholder="Add a pilot host: search by name"
            aria-label="Add a pilot host"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {matches.length > 0 && (
            <ul className="absolute z-10 mt-1 w-full rounded-xl border border-slate-200 bg-white shadow">
              {matches
                .filter((h) => h.id && !s.hosts.some((x) => x.id === h.id))
                .map((h) => (
                  <li key={h.id}>
                    <button
                      disabled={saving}
                      className="w-full px-3 py-2 text-left text-sm text-ink hover:bg-brand-50"
                      onClick={() => {
                        setSearch('');
                        setFound([]);
                        void save({ ...s, hosts: [...s.hosts, { id: h.id!, name: h.name }] });
                      }}
                    >
                      {h.name} <span className="text-xs text-slate-400">{h.city}</span>
                    </button>
                  </li>
                ))}
            </ul>
          )}
        </div>
      </div>
      {msg && <p role="status" className="text-xs text-slate-500">{msg}</p>}
    </Card>
  );
};
