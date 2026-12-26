import { useEffect, useState } from 'react';
import { useAuth } from '../auth/useAuth.js';
import UserPanel from '../components/admin/UserPanel.jsx';
import { CheckTag, StatusTag } from '../components/admin/UserTags.jsx';
import { Alert, Avatar, Chip, Input, Pager, Tag } from '../components/ui/index.js';
import api from '../lib/api.js';
import { formError } from '../lib/errors.js';
import { monthYear } from '../lib/verification.js';

const FILTERS = [
  ['all', 'All', {}],
  ['traveller', 'Travellers', { role: 'traveller' }],
  ['host', 'Hosts', { role: 'host' }],
  ['guide', 'Guides', { role: 'guide' }],
  ['admin', 'Admins', { role: 'admin' }],
  ['suspended', 'Suspended', { suspended: 'true' }],
];
const ROLE = { traveller: 'Traveller', host: 'Host', guide: 'Guide', admin: 'Admin' };
const COLUMNS = ['Name', 'Role', 'Checks', 'Two-step', 'Status'];
const TYPING_PAUSE_MS = 300;

/** /admin/users: find anyone by name, email or role, and suspend or reactivate them (US-027). */
export default function AdminUsersPage() {
  const { user: me } = useAuth();
  const [text, setText] = useState('');
  const [query, setQuery] = useState({ filter: 'all', q: '', page: 1 });
  const [result, setResult] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [version, setVersion] = useState(0); // bumped after a change to refresh the list and counts
  const [error, setError] = useState(null);

  // Search once the admin stops typing.
  useEffect(() => {
    const timer = setTimeout(
      () => setQuery((s) => (s.q === text.trim() ? s : { ...s, q: text.trim(), page: 1 })),
      TYPING_PAUSE_MS,
    );
    return () => clearTimeout(timer);
  }, [text]);

  useEffect(() => {
    let live = true;
    const [, , filter] = FILTERS.find(([key]) => key === query.filter);
    api
      .get('/admin/users', {
        params: { ...filter, ...(query.q ? { q: query.q } : {}), page: query.page },
      })
      .then(({ data }) => {
        if (!live) return;
        setError(null);
        setResult(data);
      })
      .catch((err) => live && setError(formError(err).message));
    return () => {
      live = false;
    };
  }, [query, version]);

  const items = result?.items ?? [];
  const selected = items.find((u) => u.id === selectedId) ?? null;

  function changed(user) {
    setResult((r) => ({ ...r, items: r.items.map((u) => (u.id === user.id ? user : u)) }));
    setVersion((n) => n + 1);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-[13px] font-semibold tracking-[0.1em] text-slate uppercase">
            Admin
          </span>
          <h1 className="m-0 text-[clamp(30px,3vw,44px)] leading-[1.05] font-semibold">Users</h1>
        </div>
        <Input
          label="Search by name or email"
          type="search"
          maxLength={100}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full sm:w-80"
        />
      </div>

      <div role="group" aria-label="Show people" className="flex flex-wrap gap-2">
        {FILTERS.map(([key, label]) => (
          <Chip
            key={key}
            on={query.filter === key}
            onClick={() => setQuery((s) => ({ ...s, filter: key, page: 1 }))}
          >
            {label}
            {result && ` · ${result.counts[key]}`}
          </Chip>
        ))}
      </div>

      {error && <Alert>{error}</Alert>}
      {!result && !error && (
        <p role="status" className="m-0 text-slate">
          Loading…
        </p>
      )}

      {result && (
        <div
          className={[
            'grid items-start gap-5',
            selected ? 'min-[1440px]:grid-cols-[minmax(0,1fr)_316px]' : '',
          ].join(' ')}
        >
          {selected && (
            <div className="min-[1440px]:order-2">
              <UserPanel
                key={selected.id}
                user={selected}
                isSelf={selected.id === me?.id}
                onChanged={changed}
              />
            </div>
          )}
          <section
            aria-label="People"
            className="min-w-0 rounded-[24px] p-2 shadow-[inset_0_0_0_1.5px_var(--color-line)]"
          >
            <p role="status" className="sr-only">
              {result.total} {result.total === 1 ? 'person' : 'people'} found
            </p>
            {items.length === 0 ? (
              <p className="m-0 p-4 text-slate">Nobody matches this search.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] border-collapse text-left text-[15px]">
                  <thead>
                    <tr>
                      {COLUMNS.map((c) => (
                        <th key={c} className="px-3.5 py-3 text-[13px] font-semibold text-slate">
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((u) => (
                      <tr
                        key={u.id}
                        className={[
                          'border-t border-line',
                          u.id === selectedId ? 'bg-marigold-tint' : '',
                        ].join(' ')}
                      >
                        <td className="p-0">
                          <button
                            type="button"
                            aria-pressed={u.id === selectedId}
                            onClick={() => setSelectedId(u.id === selectedId ? null : u.id)}
                            className="flex min-h-16 w-full cursor-pointer items-center gap-3 border-0 bg-transparent px-3.5 text-left"
                          >
                            <Avatar user={u} size={32} />
                            <span className="flex min-w-0 flex-col leading-tight">
                              <b>{u.name}</b>{' '}
                              <span className="text-[13px] text-slate">{u.email}</span>
                            </span>
                          </button>
                        </td>
                        <td className="px-3.5 py-2">
                          <span className="flex flex-col items-start gap-1">
                            <Tag>{ROLE[u.role]}</Tag>
                            <span className="text-[13px] text-slate">{u.area || u.country}</span>
                          </span>
                        </td>
                        <td className="px-3.5 py-2">
                          <CheckTag user={u} />
                        </td>
                        <td className="px-3.5 py-2">{u.twoStep.enabled ? 'On' : 'Off'}</td>
                        <td className="px-3.5 py-2">
                          <span className="flex flex-col items-start gap-1">
                            <StatusTag user={u} />
                            <span className="text-[13px] text-slate">
                              since {monthYear(u.isSuspended ? u.suspendedAt : u.joinedAt)}
                            </span>
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Pager
              {...result}
              shown={items.length}
              onPage={(page) => setQuery((s) => ({ ...s, page }))}
            />
          </section>
        </div>
      )}
    </div>
  );
}
