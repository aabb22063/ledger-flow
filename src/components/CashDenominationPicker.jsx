import React, { useState } from 'react';
import { Minus, Plus, AlertCircle } from 'lucide-react';
import { DENOMINATIONS_BY_CURRENCY } from '../lib/constants';
import { calcDenomTotal, formatDenomLabel, formatMoney } from '../lib/formatters';

export default function CashDenominationPicker({
  currency = 'INR',
  privacyLevel = 'off',
  txType = 'expense',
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

  const config = DENOMINATIONS_BY_CURRENCY[currency] || DENOMINATIONS_BY_CURRENCY.INR;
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
      if (subTab === 'paid') onChangePaid(updater);
      else onChangeReceived(updater);
    } else if (txType === 'income' || (txType === 'transfer' && isTransferIn)) {
      onChangeReceived(updater);
    } else {
      onChangePaid(updater);
    }
  };

  const paidTotal = calcDenomTotal(paidMap);
  const receivedTotal = calcDenomTotal(receivedMap);
  const netAmount = showSplitTabs
    ? Math.round((paidTotal - receivedTotal) * 100) / 100
    : (txType === 'income' || (txType === 'transfer' && isTransferIn) ? receivedTotal : paidTotal);

  const overdrawnNotes = [];
  if (isOutgoingMode || (showSplitTabs && Object.keys(paidMap).length > 0)) {
    for (const [k, v] of Object.entries(paidMap)) {
      const avail = Number(walletCounts[k]) || 0;
      if (Number(v) > avail) {
        overdrawnNotes.push(formatDenomLabel(k, currency));
      }
    }
  }

  const parsedFormAmt = parseFloat(currentAmount) || 0;
  const showUseBtn = netAmount > 0 && Math.abs(netAmount - parsedFormAmt) > 0.009;

  const renderGroup = (label, list) => (
    <div className="space-y-1.5">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">{label}</p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
        {list.map((denom) => {
          const key = String(denom);
          const count = Number(activeMap[key]) || 0;
          const avail = Number(walletCounts[key]) || 0;
          const isShort = isOutgoingMode && count > avail;

          return (
            <div
              key={key}
              className={`flex items-center justify-between rounded-lg border px-2 py-1.5 transition ${
                isShort
                  ? 'border-amber-400 bg-amber-50/70'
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
                title={`Tap to add ${formatDenomLabel(denom, currency)}`}
              >
                <span className="block text-xs font-mono font-bold text-ink leading-tight">
                  {formatDenomLabel(denom, currency)}
                </span>
                {isOutgoingMode && (
                  <span className={`block text-[10px] leading-tight mt-0.5 ${isShort ? 'text-amber-700 font-semibold' : 'text-muted'}`}>
                    {hideAll ? '••' : `${avail} left`}
                  </span>
                )}
              </button>

              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  disabled={disabled || count === 0}
                  onClick={() => setActiveCount(key, count - 1)}
                  aria-label={`Remove ${formatDenomLabel(denom, currency)}`}
                  className="w-6 h-6 rounded-md flex items-center justify-center border border-hairline bg-canvas text-ink hover:bg-hairline/40 disabled:opacity-30"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="w-6 text-center text-xs font-mono font-semibold text-ink tabular-nums">
                  {hideAll ? '•' : count}
                </span>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => setActiveCount(key, count + 1)}
                  aria-label={`Add ${formatDenomLabel(denom, currency)}`}
                  className="w-6 h-6 rounded-md flex items-center justify-center border border-hairline bg-canvas text-ink hover:bg-hairline/40 disabled:opacity-30"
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

  return (
    <div className="rounded-xl bg-canvas border border-hairline p-3 space-y-3">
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

      {renderGroup('Notes', config.notes)}
      {renderGroup('Coins', config.coins)}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-hairline text-xs">
        <div className="font-mono text-ink">
          {showSplitTabs ? (
            <span>
              Paid <strong>{formatMoney(paidTotal, currency, hideAll)}</strong>
              {receivedTotal > 0 && (
                <> − Change <strong>{formatMoney(receivedTotal, currency, hideAll)}</strong></>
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
            Higher than recorded count for {overdrawnNotes.join(', ')}. Entry will still save and clamp that count to 0.
          </span>
        </div>
      )}
    </div>
  );
}
