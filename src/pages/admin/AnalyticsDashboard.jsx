import React, { useContext, useMemo, useState } from 'react';
import { 
  Activity, 
  ArrowDownToLine, 
  ArrowUpRight, 
  BriefcaseBusiness, 
  CheckCircle2, 
  Clock3, 
  RefreshCw, 
  Target, 
  TrendingUp, 
  Users 
} from 'lucide-react';
import './AnalyticsDashboard.css';

// Context imports
import { AppContext } from '../../context/AppContext';
import { usePortalMockState } from '../../context/PortalMockStateContext';

const INDUSTRIES = [
  'Mining & Critical Minerals',
  'Defense / Military / Government',
  'Environmental & Industrial / Infrastructure',
  'Special Collaboration Cases',
];

const STATUSES = ['New', 'In Review', 'Quoted', 'Won', 'Lost'];

const shortIndustry = (value = '') => ({
  'Mining & Critical Minerals': 'Mining',
  'Defense / Military / Government': 'Defense',
  'Defense & Government': 'Defense',
  'Environmental & Industrial / Infrastructure': 'Environment',
  'Environmental & Forestry': 'Environment',
  'Special Collaboration Cases': 'Collaboration',
  'Academic & Collaboration': 'Collaboration',
}[value] || value || 'Uncategorized');

const dateOf = (item) => new Date(item.submissionDate || item.submission_date || item.created_at || item.createdAt || 0);

const formatDate = (date) => 
  Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

function Metric({ label, value, detail, icon: Icon, accent = 'blue' }) {
  return (
    <article className="analytics-metric">
      <div className="analytics-metric-top">
        <span>{label}</span>
        <span className="analytics-metric-icon"><Icon size={16} /></span>
      </div>
      <strong>{value}</strong>
      <p>{detail}</p>
    </article>
  );
}

