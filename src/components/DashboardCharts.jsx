import React from 'react';
import {
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip as RechartsTooltip,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, AreaChart, Area
} from 'recharts';
import { formatMoney } from '../lib/formatters';

export default function DashboardCharts({
  currency,
  hideAll,
  hideBalances,
  metrics,
  txCount
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-5 bg-surface rounded-xl p-5 border border-hairline flex flex-col">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-bold text-ink">Spending by Task</h2>
            <p className="text-xs text-muted">Where your money went</p>
          </div>
        </div>
        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={metrics.sortedTasks.length ? metrics.sortedTasks : [{ name: 'No Data', amount: 1, color: '#E5E5E0' }]}
                dataKey="amount"
                nameKey="name"
                innerRadius="58%"
                outerRadius="84%"
                paddingAngle={2}
              >
                {(metrics.sortedTasks.length ? metrics.sortedTasks : [{ color: '#E5E5E0' }]).map((entry, idx) => (
                  <Cell key={idx} fill={entry.color} />
                ))}
              </Pie>
              {metrics.sortedTasks.length > 0 && (
                <RechartsTooltip formatter={(v) => formatMoney(v, currency, hideAll)} />
              )}
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-3 space-y-2.5 max-h-52 overflow-y-auto pr-1">
          {metrics.sortedTasks.map((t) => (
            <div key={t.id} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: t.color }} />
                  <span className="font-medium text-ink truncate">{t.name}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0 font-mono tabular-nums">
                  <span className="font-semibold text-ink">{formatMoney(t.amount, currency, hideAll)}</span>
                  <span className="text-muted w-8 text-right">{t.pct}%</span>
                </div>
              </div>
              <div className="w-full h-1.5 bg-canvas rounded-full overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${t.pct}%`, backgroundColor: t.color }} />
              </div>
            </div>
          ))}
          {metrics.sortedTasks.length === 0 && (
            <p className="text-xs text-muted text-center py-4">No expenses for this period.</p>
          )}
        </div>
      </div>

      <div className="lg:col-span-7 flex flex-col gap-5">
        <div className="bg-surface rounded-xl p-5 border border-hairline">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold text-ink">Daily Money In vs Out</h2>
              <p className="text-xs text-muted">{txCount} transactions in period</p>
            </div>
          </div>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.dailySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#6B6B66' }} />
                <YAxis tick={{ fontSize: 10, fill: '#6B6B66' }} />
                <RechartsTooltip formatter={(v) => formatMoney(v, currency, hideAll)} />
                <Bar dataKey="in" name="Money In" fill="#0D6E4E" radius={[3, 3, 0, 0]} />
                <Bar dataKey="out" name="Money Out" fill="#C23B2B" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-surface rounded-xl p-5 border border-hairline">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-ink">Day of Week</h2>
              <span className="text-[11px] font-medium text-ink bg-canvas border border-hairline px-2 py-0.5 rounded">
                Peak: {metrics.peakDay}
              </span>
            </div>
            <div className="h-36 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.weekdaySeries}>
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#6B6B66' }} />
                  <RechartsTooltip formatter={(v) => formatMoney(v, currency, hideAll)} />
                  <Bar dataKey="amount" name="Spent" fill="#111110" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-surface rounded-xl p-5 border border-hairline">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-ink">6-Month Net Worth</h2>
              <span className="text-[11px] text-muted">Cumulative</span>
            </div>
            <div className="h-36 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={metrics.netWorthSeries}>
                  <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#6B6B66' }} />
                  <RechartsTooltip formatter={(v) => formatMoney(v, currency, hideBalances)} />
                  <Area type="monotone" dataKey="netWorth" name="Net Worth" stroke="#0D6E4E" fill="#0D6E4E" fillOpacity={0.12} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
