import React, { useEffect, useState } from 'react';
import { Card } from '../../components/ui/Card';
import { fetchHosts } from '../../api/directory';
import { fetchPromoterSettings, savePromoterSettings, type PromoterSettings } from '../../api/promoters';
import type { Host } from '../../types';

/** Turn Promoters on, for every host or only the pilot hosts picked here. */
export const PromoterSettingsCard: React.FC = () => {
  const [s, setS] = useState<PromoterSettings | null>(null);
  const [search, setSearch] = useState('');
  const [found, setFound] = useState<Host[]>([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetchPromoterSettings()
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

  const save = async (next: PromoterSettings) => {
    setS(next);
    setSaving(true);
    setMsg('');
    try {
      await savePromoterSettings({ ...next, host_ids: next.hosts.map((h) => h.id) });
      setMsg('Saved. Takes effect within a minute.');
    } catch (e) {
      setMsg((e as Error).message || 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  if (!s) return <Card className="p-6 bg-white/95 text-sm text-slate-400">{msg || 'Loading…'}</Card>;

  const pilot = s.hosts.length > 0;
  const matches = search.trim().length < 2 ? [] : found;
  return (
    <Card className="p-6 bg-white/95 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h4 className="font-display text-lg font-semibold text-ink">Who can use Promoters</h4>
          <p className="mt-1 text-xs text-mist">
            Off: no host sees it, links go to Explore, no commission is saved. On: only the hosts below, or every host
            when the list is empty.
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold text-ink">
          <input
            type="checkbox"
            className="h-4 w-4"
            checked={s.enabled}
            disabled={saving}
            onChange={(e) => void save({ ...s, enabled: e.target.checked })}
          />
          {s.enabled ? 'On' : 'Off'}
        </label>
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold text-slate-500">
          {pilot ? `Pilot hosts (${s.hosts.length})` : 'All hosts (no pilot list)'}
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
      {msg && <p className="text-xs text-slate-500">{msg}</p>}
    </Card>
  );
};