export default function AnalyticsDashboard() {
  // Pull inquiries from context with graceful multi-context support
  const appContext = useContext(AppContext) || {};
  let portalContext = {};
  try {
    portalContext = usePortalMockState() || {};
  } catch (e) {
    // PortalMockStateContext may not be wrapped on standalone routes
  }

  const inquiries = (portalContext.inquiries && portalContext.inquiries.length > 0)
    ? portalContext.inquiries
    : (appContext.inquiries || []);
  const inquiriesLoading = appContext.inquiriesLoading || false;
  const loadInquiries = appContext.loadInquiries || (() => {});
  const isSupabaseConfigured = Boolean(appContext.isSupabaseConfigured);

  const [range, setRange] = useState('30');
  const [industry, setIndustry] = useState('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const now = new Date();
    const cutoff = range === 'all' ? null : new Date(now.getTime() - Number(range) * 86400000);
    const term = search.trim().toLowerCase();
    
    return inquiries.filter((item) => {
      const date = dateOf(item);
      const matchesDate = !cutoff || (date >= cutoff && date <= now);
      const itemIndustry = item.sector || item.industry || '';
      const matchesIndustry = industry === 'all' || itemIndustry === industry || shortIndustry(itemIndustry) === shortIndustry(industry);
      
      const searchable = [
        item.full_name,
        item.name,
        item.organization,
        item.company,
        item.email,
        item.id,
        item.location,
        item.project_location
      ];
      
      const matchesSearch = !term || searchable.some((val) => String(val || '').toLowerCase().includes(term));
      return matchesDate && matchesIndustry && matchesSearch;
    });
  }, [inquiries, range, industry, search]);

  const stats = useMemo(() => {
    const total = filtered.length;
    const statusCount = Object.fromEntries(
      STATUSES.map((status) => [
        status, 
        filtered.filter((item) => String(item.status || '').toLowerCase() === status.toLowerCase()).length
      ])
    );
    
    const active = (statusCount.New || 0) + (statusCount['In Review'] || 0) + (statusCount.Quoted || 0);
    const closed = (statusCount.Won || 0) + (statusCount.Lost || 0);
    const conversion = total ? Math.round(((statusCount.Won || 0) / total) * 100) : 0;
    
    const monthly = Array.from({ length: 6 }, (_, i) => {
      const date = new Date();
      date.setDate(1);
      date.setMonth(date.getMonth() - (5 - i));
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      return {
        key,
        label: date.toLocaleDateString(undefined, { month: 'short' }),
        count: filtered.filter((item) => {
          const d = dateOf(item);
          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` === key;
        }).length
      };
    });
    
    const maxMonthly = Math.max(1, ...monthly.map((item) => item.count));
    const byIndustry = INDUSTRIES.map((name) => ({
      name,
      label: shortIndustry(name),
      count: filtered.filter((item) => {
        const itemSec = item.sector || item.industry || '';
        return itemSec === name || shortIndustry(itemSec) === shortIndustry(name);
      }).length
    })).sort((a, b) => b.count - a.count);

    const averageAge = total 
      ? Math.round(filtered.reduce((sum, item) => sum + Math.max(0, (Date.now() - dateOf(item).getTime()) / 86400000), 0) / total) 
      : 0;

    return { total, active, closed, conversion, statusCount, monthly, maxMonthly, byIndustry, averageAge };
  }, [filtered]);

  const exportCsv = () => {
    const columns = ['id', 'submissionDate', 'name', 'organization', 'email', 'sector', 'location', 'status'];
    const csvCell = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
    const lines = [
      columns.join(','),
      ...filtered.map((item) => [
        csvCell(item.id),
        csvCell(dateOf(item).toISOString()),
        csvCell(item.full_name || item.name),
        csvCell(item.organization || item.company),
        csvCell(item.email),
        csvCell(item.sector || item.industry),
        csvCell(item.location || item.project_location),
        csvCell(item.status)
      ].join(','))
    ];
    const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `3xmag-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="analytics-page">
      <section className="analytics-header">
        <div className="analytics-header-inner">
          <div>
            <div className="analytics-eyebrow">
              <Activity size={14} /> OPERATIONS INTELLIGENCE
              <span className={`analytics-connection ${isSupabaseConfigured ? 'connected' : ''}`}>
                <i />
                {isSupabaseConfigured ? 'SUPABASE CONNECTED' : 'LOCAL MODE'}
              </span>
            </div>
            <h1>Analytics Overview</h1>
            <p>Understand inquiry volume, pipeline health, and sector opportunities.</p>
          </div>
          <div className="analytics-header-actions">
            <button className="analytics-button secondary" onClick={loadInquiries} disabled={inquiriesLoading}>
              <RefreshCw size={14} className={inquiriesLoading ? 'animate-spin' : ''} /> Refresh
            </button>
            <button className="analytics-button primary" onClick={exportCsv}>
              <ArrowDownToLine size={14} /> Export CSV
            </button>
          </div>
        </div>
      </section>

      <div className="analytics-content">
        <div className="analytics-toolbar">
          <div>
            <span className="analytics-control-label">DATE RANGE</span>
            <div className="analytics-range-tabs">
              {[
                { label: '7 days', value: '7' },
                { label: '30 days', value: '30' },
                { label: '90 days', value: '90' },
                { label: 'All time', value: 'all' },
              ].map((item) => (
                <button
                  key={item.value}
                  onClick={() => setRange(item.value)}
                  className={range === item.value ? 'selected' : ''}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <label className="analytics-filter">
            <span className="analytics-control-label">INDUSTRY / SECTOR</span>
            <select value={industry} onChange={(e) => setIndustry(e.target.value)}>
              <option value="all">All industries</option>
              {INDUSTRIES.map((item) => (
                <option key={item} value={item}>{shortIndustry(item)}</option>
              ))}
            </select>
          </label>
        </div>

        {inquiriesLoading ? (
          <div className="flex items-center justify-center p-12 text-zinc-400 gap-2">
            <RefreshCw className="animate-spin" size={18} /> Loading analytics data…
          </div>
        ) : (
          <>
            <div className="analytics-metrics-grid">
              <Metric label="Total Inquiries" value={stats.total.toLocaleString()} detail={`In selected ${range === 'all' ? 'period' : range + '-day period'}`} icon={Users} />
              <Metric label="Active Pipeline" value={stats.active.toLocaleString()} detail="New, In Review, or Quoted" icon={TrendingUp} />
              <Metric label="Closed Deals" value={stats.closed.toLocaleString()} detail={`${stats.conversion}% won conversion`} icon={CheckCircle2} />
              <Metric label="Avg. Inquiry Age" value={`${stats.averageAge}d`} detail="Average days since intake" icon={Clock3} />
            </div>

            <div className="analytics-main-grid">
              <section className="analytics-panel">
                <div className="analytics-panel-heading">
                  <div>
                    <h2>Inquiry Activity</h2>
                    <p>Monthly submissions &bull; last 6 months</p>
                  </div>
                  <TrendingUp size={16} className="text-zinc-400" />
                </div>
                <div className="analytics-chart">
                  {stats.monthly.map((month) => (
                    <div className="analytics-chart-column" key={month.key}>
                      <span className="analytics-chart-value">{month.count}</span>
                      <div className="analytics-chart-track">
                        <div
                          className="analytics-chart-bar"
                          style={{ height: `${Math.max(month.count ? 8 : 2, (month.count / stats.maxMonthly) * 100)}%` }}
                        />
                      </div>
                      <span className="analytics-chart-label">{month.label}</span>
                    </div>
                  ))}
                </div>
                <div className="analytics-chart-foot">
                  <span>Submissions</span>
                  <span>{stats.monthly.reduce((sum, item) => sum + item.count, 0)} total in period</span>
                </div>
              </section>

              <section className="analytics-panel">
                <div className="analytics-panel-heading">
                  <div>
                    <h2>Pipeline Status</h2>
                    <p>Current stage distribution</p>
                  </div>
                  <Target size={16} className="text-zinc-400" />
                </div>
                <div className="analytics-status-list">
                  {STATUSES.map((status) => {
                    const count = stats.statusCount[status] || 0;
                    const percent = stats.total ? Math.round((count / stats.total) * 100) : 0;
                    return (
                      <div key={status}>
                        <div className="analytics-status-meta">
                          <span>{status}</span>
                          <strong>{count} <small>({percent}%)</small></strong>
                        </div>
                        <div className="analytics-progress">
                          <span
                            className={`progress-${status.toLowerCase().replace(/\s+/g, '-')}`}
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="analytics-status-total">
                  <span>Total inquiries</span>
                  <strong>{stats.total}</strong>
                </div>
              </section>
            </div>

            <div className="analytics-bottom-grid">
              <section className="analytics-panel">
                <div className="analytics-panel-heading">
                  <div>
                    <h2>Inquiries by Industry</h2>
                    <p>Distribution across target sectors</p>
                  </div>
                  <BriefcaseBusiness size={16} className="text-zinc-400" />
                </div>
                <div className="analytics-industry-list">
                  {stats.byIndustry.map((item, index) => (
                    <div className="analytics-industry-row" key={item.name}>
                      <span className="industry-rank">{String(index + 1).padStart(2, '0')}</span>
                      <div className="analytics-industry-info">
                        <div>
                          <strong>{item.label}</strong>
                          <span>{stats.total ? Math.round((item.count / stats.total) * 100) : 0}%</span>
                        </div>
                        <div className="analytics-progress">
                          <span style={{ width: `${stats.total ? (item.count / stats.total) * 100 : 0}%` }} />
                        </div>
                      </div>
                      <b>{item.count}</b>
                    </div>
                  ))}
                </div>
              </section>

              <section className="analytics-panel">
                <div className="analytics-panel-heading">
                  <div>
                    <h2>Quick Insights</h2>
                    <p>Highlights from current filter</p>
                  </div>
                  <ArrowUpRight size={16} className="text-zinc-400" />
                </div>
                <div className="analytics-insight">
                  <span className="insight-symbol blue"><Users size={16} /></span>
                  <div>
                    <strong>{stats.total ? shortIndustry(stats.byIndustry[0]?.name) : 'No data yet'}</strong>
                    <p>{stats.total ? `Top sector with ${stats.byIndustry[0]?.count} inquiry submissions.` : 'Submissions will appear here once received.'}</p>
                  </div>
                </div>
                <div className="analytics-insight">
                  <span className="insight-symbol green"><CheckCircle2 size={16} /></span>
                  <div>
                    <strong>{stats.conversion}% win rate</strong>
                    <p>{stats.statusCount.Won || 0} inquiries successfully won and converted.</p>
                  </div>
                </div>
                <div className="analytics-insight">
                  <span className="insight-symbol orange"><Clock3 size={16} /></span>
                  <div>
                    <strong>{stats.statusCount.New || 0} new awaiting review</strong>
                    <p>Recent prospect inquiries waiting for triage and quoting.</p>
                  </div>
                </div>
              </section>
            </div>

            <section className="analytics-panel analytics-recent-panel">
              <div className="analytics-panel-heading analytics-recent-heading">
                <div>
                  <h2>Filtered Records</h2>
                  <p>{filtered.length} matching inquiries</p>
                </div>
                <label className="analytics-search">
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search name, company, ID…"
                  />
                  <Activity size={14} />
                </label>
              </div>
              <div className="overflow-x-auto">
                <table className="analytics-table">
                  <thead>
                    <tr>
                      <th>INQUIRY & CONTACT</th>
                      <th>SECTOR</th>
                      <th>SUBMITTED</th>
                      <th>STATUS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...filtered]
                      .sort((a, b) => dateOf(b) - dateOf(a))
                      .slice(0, 8)
                      .map((item) => (
                        <tr key={item.id}>
                          <td>
                            <strong>{item.full_name || item.name || 'Unnamed contact'}</strong>
                            <small className="text-zinc-400">{item.organization || item.email || item.id}</small>
                          </td>
                          <td>{shortIndustry(item.sector || item.industry)}</td>
                          <td>{formatDate(dateOf(item))}</td>
                          <td>
                            <span className={`analytics-pill pill-${String(item.status || 'new').toLowerCase().replace(/\s+/g, '-')}`}>
                              {item.status || 'New'}
                            </span>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
