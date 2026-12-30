import React, { useState, useEffect } from 'react';
import { X, Loader2, Minus, Plus, Banknote, Coins } from 'lucide-react';
import { DENOMINATIONS_BY_CURRENCY } from '../../lib/constants';
import { calcDenomTotal, formatDenomLabel, formatMoney, getDenomKey, parseDenomKey } from '../../lib/formatters';

export default function CashReconcileModal({
  account,
  accountBalance = 0,
  initialCounts = {},
  currency = 'INR',
  denomConfig = DENOMINATIONS_BY_CURRENCY,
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
  const config = denomConfig?.[currency] || DENOMINATIONS_BY_CURRENCY[currency] || DENOMINATIONS_BY_CURRENCY.INR;
  const noteSet = new Set((config.notes || []).map(Number));
  const configuredKeys = new Set([
    ...(config.notes || []).map((x) => getDenomKey(x, 'notes', config.notes)),
    ...(config.coins || []).map((x) => getDenomKey(x, 'coins', config.notes))
  ]);
  const extraDenoms = Object.entries(counts)
    .filter(([k, cnt]) => Number(cnt) > 0 && !configuredKeys.has(k))
    .map(([k]) => k)
    .sort((a, b) => parseDenomKey(b).denom - parseDenomKey(a).denom);

  const countedTotal = calcDenomTotal(counts);
  const diff = Math.round((accountBalance - countedTotal) * 100) / 100;

  const setDenomKey = (key, rawVal) => {
    const val = Math.max(0, Math.trunc(Number(rawVal) || 0));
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

  const renderSection = (title, kind, list) => {
    if (!list || list.length === 0) return null;
    return (
      <div className="space-y-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{title}</p>
        <div className="space-y-1.5">
          {list.map((entry) => {
            const key = kind === 'extra' ? String(entry) : getDenomKey(entry, kind, config.notes);
            const { denom, isCoin } = parseDenomKey(key);
            const showCoinIcon = (kind === 'coins' && noteSet.has(denom)) || (kind === 'extra' && isCoin);
            const cnt = Number(counts[key]) || 0;
            const sub = denom * cnt;
            return (
              <div
                key={key}
                className="flex items-center gap-2 px-2.5 sm:px-3 py-2 rounded-lg border border-hairline bg-surface min-w-0"
              >
                <span className="inline-flex items-center gap-1 font-mono text-xs sm:text-sm font-bold text-ink w-14 sm:w-20 shrink-0 truncate">
                  {formatDenomLabel(key, currency)}
                  {showCoinIcon && <Coins className="w-3 h-3 text-amber-600 shrink-0" title="Coin" />}
                </span>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={submitting || cnt === 0}
                    onClick={() => setDenomKey(key, cnt - 1)}
                    aria-label={`Decrease ${formatDenomLabel(key, currency)}`}
                    className="w-6 h-6 sm:w-7 sm:h-7 rounded-md border border-hairline bg-canvas flex items-center justify-center text-ink hover:bg-hairline/40 disabled:opacity-30"
                  >
                    <Minus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  </button>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    disabled={submitting}
                    value={cnt === 0 ? '' : cnt}
                    placeholder="0"
                    onChange={(e) => setDenomKey(key, e.target.value)}
                    className="w-10 sm:w-14 text-center py-1 text-xs sm:text-sm font-mono font-semibold bg-canvas border border-hairline rounded-md focus:outline-none focus:border-ink"
                  />
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setDenomKey(key, cnt + 1)}
                    aria-label={`Increase ${formatDenomLabel(key, currency)}`}
                    className="w-6 h-6 sm:w-7 sm:h-7 rounded-md border border-hairline bg-canvas flex items-center justify-center text-ink hover:bg-hairline/40 disabled:opacity-30"
                  >
                    <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  </button>
                </div>

                <span className="font-mono text-[11px] sm:text-xs text-muted flex-1 min-w-0 text-right truncate tabular-nums">
                  {sub > 0 ? (hideAll ? '•••' : formatMoney(sub, currency, false)) : '—'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4"
      onClick={() => { if (!submitting) onClose(); }}
    >
      <div
        className="bg-surface rounded-2xl max-w-md w-full shadow-xl border border-hairline overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 sm:px-5 py-4 border-b border-hairline flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <Banknote className="w-4 h-4 text-ink shrink-0" />
            <div className="min-w-0">
              <h3 className="text-base font-bold text-ink leading-tight">Cash Breakdown</h3>
              <p className="text-[11px] text-muted truncate">{account.name}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close"
            className="text-muted hover:text-ink disabled:opacity-40 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4 overflow-y-auto overflow-x-hidden">
          <div className="grid grid-cols-3 gap-2 p-2.5 sm:p-3 rounded-xl bg-canvas border border-hairline text-xs">
            <div className="min-w-0">
              <span className="text-muted block truncate">Counted</span>
              <strong className="font-mono text-xs sm:text-sm text-ink tabular-nums block truncate">
                {hideBalances ? '••••' : formatMoney(countedTotal, currency, false)}
              </strong>
            </div>
            <div className="min-w-0">
              <span className="text-muted block truncate">Balance</span>
              <strong className="font-mono text-xs sm:text-sm text-ink tabular-nums block truncate">
                {hideBalances ? '••••' : formatMoney(accountBalance, currency, false)}
              </strong>
            </div>
            <div className="text-right min-w-0">
              <span className="text-muted block truncate">Difference</span>
              <strong className={`font-mono text-xs sm:text-sm tabular-nums block truncate ${
                Math.abs(diff) < 0.01 ? 'text-positive' : 'text-amber-700'
              }`}>
                {Math.abs(diff) < 0.01 ? 'Matched' : (hideBalances ? '••••' : formatMoney(diff, currency, false))}
              </strong>
            </div>
          </div>

          {renderSection('Notes', 'notes', config.notes)}
          {renderSection('Coins', 'coins', config.coins)}
          {extraDenoms.length > 0 && renderSection('Other (saved in wallet)', 'extra', extraDenoms)}

          <div className="flex items-center justify-between gap-2 pt-2">
            <button
              type="button"
              disabled={submitting || Object.keys(counts).length === 0}
              onClick={() => setCounts({})}
              className="text-xs font-medium text-muted hover:text-negative disabled:opacity-30 shrink-0"
            >
              Clear all
            </button>
            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="px-3 sm:px-4 py-2 text-xs font-semibold text-muted hover:text-ink rounded-lg disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-4 sm:px-5 py-2 text-xs font-semibold text-white bg-ink hover:bg-neutral-800 rounded-lg disabled:opacity-60"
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
