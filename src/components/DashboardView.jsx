import React, { useState, useEffect, Suspense, lazy } from 'react';
import {
  ArrowDownLeft, ArrowUpRight, ArrowLeftRight, Zap, Loader2, CalendarClock, Plus, CornerDownLeft
} from 'lucide-react';
const DashboardCharts = lazy(() => import('./DashboardCharts'));
import { formatMoney, formatDisplayDate, formatTime12h, getWeekdayName, parseQuickEntry } from '../lib/formatters';

export default function DashboardView({
  currency,
  privacyLevel,
  accounts,
  tasks,
  accountStatsMap,
  periodTxs,
  metrics,
  showAllTime,
  quickTemplates,
  recurringBills,
  onQuickSaveTx,
  onLogRecurringBill,
  onOpenNewAccount,
  onOpenTransfer,
  onViewAllTransactions,
  onGoToBudgets
}) {
  const [quickInput, setQuickInput] = useState('');
  const [quickSaving, setQuickSaving] = useState(false);
  const [loggingTemplateId, setLoggingTemplateId] = useState(null);
  const [loggingBillId, setLoggingBillId] = useState(null);
  const [chartsReady, setChartsReady] = useState(false);

  useEffect(() => {
    const id = typeof requestAnimationFrame !== 'undefined'
      ? requestAnimationFrame(() => setChartsReady(true))
      : setTimeout(() => setChartsReady(true), 0);
    return () => {
      if (typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(id);
      else clearTimeout(id);
    };
  }, []);

  const hideBalances = privacyLevel === 'balances' || privacyLevel === 'all';
  const hideAll = privacyLevel === 'all';

  const recentTxs = [...periodTxs]
    .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))
    .slice(0, 6);

  const now = new Date();
  const curMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const dueBills = recurringBills.filter((b) => b.lastLoggedMonth !== curMonthKey);

  const handleQuickSubmit = async (e) => {
    e.preventDefault();
    if (quickSaving || !accounts.length) return;
    const parsed = parseQuickEntry(quickInput, accounts, tasks);
    if (!parsed) return;
    setQuickSaving(true);
    try {
      const ok = await onQuickSaveTx('add', parsed);
      if (ok) setQuickInput('');
    } finally {
      setQuickSaving(false);
    }
  };

  const handleRunTemplate = async (tpl) => {
    if (loggingTemplateId) return;
    setLoggingTemplateId(tpl.id);
    const d = new Date();
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    try {
      await onQuickSaveTx('add', {
        type: tpl.type || 'expense',
        amount: tpl.amount,
        accountId: tpl.accountId || accounts[0]?.id || '',
        taskId: tpl.taskId || tasks[0]?.id || '',
        date,
        time,
        note: tpl.name
      });
    } finally {
      setLoggingTemplateId(null);
    }
  };

  const handleRunBill = async (bill) => {
    if (loggingBillId) return;
    setLoggingBillId(bill.id);
    try {
      await onLogRecurringBill(bill);
    } finally {
      setLoggingBillId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sleek Command-Bar Quick Log + Presets */}
      <div className="space-y-2.5">
        <form onSubmit={handleQuickSubmit} className="relative">
          <Zap className="w-4 h-4 text-muted absolute left-3.5 top-3" />
          <input
            type="text"
            disabled={quickSaving || accounts.length === 0}
            value={quickInput}
            onChange={(e) => setQuickInput(e.target.value)}
            placeholder='Quick log: "450 groceries upi" or "+50000 salary"'
            className="w-full pl-10 pr-24 py-2.5 text-sm bg-surface border border-hairline rounded-xl shadow-xs focus:outline-none focus:border-ink disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={quickSaving || !quickInput.trim() || accounts.length === 0}
            className="absolute right-1.5 top-1.5 bottom-1.5 inline-flex items-center gap-1 px-3 rounded-lg bg-ink hover:bg-neutral-800 text-white text-xs font-semibold transition disabled:opacity-40"
          >
            {quickSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CornerDownLeft className="w-3.5 h-3.5" />}
            <span>{quickSaving ? 'Saving' : 'Log'}</span>
          </button>
        </form>

        {quickTemplates.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            <span className="text-[11px] font-semibold text-muted uppercase tracking-wider shrink-0">Presets</span>
            {quickTemplates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                disabled={Boolean(loggingTemplateId)}
                onClick={() => handleRunTemplate(tpl)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface hover:bg-hairline/40 border border-hairline text-xs font-medium text-ink shrink-0 transition disabled:opacity-50"
              >
                {loggingTemplateId === tpl.id
                  ? <Loader2 className="w-3 h-3 animate-spin" />
                  : <Plus className="w-3 h-3 text-muted" />}
                <span>{tpl.name}</span>
                <span className="font-mono text-[11px] text-muted">{formatMoney(tpl.amount, currency, hideAll)}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Asymmetric Hierarchy: Dark Hero Balance Card + Compact In/Out Pair + Pace Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Hero Balance Card */}
        <div
          className="lg:col-span-5 rounded-2xl p-5 text-white relative overflow-hidden flex flex-col justify-between"
          style={{ background: 'radial-gradient(120% 120% at 100% 0%, #262624 0%, #111110 65%)' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              Total Net Balance
            </span>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white/10 text-neutral-200">
              {accounts.length} account{accounts.length === 1 ? '' : 's'}
            </span>
          </div>
          <div className="my-3">
            <p className="font-mono text-3xl sm:text-4xl font-bold tracking-tight tabular-nums">
              {formatMoney(metrics.totalBalance, currency, hideBalances)}
            </p>
          </div>
          <div className="flex items-center justify-between text-xs text-neutral-300 pt-3 border-t border-white/10">
            <span>Net Flow: <strong className="font-mono text-white">{metrics.netFlow >= 0 ? '+' : ''}{formatMoney(metrics.netFlow, currency, hideAll)}</strong></span>
            <span>{metrics.periodIn > 0 ? `${metrics.savingsRate}% saved` : 'No income yet'}</span>
          </div>
        </div>

        {/* Right Side: Compact 2-Column In/Out + Safe-to-Spend Strip */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 flex-1">
            <div className="bg-surface rounded-xl p-4 border border-hairline flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  {showAllTime ? 'Money In' : 'In'}
                </span>
                <ArrowDownLeft className="w-4 h-4 text-positive" />
              </div>
              <p className="font-mono text-xl sm:text-2xl font-bold text-positive mt-2 tabular-nums truncate">
                {formatMoney(metrics.periodIn, currency, hideAll)}
              </p>
              <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                <span className="text-[11px] text-muted">{metrics.inCount} deposits</span>
                {metrics.inMomPct !== null && (
                  <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                    metrics.inMomPct >= 0 ? 'bg-emerald-50 text-positive' : 'bg-red-50 text-negative'
                  }`}>
                    {metrics.inMomPct >= 0 ? `+${metrics.inMomPct}%` : `${metrics.inMomPct}%`}
                  </span>
                )}
              </div>
            </div>

            <div className="bg-surface rounded-xl p-4 border border-hairline flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  {showAllTime ? 'Money Out' : 'Spent'}
                </span>
                <ArrowUpRight className="w-4 h-4 text-negative" />
              </div>
              <p className="font-mono text-xl sm:text-2xl font-bold text-negative mt-2 tabular-nums truncate">
                {formatMoney(metrics.periodOut, currency, hideAll)}
              </p>
              <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                <span className="text-[11px] text-muted">{formatMoney(metrics.avgDaily, currency, hideAll)}/d</span>
                {metrics.outMomPct !== null && (
                  <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                    metrics.outMomPct <= 0 ? 'bg-emerald-50 text-positive' : 'bg-red-50 text-negative'
                  }`}>
                    {metrics.outMomPct >= 0 ? `+${metrics.outMomPct}%` : `${metrics.outMomPct}%`}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Safe-to-Spend Strip */}
          <div className="bg-surface rounded-xl px-4 py-3 border border-hairline flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted block">
                {metrics.totalBudget > 0 ? 'Safe to Spend Daily' : 'Top Spend Category'}
              </span>
              {metrics.totalBudget > 0 ? (
                <p className="text-xs text-muted mt-0.5 truncate">
                  {formatMoney(metrics.remainingBudget, currency, hideAll)} left across {metrics.remainingDaysInMonth}d
                </p>
              ) : (
                <p className="text-xs text-muted mt-0.5 truncate">
                  {metrics.sortedTasks[0] ? metrics.sortedTasks[0].name : 'Set monthly task budgets for daily pace'}
                </p>
              )}
            </div>
            <div className="text-right shrink-0">
              {metrics.totalBudget > 0 ? (
                <span className={`font-mono text-lg font-bold tabular-nums ${metrics.safeToSpendPerDay >= 0 ? 'text-ink' : 'text-negative'}`}>
                  {formatMoney(metrics.safeToSpendPerDay, currency, hideAll)}/d
                </span>
              ) : (
                <button type="button" onClick={onGoToBudgets} className="text-xs font-semibold text-ink hover:underline">
                  Set Budgets →
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Upcoming Recurring Bills Banner */}
      {dueBills.length > 0 && (
        <div className="bg-surface rounded-xl p-4 border border-hairline">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-ink" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-ink">
                Due This Month ({dueBills.length})
              </h2>
            </div>
            <button type="button" onClick={onGoToBudgets} className="text-xs font-semibold text-muted hover:text-ink">
              Manage Bills →
            </button>
          </div>
          <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar">
            {dueBills.map((bill) => (
              <div key={bill.id} className="flex items-center gap-3 px-3 py-2 rounded-lg bg-canvas border border-hairline shrink-0">
                <div>
                  <p className="text-xs font-semibold text-ink">{bill.name}</p>
                  <p className="text-[11px] text-muted font-mono">
                    {formatMoney(bill.amount, currency, hideAll)} · Due Day {bill.dueDay}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={Boolean(loggingBillId)}
                  onClick={() => handleRunBill(bill)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-ink text-white text-[11px] font-semibold hover:bg-neutral-800 disabled:opacity-50"
                >
                  {loggingBillId === bill.id && <Loader2 className="w-3 h-3 animate-spin" />}
                  <span>Log</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Accounts Strip (Horizontal swipe on mobile, grid on desktop) */}
      <div className="bg-surface rounded-xl p-4 sm:p-5 border border-hairline">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-ink">Accounts</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={accounts.length < 2}
              onClick={onOpenTransfer}
              className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-ink px-2.5 py-1.5 rounded-lg border border-hairline transition disabled:opacity-40"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" /> Transfer
            </button>
            <button
              type="button"
              onClick={onOpenNewAccount}
              className="text-xs font-semibold text-ink bg-canvas hover:bg-hairline/60 px-2.5 py-1.5 rounded-lg border border-hairline transition"
            >
              + Account
            </button>
          </div>
        </div>
        <div className="flex md:grid md:grid-cols-4 gap-3 overflow-x-auto no-scrollbar pb-1 md:pb-0">
          {accounts.map((a) => {
            const st = accountStatsMap[a.id] || { balance: 0 };
            return (
              <div key={a.id} className="min-w-[165px] md:min-w-0 p-3.5 rounded-xl border border-hairline bg-canvas/60 shrink-0">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-muted truncate">{a.type}</span>
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: a.color }} />
                </div>
                <p className="text-sm font-semibold text-ink mt-1 truncate">{a.name}</p>
                <p className={`font-mono text-base sm:text-lg font-bold mt-1 tabular-nums ${st.balance < 0 ? 'text-negative' : 'text-ink'}`}>
                  {formatMoney(st.balance, currency, hideBalances)}
                </p>
              </div>
            );
          })}
          {accounts.length === 0 && (
            <p className="text-xs text-muted col-span-full py-2">No accounts yet. Add one to get started.</p>
          )}
        </div>
      </div>

      {/* Analytics Row (Lazy-loaded in background after numbers paint) */}
      {chartsReady ? (
        <Suspense
          fallback={
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 bg-surface rounded-xl p-5 border border-hairline h-72 animate-pulse" />
              <div className="lg:col-span-7 bg-surface rounded-xl p-5 border border-hairline h-72 animate-pulse" />
            </div>
          }
        >
          <DashboardCharts
            currency={currency}
            hideAll={hideAll}
            hideBalances={hideBalances}
            metrics={metrics}
            txCount={periodTxs.length}
          />
        </Suspense>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 bg-surface rounded-xl p-5 border border-hairline h-72 animate-pulse" />
          <div className="lg:col-span-7 bg-surface rounded-xl p-5 border border-hairline h-72 animate-pulse" />
        </div>
      )}

      {/* Recent Entries: Mobile Native List + Desktop Table */}
      <div className="bg-surface rounded-xl border border-hairline overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-hairline flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-ink">Recent Entries</h2>
            <p className="text-xs text-muted hidden sm:block">Latest activity with day, date, time, task & account</p>
          </div>
          <button type="button" onClick={onViewAllTransactions} className="text-xs font-semibold text-ink hover:underline">
            View All →
          </button>
        </div>

        {/* Mobile List View */}
        <div className="md:hidden divide-y divide-hairline">
          {recentTxs.map((tx) => {
            const task = tasks.find((t) => t.id === tx.taskId);
            const acct = accounts.find((a) => a.id === tx.accountId);
            const toAcct = accounts.find((a) => a.id === tx.toAccountId);
            return (
              <div key={tx.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: tx.type === 'transfer' ? '#111110' : (task?.color || '#6B6B66') }}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-ink truncate">
                      {tx.note || (tx.type === 'transfer' ? 'Account Transfer' : (task?.name || 'Other'))}
                    </p>
                    <p className="text-[11px] text-muted truncate">
                      {tx.type === 'transfer' ? `${acct?.name || '?'} → ${toAcct?.name || '?'}` : `${task?.name || 'Other'} · ${acct?.name || 'Unknown'}`}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className={`font-mono text-xs font-bold tabular-nums ${
                    tx.type === 'income' ? 'text-positive' : tx.type === 'expense' ? 'text-negative' : 'text-ink'
                  }`}>
                    {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}{formatMoney(tx.amount, currency, hideAll)}
                  </p>
                  <p className="text-[10px] text-muted">{getWeekdayName(tx.date, true)}, {formatDisplayDate(tx.date).slice(0, 6)}</p>
                </div>
              </div>
            );
          })}
          {recentTxs.length === 0 && (
            <p className="py-8 text-center text-xs text-muted">No transactions for this period.</p>
          )}
        </div>

        {/* Desktop Table View */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-canvas text-[11px] font-semibold uppercase tracking-wider text-muted border-b border-hairline">
                <th className="py-3 px-4">Day, Date & Time</th>
                <th className="py-3 px-4">Task</th>
                <th className="py-3 px-4">Note</th>
                <th className="py-3 px-4">Account</th>
                <th className="py-3 px-4 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline text-sm">
              {recentTxs.map((tx) => {
                const task = tasks.find((t) => t.id === tx.taskId);
                const acct = accounts.find((a) => a.id === tx.accountId);
                const toAcct = accounts.find((a) => a.id === tx.toAccountId);
                return (
                  <tr key={tx.id} className="hover:bg-canvas/60">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="text-xs font-semibold text-ink">
                        {getWeekdayName(tx.date, true)}, {formatDisplayDate(tx.date)}
                      </div>
                      <div className="text-[11px] text-muted">{formatTime12h(tx.time)}</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs font-medium text-ink">
                      {tx.type === 'transfer' ? 'Account Transfer' : (task?.name || 'Other')}
                    </td>
                    <td className="py-3 px-4 text-xs text-muted max-w-xs truncate">{tx.note || '—'}</td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs text-ink">
                      {tx.type === 'transfer' ? `${acct?.name || '?'} → ${toAcct?.name || '?'}` : (acct?.name || 'Unknown')}
                    </td>
                    <td className={`py-3 px-4 text-right whitespace-nowrap font-mono font-semibold tabular-nums ${
                      tx.type === 'income' ? 'text-positive' : tx.type === 'expense' ? 'text-negative' : 'text-ink'
                    }`}>
                      {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}{formatMoney(tx.amount, currency, hideAll)}
                    </td>
                  </tr>
                );
              })}
              {recentTxs.length === 0 && (
                <tr>
                  <td colSpan="5" className="py-8 text-center text-xs text-muted">
                    No transactions for this period. Use Quick Log above or click "Add Entry".
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
