import React, { useState, useEffect } from 'react';
import { X, Loader2, Minus, Plus, Banknote } from 'lucide-react';
import { DENOMINATIONS_BY_CURRENCY } from '../../lib/constants';
import { calcDenomTotal, formatDenomLabel, formatMoney } from '../../lib/formatters';

export default function CashReconcileModal({
  account,
  accountBalance = 0,
  initialCounts = {},
  currency = 'INR',
  privacyLevel = 'off',
  onClose,
  onSave
}) {
  const [counts, setCounts] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (account) {
      setCounts({ ...(initialCounts || {}) });
      setSubmitting(false);
    }
  }, [account, initialCounts]);

  useEffect(() => {
    if (!account) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [account, submitting, onClose]);

  if (!account) return null;

  const hideBalances = privacyLevel === 'balances' || privacyLevel === 'all';
  const hideAll = privacyLevel === 'all';
  const config = DENOMINATIONS_BY_CURRENCY[currency] || DENOMINATIONS_BY_CURRENCY.INR;
  const countedTotal = calcDenomTotal(counts);
  const diff = Math.round((accountBalance - countedTotal) * 100) / 100;

  const setDenom = (denom, rawVal) => {
    const val = Math.max(0, Math.trunc(Number(rawVal) || 0));
    const key = String(denom);
    setCounts((prev) => {
      const next = { ...prev };
      if (val === 0) delete next[key];
      else next[key] = val;
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const ok = await onSave(account.id, counts);
      if (ok) onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const renderSection = (title, list) => (
    <div className="space-y-2">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{title}</p>
      <div className="space-y-1.5">
        {list.map((denom) => {
          const key = String(denom);
          const cnt = Number(counts[key]) || 0;
          const sub = denom * cnt;
          return (
            <div
              key={key}
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-hairline bg-surface"
            >
              <div className="min-w-[74px]">
                <span className="font-mono text-sm font-bold text-ink">{formatDenomLabel(denom, currency)}</span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={submitting || cnt === 0}
                  onClick={() => setDenom(denom, cnt - 1)}
                  aria-label={`Decrease ${formatDenomLabel(denom, currency)}`}
                  className="w-7 h-7 rounded-md border border-hairline bg-canvas flex items-center justify-center text-ink hover:bg-hairline/40 disabled:opacity-30"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  type="number"
                  min="0"
                  step="1"
                  disabled={submitting}
                  value={cnt === 0 ? '' : cnt}
                  placeholder="0"
                  onChange={(e) => setDenom(denom, e.target.value)}
                  className="w-14 text-center py-1 text-sm font-mono font-semibold bg-canvas border border-hairline rounded-md focus:outline-none focus:border-ink"
                />
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setDenom(denom, cnt + 1)}
                  aria-label={`Increase ${formatDenomLabel(denom, currency)}`}
                  className="w-7 h-7 rounded-md border border-hairline bg-canvas flex items-center justify-center text-ink hover:bg-hairline/40 disabled:opacity-30"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <span className="font-mono text-xs text-muted min-w-[72px] text-right tabular-nums">
                {sub > 0 ? formatMoney(sub, currency, hideAll) : '—'}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={() => { if (!submitting) onClose(); }}
    >
      <div
        className="bg-surface rounded-2xl max-w-md w-full shadow-xl border border-hairline overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-hairline flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Banknote className="w-4 h-4 text-ink" />
            <div>
              <h3 className="text-base font-bold text-ink leading-tight">Cash Breakdown</h3>
              <p className="text-[11px] text-muted">{account.name}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close"
            className="text-muted hover:text-ink disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-canvas border border-hairline text-xs">
            <div>
              <span className="text-muted block">Counted</span>
              <strong className="font-mono text-sm text-ink tabular-nums">
                {formatMoney(countedTotal, currency, hideBalances)}
              </strong>
            </div>
            <div>
              <span className="text-muted block">Balance</span>
              <strong className="font-mono text-sm text-ink tabular-nums">
                {formatMoney(accountBalance, currency, hideBalances)}
              </strong>
            </div>
            <div className="text-right">
              <span className="text-muted block">Difference</span>
              <strong className={`font-mono text-sm tabular-nums ${
                Math.abs(diff) < 0.01 ? 'text-positive' : 'text-amber-700'
              }`}>
                {Math.abs(diff) < 0.01 ? 'Matched' : formatMoney(diff, currency, hideBalances)}
              </strong>
            </div>
          </div>

          {renderSection('Notes', config.notes)}
          {renderSection('Coins', config.coins)}

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              disabled={submitting || Object.keys(counts).length === 0}
              onClick={() => setCounts({})}
              className="text-xs font-medium text-muted hover:text-negative disabled:opacity-30"
            >
              Clear all
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-muted hover:text-ink rounded-lg disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-ink hover:bg-neutral-800 rounded-lg disabled:opacity-60"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{submitting ? 'Saving...' : 'Save Counts'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
