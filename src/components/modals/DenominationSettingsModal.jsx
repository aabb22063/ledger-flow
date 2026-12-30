import React, { useState, useEffect } from 'react';
import { X, Loader2, Plus, RotateCcw, Banknote, Coins, AlertCircle } from 'lucide-react';
import { DENOMINATIONS_BY_CURRENCY, CURRENCY_SYMBOLS } from '../../lib/constants';
import { formatDenomLabel, parseDenomKey } from '../../lib/formatters';

export default function DenominationSettingsModal({
  open,
  currency = 'INR',
  denomConfig = DENOMINATIONS_BY_CURRENCY,
  cashDenominations = {},
  onClose,
  onSave
}) {
  const [selectedCurr, setSelectedCurr] = useState(currency);
  const [draft, setDraft] = useState({});
  const [newVal, setNewVal] = useState('');
  const [newKind, setNewKind] = useState('notes');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setSelectedCurr(currency);
      const clone = {};
      for (const cur of Object.keys(CURRENCY_SYMBOLS)) {
        const src = denomConfig?.[cur] || DENOMINATIONS_BY_CURRENCY[cur] || DENOMINATIONS_BY_CURRENCY.INR;
        clone[cur] = {
          notes: [...(src.notes || [])].sort((a, b) => b - a),
          coins: [...(src.coins || [])].sort((a, b) => b - a)
        };
      }
      setDraft(clone);
      setNewVal('');
      setErrorMsg('');
      setSubmitting(false);
    }
  }, [open, currency, denomConfig]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const active = draft[selectedCurr] || { notes: [], coins: [] };

  const inUseKeys = new Set();
  for (const map of Object.values(cashDenominations || {})) {
    for (const [k, cnt] of Object.entries(map || {})) {
      if (Number(cnt) > 0) inUseKeys.add(k);
    }
  }

  const handleAdd = (e) => {
    e.preventDefault();
    setErrorMsg('');
    const num = Number(newVal);
    if (!Number.isFinite(num) || num <= 0) {
      setErrorMsg('Enter a valid positive number.');
      return;
    }
    const rounded = Math.round(num * 100) / 100;
    const existsInSameKind = (active[newKind] || []).some((x) => Number(x) === rounded);
    if (existsInSameKind) {
      setErrorMsg(`${formatDenomLabel(rounded, selectedCurr)} already exists in ${newKind === 'notes' ? 'Notes' : 'Coins'}.`);
      return;
    }
    setDraft((prev) => ({
      ...prev,
      [selectedCurr]: {
        ...prev[selectedCurr],
        [newKind]: [...(prev[selectedCurr]?.[newKind] || []), rounded].sort((a, b) => b - a)
      }
    }));
    setNewVal('');
  };

  const handleRemove = (kind, val) => {
    setErrorMsg('');
    setDraft((prev) => ({
      ...prev,
      [selectedCurr]: {
        ...prev[selectedCurr],
        [kind]: (prev[selectedCurr]?.[kind] || []).filter((x) => Number(x) !== Number(val))
      }
    }));
  };

  const handleReset = () => {
    const def = DENOMINATIONS_BY_CURRENCY[selectedCurr] || DENOMINATIONS_BY_CURRENCY.INR;
    setDraft((prev) => ({
      ...prev,
      [selectedCurr]: {
        notes: [...def.notes],
        coins: [...def.coins]
      }
    }));
    setErrorMsg('');
  };

  const handleSave = async () => {
    if (submitting) return;
    if (active.notes.length === 0 && active.coins.length === 0) {
      setErrorMsg('Keep at least one denomination.');
      return;
    }
    setSubmitting(true);
    try {
      const ok = await onSave(draft);
      if (ok) onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const noteSet = new Set(active.notes.map(Number));
  const coinSet = new Set(active.coins.map(Number));
  const removedInUse = [...inUseKeys].filter((k) => {
    const { denom, isCoin } = parseDenomKey(k);
    if (isCoin) return !coinSet.has(denom);
    return !noteSet.has(denom) && !coinSet.has(denom);
  });

  const renderChipSection = (label, kind, list) => (
    <div className="space-y-2">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</p>
      {list.length === 0 ? (
        <p className="text-xs text-muted italic">None configured</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {list.map((val) => (
            <span
              key={`${kind}-${val}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-canvas border border-hairline text-xs font-mono font-semibold text-ink"
            >
              {kind === 'coins' && noteSet.has(Number(val)) && (
                <Coins className="w-3 h-3 text-amber-600 shrink-0" title="Coin" />
              )}
              {formatDenomLabel(val, selectedCurr)}
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleRemove(kind, val)}
                aria-label={`Remove ${formatDenomLabel(val, selectedCurr)}`}
                className="text-muted hover:text-negative disabled:opacity-40"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );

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
              <h3 className="text-base font-bold text-ink leading-tight">Cash Denominations</h3>
              <p className="text-[11px] text-muted truncate">Customize notes & coins per currency</p>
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

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto overflow-x-hidden">
          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-1 p-1 bg-canvas rounded-lg border border-hairline">
              {Object.keys(CURRENCY_SYMBOLS).map((cur) => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => { setSelectedCurr(cur); setErrorMsg(''); }}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition ${
                    selectedCurr === cur ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
                  }`}
                >
                  {CURRENCY_SYMBOLS[cur]} {cur}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={handleReset}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-muted hover:text-ink shrink-0"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          </div>

          {renderChipSection('Notes', 'notes', active.notes)}
          {renderChipSection('Coins', 'coins', active.coins)}

          <form onSubmit={handleAdd} className="pt-3 border-t border-hairline space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Add Denomination</p>
            <div className="flex items-center gap-2">
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={newVal}
                disabled={submitting}
                onChange={(e) => setNewVal(e.target.value)}
                placeholder="e.g. 2000 or 10"
                className="flex-1 min-w-0 px-3 py-2 text-xs font-mono bg-canvas border border-hairline rounded-lg focus:outline-none focus:border-ink"
              />
              <select
                value={newKind}
                disabled={submitting}
                onChange={(e) => setNewKind(e.target.value)}
                className="px-2.5 py-2 text-xs font-medium bg-surface border border-hairline rounded-lg"
              >
                <option value="notes">Note</option>
                <option value="coins">Coin</option>
              </select>
              <button
                type="submit"
                disabled={submitting || !newVal}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg bg-ink text-white hover:bg-neutral-800 disabled:opacity-40 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
            {errorMsg && <p className="text-[11px] text-negative font-medium">{errorMsg}</p>}
          </form>

          {removedInUse.length > 0 && selectedCurr === currency && (
            <div className="flex items-start gap-1.5 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                {removedInUse.map((k) => formatDenomLabel(k, selectedCurr)).join(', ')} still has saved counts in a wallet. It will remain visible in Cash Breakdown until its count reaches 0.
              </span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-muted hover:text-ink rounded-lg disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleSave}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-ink hover:bg-neutral-800 rounded-lg disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{submitting ? 'Saving...' : 'Save Denominations'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
