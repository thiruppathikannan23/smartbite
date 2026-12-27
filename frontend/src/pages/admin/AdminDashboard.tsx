import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Logo } from '../../components/Logo';
import { useAuth } from '../../context/AuthContext';
import { useStream } from '../../context/StreamContext';
import { apiFetch } from '../../utils/api';
import '../staff/StaffDashboard.css';
import './AdminDashboard.css';

export const AdminDashboard: React.FC = () => {
  const { logout } = useAuth();
  const { lastOrderEvent } = useStream();

  const [tab, setTab] = useState<'overview' | 'analytics' | 'outlets' | 'ai'>('overview');
  const [stats, setStats] = useState<any | null>(null);
  const [outlets, setOutlets] = useState<any[]>([]);
  const [aiModels, setAiModels] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [simulating, setSimulating] = useState(false);
  const [retraining, setRetraining] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const loadAll = async () => {
    try {
      const [sRes, oRes, aiRes, rRes] = await Promise.all([
        apiFetch<any>('/api/admin/stats'),
        apiFetch<{ outlets: any[] }>('/api/outlets'),
        apiFetch<{ models: any[] }>('/api/ai/metrics'),
        apiFetch<{ requests: any[] }>('/api/admin/outlet-requests'),
      ]);
      setStats(sRes);
      setOutlets(oRes.outlets);
      setAiModels(aiRes.models);
      setRequests(rRes.requests);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadAll();
  }, [lastOrderEvent?.ts]);

  const decideRequest = async (request: any, decision: 'approve' | 'reject') => {
    try {
      await apiFetch(`/api/admin/outlet-requests/${request.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ decision }),
      });
      setBanner(
        decision === 'approve'
          ? `${request.name} can now sign in for ${request.outletName}.`
          : `${request.name}'s request was rejected.`
      );
    } catch (err: any) {
      setBanner(err.message);
    }
    loadAll();
  };

  const handleSimulateRush = async () => {
    setSimulating(true);
    try {
      const res = await apiFetch<{ injected: number; message: string }>('/api/admin/simulate-rush', {
        method: 'POST',
      });
      setBanner(res.message);
      await loadAll();
    } finally {
      setSimulating(false);
    }
  };

  const handleRetrain = async () => {
    setRetraining(true);
    try {
      const res = await apiFetch<{ models: any[]; engine: string }>('/api/ai/retrain', {
        method: 'POST',
      });
      if (res.models) setAiModels(res.models);
      setBanner(`Retrained wait-time & forecast models (${res.engine})`);
    } finally {
      setRetraining(false);
    }
  };

  const toggleMenuItem = async (outletId: string, dish: any) => {
    await apiFetch(`/api/outlets/${outletId}/menu/${dish.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ available: !dish.available }),
    });
    loadAll();
  };

  if (!stats) {
    return (
      <main className="sb-console-page">
        <Logo size={26} subtitle="Campus Admin" />
        <p style={{ marginTop: '20px' }}>Loading campus telemetry…</p>
      </main>
    );
  }

  return (
    <main className="sb-console-page">
      <header className="sb-console-header">
        <Logo size={26} subtitle="Campus Admin & AI Console" />

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="sb-btn sb-btn-accent"
            disabled={simulating}
            onClick={handleSimulateRush}
          >
            {simulating ? 'Injecting rush…' : 'Simulate lunch rush'}
          </button>
          <Link to="/staff" className="sb-btn sb-btn-ghost" style={{ textDecoration: 'none' }}>
            Staff board
          </Link>
          <Link to="/home" className="sb-btn sb-btn-ghost" style={{ textDecoration: 'none' }}>
            Student view
          </Link>
          <button type="button" className="sb-btn sb-btn-ghost" onClick={logout}>
            Sign out
          </button>
        </div>
      </header>

      {banner && (
        <div
          role="status"
          style={{
            marginTop: '12px',
            padding: '10px 14px',
            borderRadius: 'var(--radius)',
            background: 'rgba(224, 122, 47, 0.14)',
            fontSize: '13px',
            fontWeight: 700,
          }}
        >
          {banner}
        </div>
      )}

      {requests.length > 0 && (
        <section className="sb-card-surface sb-requests" aria-label="Outlet accounts waiting for approval">
          <h2>Outlet accounts waiting for approval</h2>
          <ul>
            {requests.map((r) => (
              <li key={r.id}>
                <div>
                  <strong>{r.name}</strong> for {r.outletName}
                  <span>{r.email}</span>
                </div>
                <button type="button" className="sb-btn sb-btn-primary" onClick={() => decideRequest(r, 'approve')}>
                  Approve
                </button>
                <button type="button" className="sb-btn sb-btn-ghost" onClick={() => decideRequest(r, 'reject')}>
                  Reject
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="sb-console-tabs">
        <button type="button" className="sb-filter-chip" data-active={tab === 'overview'} onClick={() => setTab('overview')}>
          Overview & Live Crowd
        </button>
        <button type="button" className="sb-filter-chip" data-active={tab === 'analytics'} onClick={() => setTab('analytics')}>
          Analytics & Heatmap
        </button>
        <button type="button" className="sb-filter-chip" data-active={tab === 'outlets'} onClick={() => setTab('outlets')}>
          Outlets & Menus
        </button>
        <button type="button" className="sb-filter-chip" data-active={tab === 'ai'} onClick={() => setTab('ai')}>
          AI Insights
        </button>
      </div>

      {tab === 'overview' && (
        <>
          <section className="sb-admin-kpis" aria-label="Campus KPIs">
            <div className="sb-kpi-card">
              <div className="sb-kpi-label">Orders Today</div>
              <div className="sb-kpi-value">{stats.kpis.ordersToday}</div>
            </div>
            <div className="sb-kpi-card">
              <div className="sb-kpi-label">Revenue Today</div>
              <div className="sb-kpi-value">₹{stats.kpis.revenueToday}</div>
            </div>
            <div className="sb-kpi-card">
              <div className="sb-kpi-label">Avg Wait Time</div>
              <div className="sb-kpi-value">{stats.kpis.avgWaitMin}m</div>
            </div>
            <div className="sb-kpi-card">
              <div className="sb-kpi-label">Minutes Saved (60d)</div>
              <div className="sb-kpi-value">{stats.kpis.minutesSavedTotal.toLocaleString('en-IN')}</div>
            </div>
            <div className="sb-kpi-card">
              <div className="sb-kpi-label">On-Time Pickup</div>
              <div className="sb-kpi-value">{stats.kpis.onTimePickupRate}%</div>
            </div>
          </section>

          <section className="sb-staff-panels">
            <div className="sb-card-surface">
              <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '28px', fontWeight: 400, margin: '0 0 12px' }}>
                Live Campus Crowd Map
              </h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
                {stats.liveOutlets.map((o: any) => (
                  <div
                    key={o.id}
                    style={{
                      padding: '12px',
                      borderRadius: 'var(--radius)',
                      background: 'var(--cream)',
                      border: o.crowdLevel === 'Busy' ? '1.5px solid var(--orange)' : '1px solid var(--forest-hairline)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong>{o.name}</strong>
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          color:
                            o.crowdLevel === 'Busy'
                              ? 'var(--orange)'
                              : o.crowdLevel === 'Quiet'
                              ? 'var(--status-ready)'
                              : 'var(--forest-soft)',
                        }}
                      >
                        {o.crowdLevel}
                      </span>
                    </div>
                    <div style={{ fontFamily: 'var(--font-serif)', fontSize: '30px', margin: '4px 0' }}>
                      ~{o.predictedWaitMin} min
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--forest-muted)' }}>
                      {o.queueLength} active orders · {o.activeStaff} staff {o.rushMode ? '· RUSH' : ''}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="sb-card-surface">
              <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '28px', fontWeight: 400, margin: '0 0 12px' }}>
                Congestion Alerts & Actions
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {stats.alerts.map((al: any) => (
                  <div
                    key={al.id}
                    style={{
                      padding: '12px',
                      borderRadius: 'var(--radius)',
                      background: al.severity === 'high' ? 'rgba(224, 122, 47, 0.14)' : 'var(--cream)',
                      border: '1px solid var(--forest-hairline)',
                    }}
                  >
                    <strong style={{ fontSize: '14px' }}>{al.title}</strong>
                    <div style={{ fontSize: '13px', color: 'var(--forest-soft)', marginTop: '4px' }}>
                      Recommended: {al.action}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </>
      )}

      {tab === 'analytics' && (
        <section className="sb-chart-grid">
          <div className="sb-card-surface">
            <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '24px', fontWeight: 400, margin: '0 0 10px' }}>
              Orders by Hour (Stacked by Outlet)
            </h3>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={stats.ordersByHour}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(18, 55, 42,0.1)" />
                <XAxis dataKey="hour" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="ZC" stackId="a" fill="#12372A" name="Z Cafe" />
                <Bar dataKey="CT" stackId="a" fill="#E07A2F" name="ChatSpot" />
                <Bar dataKey="CCD" stackId="a" fill="#C9A227" name="CCD" />
                <Bar dataKey="SF" stackId="a" fill="#2E8B57" name="Seyon" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="sb-card-surface">
            <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '24px', fontWeight: 400, margin: '0 0 10px' }}>
              14-Day Revenue Trend (₹)
            </h3>
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={stats.revenueTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(18, 55, 42,0.1)" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="revenue" stroke="#12372A" fill="rgba(18, 55, 42,0.18)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="sb-card-surface">
            <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '24px', fontWeight: 400, margin: '0 0 10px' }}>
              Forecast vs Seasonal Baseline (Next 3h)
            </h3>
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={stats.forecastVsActual}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(18, 55, 42,0.1)" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="forecast" stroke="#E07A2F" strokeWidth={2.5} name="Holt-Winters Forecast" />
                <Line type="monotone" dataKey="baseline" stroke="#12372A" strokeDasharray="4 4" name="Seasonal Naive" />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="sb-card-surface">
            <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '24px', fontWeight: 400, margin: '0 0 10px' }}>
              Top Campus Dishes (60-day orders)
            </h3>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={stats.topDishes.slice(0, 6)} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(18, 55, 42,0.1)" />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="orders" fill="#12372A" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="sb-card-surface" style={{ gridColumn: '1 / -1' }}>
            <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '24px', fontWeight: 400, margin: '0 0 4px' }}>
              Peak-Time Demand Heatmap (Day × Hour)
            </h3>
            <div className="sb-heatmap-grid">
              <div />
              {[8, 9, 10, 11, 12, 13, 14, 15, 16, 17].map((h) => (
                <div key={h} style={{ fontSize: '11px', fontWeight: 700, textAlign: 'center', color: 'var(--forest-muted)' }}>
                  {h}:00
                </div>
              ))}
              {stats.peakHeatmap.map((row: any) => (
                <React.Fragment key={row.day}>
                  <div style={{ fontSize: '12px', fontWeight: 700 }}>{row.day}</div>
                  {row.hours.map((cell: any) => {
                    const intensity = Math.min(1, cell.count / 55);
                    return (
                      <div
                        key={cell.hour}
                        className="sb-heatmap-cell"
                        title={`${row.day} ${cell.hour}:00 — avg ${cell.count} orders`}
                        style={{
                          background:
                            intensity > 0.65
                              ? `rgba(224, 122, 47, ${0.45 + intensity * 0.5})`
                              : `rgba(18, 55, 42, ${0.08 + intensity * 0.55})`,
                          color: intensity > 0.5 ? '#fff' : 'var(--forest)',
                        }}
                      >
                        {cell.count}
                      </div>
                    );
                  })}
                </React.Fragment>
              ))}
            </div>
          </div>
        </section>
      )}

      {tab === 'outlets' && (
        <section className="sb-staff-panels">
          {outlets.map((o) => (
            <div key={o.id} className="sb-card-surface">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '26px', fontWeight: 400, margin: 0 }}>
                  {o.name} ({o.code})
                </h3>
                <span style={{ fontSize: '12px', fontWeight: 700 }}>
                  {o.openTime}–{o.closeTime} · {o.activeStaff} staff
                </span>
              </div>
              <p style={{ fontSize: '13px', color: 'var(--forest-soft)', margin: '4px 0 12px' }}>{o.tagline}</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {o.menu.map((m: any) => (
                  <div
                    key={m.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '6px 10px',
                      background: 'var(--cream)',
                      borderRadius: '8px',
                      fontSize: '13px',
                    }}
                  >
                    <span>
                      {m.name} · ₹{m.price}
                    </span>
                    <button
                      type="button"
                      className="sb-filter-chip"
                      data-active={m.available}
                      onClick={() => toggleMenuItem(o.id, m)}
                    >
                      {m.available ? 'Active' : 'Disabled'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {tab === 'ai' && (
        <section className="sb-staff-panels">
          <div className="sb-card-surface" style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '30px', fontWeight: 400, margin: 0 }}>
                AI Model Telemetry & Viva Explainer
              </h2>
              <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--forest-soft)' }}>
                Real hold-out evaluation metrics computed over {stats.kpis.historicalOrders.toLocaleString('en-IN')} campus orders.
              </p>
            </div>
            <button type="button" className="sb-btn sb-btn-primary" disabled={retraining} onClick={handleRetrain}>
              {retraining ? 'Retraining…' : 'Retrain models now'}
            </button>
          </div>

          {aiModels.map((mod) => (
            <div key={mod.id} className="sb-card-surface">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '26px', fontWeight: 400, margin: 0 }}>
                  {mod.modelName === 'wait_time_gbr' ? 'Wait-Time Regressor (GBR)' : 'Demand Forecaster (Holt-Winters)'}
                </h3>
                <span style={{ fontSize: '11px', color: 'var(--forest-muted)' }}>
                  {mod.sampleCount.toLocaleString('en-IN')} samples
                </span>
              </div>

              <div style={{ display: 'flex', gap: '14px', margin: '12px 0', flexWrap: 'wrap' }}>
                {Object.entries(mod.metrics).map(([k, v]) => (
                  <div key={k} style={{ background: 'var(--cream)', padding: '8px 12px', borderRadius: '8px' }}>
                    <div style={{ fontSize: '11px', textTransform: 'uppercase', color: 'var(--forest-muted)' }}>{k}</div>
                    <strong style={{ fontSize: '16px' }}>{String(v)}</strong>
                  </div>
                ))}
              </div>

              <div style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', margin: '10px 0 6px' }}>
                Top Feature Importances
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {mod.featureImportances.map((fi: any) => (
                  <div key={fi.feature} style={{ display: 'grid', gridTemplateColumns: '1fr 120px 42px', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                    <span>{fi.label}</span>
                    <div style={{ height: '8px', borderRadius: '999px', background: 'var(--pack)', overflow: 'hidden' }}>
                      <div style={{ width: `${Math.round(fi.importance * 100)}%`, height: '100%', background: 'var(--orange)' }} />
                    </div>
                    <span style={{ textAlign: 'right', fontWeight: 700 }}>{Math.round(fi.importance * 100)}%</span>
                  </div>
                ))}
              </div>
            </div>
          ))}

          <div className="sb-card-surface" style={{ gridColumn: '1 / -1' }}>
            <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '26px', fontWeight: 400, margin: '0 0 8px' }}>
              How SmartBite predicts (Plain-Language Architecture)
            </h3>
            <p style={{ margin: '0 0 8px', fontSize: '14px', color: 'var(--forest-soft)' }}>
              <strong>1. Kitchen Wait-Time Prediction:</strong> Rather than showing static averages, our Gradient Boosted Regressor scores 9 live signals — queued orders ahead, summed dish prep weights (dosa/pasta weigh more than iced coffee), active counter staff, campus break proximity, scheduled slot load, and staff Rush Mode — returning an honest [low, high] minute range and the top two causes.
            </p>
            <p style={{ margin: '0 0 8px', fontSize: '14px', color: 'var(--forest-soft)' }}>
              <strong>2. 15-Minute Demand Forecasting:</strong> Holt-Winters Triple Exponential Smoothing captures recurring 10:30, 12:30, and 15:30 campus break peaks alongside day-of-week patterns, beating a seasonal-naive baseline on MAPE and powering Staff prep suggestions.
            </p>
            <p style={{ margin: 0, fontSize: '14px', color: 'var(--forest-soft)' }}>
              <strong>3. Slot Optimiser & Transparent Recommender:</strong> Pickup slots compare live bookings + forecasted arrivals against each outlet’s 5-minute kitchen capacity to label Quiet, Moderate, and Busy windows while highlighting minutes saved.
            </p>
          </div>
        </section>
      )}
    </main>
  );
};
