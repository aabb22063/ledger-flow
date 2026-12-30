import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Minus, Plus, AlertCircle, Coins } from 'lucide-react';
import { DENOMINATIONS_BY_CURRENCY } from '../lib/constants';
import {
  calcDenomTotal,
  formatDenomLabel,
  formatMoney,
  suggestChangeBreakdown,
  getDenomKey
} from '../lib/formatters';

export default function CashDenominationPicker({
  currency = 'INR',
  denomConfig = DENOMINATIONS_BY_CURRENCY,
  privacyLevel = 'off',
  txType = 'expense',
  isEditing = false,
  walletCounts = {},
  isTransferOut = false,
  isTransferIn = false,
  paidMap = {},
  receivedMap = {},
  onChangePaid,
  onChangeReceived,
  currentAmount = '',
  onUseAmount,
  disabled = false
}) {
  const hideAll = privacyLevel === 'all';
  const showSplitTabs = txType === 'expense';
  const [subTab, setSubTab] = useState('paid');

  // Track whether the user has manually edited Change back counts,
  // and which keys are currently showing auto-suggested values.
  const [userEditedChange, setUserEditedChange] = useState(
    isEditing && Object.keys(receivedMap || {}).length > 0
  );
  const [autoSuggestedKeys, setAutoSuggestedKeys] = useState({});
  const lastAutoSigRef = useRef('');

  const config = denomConfig?.[currency] || DENOMINATIONS_BY_CURRENCY[currency] || DENOMINATIONS_BY_CURRENCY.INR;
  const allDenoms = useMemo(() => {
    const merged = [...(config.notes || []), ...(config.coins || [])];
    return [...new Set(merged.map(Number).filter((n) => Number.isFinite(n) && n > 0))].sort((a, b) => b - a);
  }, [config]);

  const paidTotal = calcDenomTotal(paidMap);
  const receivedTotal = calcDenomTotal(receivedMap);
  const parsedFormAmt = parseFloat(currentAmount) || 0;

  const expectedChange = showSplitTabs && parsedFormAmt > 0 && paidTotal > parsedFormAmt
    ? Math.round((paidTotal - parsedFormAmt) * 100) / 100
    : 0;

  // Real-time auto-apply of suggested change breakdown (only when user hasn't manually overridden Change back)
  useEffect(() => {
    if (!showSplitTabs || userEditedChange) return;

    if (expectedChange <= 0) {
      if (lastAutoSigRef.current !== '') {
        lastAutoSigRef.current = '';
        setAutoSuggestedKeys({});
        onChangeReceived({});
      }
      return;
    }

    const { map } = suggestChangeBreakdown(expectedChange, allDenoms);
    const sig = JSON.stringify(map);
    if (sig !== lastAutoSigRef.current) {
      lastAutoSigRef.current = sig;
      const keyFlags = {};
      for (const k of Object.keys(map)) keyFlags[k] = true;
      setAutoSuggestedKeys(keyFlags);
      onChangeReceived(map);
    }
  }, [showSplitTabs, userEditedChange, expectedChange, allDenoms, onChangeReceived]);

  const isOutgoingMode = showSplitTabs ? subTab === 'paid' : (txType === 'transfer' && isTransferOut && !isTransferIn);
  const activeMap = showSplitTabs
    ? (subTab === 'paid' ? paidMap : receivedMap)
    : (txType === 'income' || (txType === 'transfer' && isTransferIn) ? receivedMap : paidMap);

  const setActiveCount = (denomKey, nextVal) => {
    const safeVal = Math.max(0, Math.trunc(Number(nextVal) || 0));
    const updater = (prev) => {
      const next = { ...prev };
      if (safeVal === 0) {
        delete next[denomKey];
      } else {
        next[denomKey] = safeVal;
      }
      return next;
    };
    if (showSplitTabs) {
      if (subTab === 'paid') {
        onChangePaid(updater);
      } else {
        // User manually adjusted a Change back denomination: switch it to normal style & stop auto-overwriting
        setUserEditedChange(true);
        setAutoSuggestedKeys((prev) => {
          if (!(denomKey in prev)) return prev;
          const next = { ...prev };
          delete next[denomKey];
          return next;
        });
        onChangeReceived(updater);
      }
    } else if (txType === 'income' || (txType === 'transfer' && isTransferIn)) {
      onChangeReceived(updater);
    } else {
      onChangePaid(updater);
    }
  };

  const netAmount = showSplitTabs
    ? Math.round((paidTotal - receivedTotal) * 100) / 100
    : (txType === 'income' || (txType === 'transfer' && isTransferIn) ? receivedTotal : paidTotal);

  const overdrawnNotes = [];
  if (isOutgoingMode || (showSplitTabs && Object.keys(paidMap).length > 0)) {
    for (const [k, v] of Object.entries(paidMap)) {
      const avail = Number(walletCounts[k]) || 0;
      if (Number(v) > avail) {
        overdrawnNotes.push(`${formatDenomLabel(k, currency)} (${avail} left)`);
      }
    }
  }

  const paidShortAmount = showSplitTabs && parsedFormAmt > 0 && paidTotal > 0 && paidTotal < parsedFormAmt
    ? Math.round((parsedFormAmt - paidTotal) * 100) / 100
    : 0;

  const changeDiff = showSplitTabs && expectedChange > 0 && receivedTotal > 0
    ? Math.round((receivedTotal - expectedChange) * 100) / 100
    : 0;

  const showUseBtn = netAmount > 0 && Math.abs(netAmount - parsedFormAmt) > 0.009;
  const hasAutoSuggestions = showSplitTabs && !isOutgoingMode && Object.keys(autoSuggestedKeys).length > 0;

  const noteSet = useMemo(() => new Set((config.notes || []).map(Number)), [config.notes]);

  const renderGroup = (label, kind, list) => {
    if (!list || list.length === 0) return null;
    return (
      <div className="space-y-1.5">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">{label}</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
          {list.map((denom) => {
            const key = getDenomKey(denom, kind, config.notes);
            const showCoinIcon = kind === 'coins' && noteSet.has(Number(denom));
            const count = Number(activeMap[key]) || 0;
            const avail = Number(walletCounts[key]) || 0;
            const isShort = isOutgoingMode && count > avail;
            const isAutoSuggested = showSplitTabs && !isOutgoingMode && count > 0 && Boolean(autoSuggestedKeys[key]);

            return (
              <div
                key={key}
                className={`flex items-center justify-between rounded-lg border px-2 py-1.5 transition min-w-0 ${
                  isShort
                    ? 'border-amber-400 bg-amber-50/70'
                    : isAutoSuggested
                      ? 'border-emerald-400 bg-emerald-50/70'
                      : count > 0
                        ? 'border-ink bg-surface shadow-xs'
                        : 'border-hairline bg-surface'
                }`}
              >
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => setActiveCount(key, count + 1)}
                  className="text-left min-w-0 pr-1 flex-1 disabled:opacity-50"
                  title={
                    isAutoSuggested
                      ? `Suggested ${formatDenomLabel(denom, currency)} — tap to edit`
                      : `Tap to add ${formatDenomLabel(denom, currency)}`
                  }
                >
                  <span className={`inline-flex items-center gap-1 text-xs font-mono font-bold leading-tight truncate ${
                    isAutoSuggested ? 'text-positive' : 'text-ink'
                  }`}>
                    {formatDenomLabel(denom, currency)}
                    {showCoinIcon && <Coins className="w-3 h-3 text-amber-600 shrink-0" title="Coin" />}
                  </span>
                  {isOutgoingMode && (
                    <span className={`block text-[10px] leading-tight mt-0.5 truncate ${isShort ? 'text-amber-700 font-semibold' : 'text-muted'}`}>
                      {hideAll ? '••' : `${avail} left`}
                    </span>
                  )}
                  {isAutoSuggested && (
                    <span className="block text-[9px] font-semibold uppercase tracking-wide text-positive/80 leading-tight mt-0.5">
                      auto
                    </span>
                  )}
                </button>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    disabled={disabled || count === 0}
                    onClick={() => setActiveCount(key, count - 1)}
                    aria-label={`Remove ${formatDenomLabel(denom, currency)}`}
                    className={`w-6 h-6 rounded-md flex items-center justify-center border bg-canvas hover:bg-hairline/40 disabled:opacity-30 ${
                      isAutoSuggested ? 'border-emerald-300 text-positive' : 'border-hairline text-ink'
                    }`}
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className={`w-5 text-center text-xs font-mono font-semibold tabular-nums ${
                    isAutoSuggested ? 'text-positive' : 'text-ink'
                  }`}>
                    {hideAll ? '•' : count}
                  </span>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => setActiveCount(key, count + 1)}
                    aria-label={`Add ${formatDenomLabel(denom, currency)}`}
                    className={`w-6 h-6 rounded-md flex items-center justify-center border bg-canvas hover:bg-hairline/40 disabled:opacity-30 ${
                      isAutoSuggested ? 'border-emerald-300 text-positive' : 'border-hairline text-ink'
                    }`}
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="rounded-xl bg-canvas border border-hairline p-3 space-y-3 overflow-hidden">
      {showSplitTabs && (
        <div className="grid grid-cols-2 gap-1 p-0.5 bg-surface rounded-lg border border-hairline">
          <button
            type="button"
            disabled={disabled}
            onClick={() => setSubTab('paid')}
            className={`py-1.5 text-[11px] font-semibold rounded-md transition ${
              subTab === 'paid' ? 'bg-ink text-white' : 'text-muted hover:text-ink'
            }`}
          >
            Paid out {paidTotal > 0 ? `(${hideAll ? '••' : formatMoney(paidTotal, currency)})` : ''}
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => setSubTab('received')}
            className={`py-1.5 text-[11px] font-semibold rounded-md transition ${
              subTab === 'received' ? 'bg-positive text-white' : 'text-muted hover:text-ink'
            }`}
          >
            Change back {receivedTotal > 0 ? `(${hideAll ? '••' : formatMoney(receivedTotal, currency)})` : ''}
          </button>
        </div>
      )}

      {!showSplitTabs && (
        <p className="text-[11px] font-medium text-muted">
          {txType === 'income'
            ? 'Tap notes & coins you received:'
            : isTransferIn
              ? 'Tap notes & coins added to Cash Wallet:'
              : 'Tap notes & coins taken from Cash Wallet:'}
        </p>
      )}

      {renderGroup('Notes', 'notes', config.notes)}
      {renderGroup('Coins', 'coins', config.coins)}

      {hasAutoSuggestions && (
        <p className="text-[10px] text-positive font-medium">
          Green counts are auto-suggested — tap any to adjust.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-hairline text-xs">
        <div className="font-mono text-ink">
          {showSplitTabs ? (
            <span>
              Paid <strong>{formatMoney(paidTotal, currency, hideAll)}</strong>
              {receivedTotal > 0 && (
                <> − Change <strong className={changeDiff !== 0 ? 'text-amber-700' : ''}>{formatMoney(receivedTotal, currency, hideAll)}</strong></>
              )}
              {' '}= <strong className={netAmount < 0 ? 'text-negative' : 'text-ink'}>{formatMoney(netAmount, currency, hideAll)}</strong>
            </span>
          ) : (
            <span>
              Selected: <strong>{formatMoney(netAmount, currency, hideAll)}</strong>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {(paidTotal > 0 || receivedTotal > 0) && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setUserEditedChange(false);
                setAutoSuggestedKeys({});
                lastAutoSigRef.current = '';
                onChangePaid({});
                onChangeReceived({});
              }}
              className="text-[11px] font-medium text-muted hover:text-ink"
            >
              Clear
            </button>
          )}
          {showUseBtn && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onUseAmount(netAmount)}
              className="text-[11px] font-semibold px-2 py-1 rounded-md bg-ink text-white hover:bg-neutral-800 transition"
            >
              Use as amount
            </button>
          )}
        </div>
      </div>

      {overdrawnNotes.length > 0 && (
        <div className="flex items-start gap-1.5 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            Paid count exceeds wallet balance for {overdrawnNotes.join(', ')}. Entry can still be saved (count clamps to 0).
          </span>
        </div>
      )}

      {paidShortAmount > 0 && (
        <div className="flex items-start gap-1.5 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            Paid out ({formatMoney(paidTotal, currency, hideAll)}) is {formatMoney(paidShortAmount, currency, hideAll)} less than the expense amount ({formatMoney(parsedFormAmt, currency, hideAll)}).
          </span>
        </div>
      )}

      {changeDiff > 0 && (
        <div className="flex items-start gap-1.5 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            Change entered ({formatMoney(receivedTotal, currency, hideAll)}) is {formatMoney(changeDiff, currency, hideAll)} more than expected ({formatMoney(expectedChange, currency, hideAll)}).
          </span>
        </div>
      )}

      {changeDiff < 0 && (
        <div className="flex items-start gap-1.5 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            Change entered ({formatMoney(receivedTotal, currency, hideAll)}) is {formatMoney(Math.abs(changeDiff), currency, hideAll)} short of expected ({formatMoney(expectedChange, currency, hideAll)}).
          </span>
        </div>
      )}
    </div>
  );
}
