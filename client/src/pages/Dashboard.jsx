import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2, Clock, AlertTriangle, AlertCircle,
  FileCheck, ShieldAlert, TrendingUp, FolderKanban
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';
import api from '../services/api';

export default function Dashboard() {
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchProjects();
  }, []);

  useEffect(() => {
    if (selectedProjectId) {
      fetchDashboardStats(selectedProjectId);
    }
  }, [selectedProjectId]);

  const fetchProjects = async () => {
    try {
      const res = await api.get('/projects');
      setProjects(res.data.data);
      if (res.data.data.length > 0) {
        setSelectedProjectId(res.data.data[0].id);
      } else {
        setLoading(false);
      }
    } catch (err) {
      console.error(err);
      setLoading(false);
    }
  };

  const fetchDashboardStats = async (pId) => {
    setLoading(true);
    try {
      const res = await api.get(`/dashboard/project/${pId}`);
      setStats(res.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading && !stats) {
    return (
      <div style={{ padding: '32px', display: 'grid', gap: '20px' }}>
        <div className="skeleton" style={{ height: '40px', width: '200px' }} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px' }}>
          {[1, 2, 3, 4].map(i => <div key={i} className="skeleton" style={{ height: '120px' }} />)}
        </div>
      </div>
    );
  }

  const COLORS = ['#64748b', '#3b82f6', '#0ea5e9', '#8b5cf6', '#f59e0b', '#10b981', '#059669', '#ef4444'];

  return (
    <div style={{ padding: '28px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header & Project Switcher */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--text-primary)' }}>Executive Dashboard</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>Real-time health, approval progress, and auditable metrics</p>
        </div>

        {projects.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FolderKanban size={18} color="var(--color-primary)" />
            <select
              value={selectedProjectId || ''}
              onChange={(e) => setSelectedProjectId(Number(e.target.value))}
              style={{
                padding: '8px 14px', borderRadius: '10px',
                background: 'var(--bg-card)', border: '1px solid var(--border-default)',
                color: 'var(--text-primary)', fontWeight: 600, fontSize: '14px', outline: 'none',
              }}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {stats && (
        <>
          {/* Summary Metric Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              style={{
                background: 'var(--bg-card)', padding: '20px', borderRadius: '16px',
                border: '1px solid var(--border-default)', boxShadow: 'var(--shadow-sm)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '13px', color: 'var(--text-secondary)', fontWeight: 600 }}>Overall Completion</span>
                <TrendingUp size={20} color="#10b981" />
              </div>
              <div style={{ fontSize: '28px', fontWeight: 800, color: 'var(--text-primary)', margin: '8px 0' }}>
                {stats.summary.progressPercent}%
              </div>
              <div style={{ height: '6px', background: 'var(--bg-tertiary)', borderRadius: '3px', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${stats.summary.progressPercent}%`, background: 'linear-gradient(90deg, #6366f1, #10b981)' }} />
              </div>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
              style={{
                background: 'var(--bg-card)', padding: '20px', borderRadius: '16px',
                border: '1px solid var(--border-default)', boxShadow: 'var(--shadow-sm)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '13px', color: 'var(--text-secondary)', fontWeight: 600 }}>Total Tasks</span>
                <CheckCircle2 size={20} color="#6366f1" />
              </div>
              <div style={{ fontSize: '28px', fontWeight: 800, color: 'var(--text-primary)', margin: '8px 0' }}>
                {stats.summary.completedTasks} <span style={{ fontSize: '16px', color: 'var(--text-muted)' }}>/ {stats.summary.totalTasks}</span>
              </div>
              <span style={{ fontSize: '12px', color: '#10b981', fontWeight: 500 }}>{stats.summary.completedTasks} Approved & Completed</span>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
              style={{
                background: 'var(--bg-card)', padding: '20px', borderRadius: '16px',
                border: '1px solid var(--border-default)', boxShadow: 'var(--shadow-sm)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '13px', color: 'var(--text-secondary)', fontWeight: 600 }}>Pending Approvals</span>
                <FileCheck size={20} color="#f59e0b" />
              </div>
              <div style={{ fontSize: '28px', fontWeight: 800, color: 'var(--text-primary)', margin: '8px 0' }}>
                {stats.summary.pendingSubmissions}
              </div>
              <span style={{ fontSize: '12px', color: '#f59e0b', fontWeight: 500 }}>Awaiting Review</span>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
              style={{
                background: 'var(--bg-card)', padding: '20px', borderRadius: '16px',
                border: '1px solid var(--border-default)', boxShadow: 'var(--shadow-sm)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '13px', color: 'var(--text-secondary)', fontWeight: 600 }}>Active Risks & Issues</span>
                <ShieldAlert size={20} color="#ef4444" />
              </div>
              <div style={{ fontSize: '28px', fontWeight: 800, color: 'var(--text-primary)', margin: '8px 0' }}>
                {stats.summary.activeRisks + stats.summary.openIssues}
              </div>
              <span style={{ fontSize: '12px', color: '#ef4444', fontWeight: 500 }}>{stats.summary.activeRisks} Risks, {stats.summary.openIssues} Open Issues</span>
            </motion.div>
          </div>

          {/* Charts Row */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '20px' }}>
            {/* Task Progress History */}
            <div style={{
              background: 'var(--bg-card)', padding: '20px', borderRadius: '16px',
              border: '1px solid var(--border-default)',
            }}>
              <h3 style={{ fontSize: '15px', fontWeight: 700, marginBottom: '16px', color: 'var(--text-primary)' }}>Completion History (7 Days)</h3>
              <div style={{ width: '100%', height: 220 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={stats.charts.taskCompletionHistory}>
                    <defs>
                      <linearGradient id="colorComp" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4}/>
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="date" stroke="var(--text-muted)" fontSize={12} />
                    <YAxis stroke="var(--text-muted)" fontSize={12} allowDecimals={false} />
                    <Tooltip />
                    <Area type="monotone" dataKey="Completed" stroke="#6366f1" fillOpacity={1} fill="url(#colorComp)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Task Status Breakdown */}
            <div style={{
              background: 'var(--bg-card)', padding: '20px', borderRadius: '16px',
              border: '1px solid var(--border-default)',
            }}>
              <h3 style={{ fontSize: '15px', fontWeight: 700, marginBottom: '16px', color: 'var(--text-primary)' }}>Task Status Distribution</h3>
              <div style={{ width: '100%', height: 220 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.charts.statusDistribution}>
                    <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={11} interval={0} angle={-15} textAnchor="end" />
                    <YAxis stroke="var(--text-muted)" fontSize={12} allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="value" fill="#6366f1" radius={[6, 6, 0, 0]}>
                      {stats.charts.statusDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Recent Audit Activities & Risk Breakdown */}
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '20px' }}>
            {/* Audit Log Stream */}
            <div style={{
              background: 'var(--bg-card)', padding: '20px', borderRadius: '16px',
              border: '1px solid var(--border-default)',
            }}>
              <h3 style={{ fontSize: '15px', fontWeight: 700, marginBottom: '16px', color: 'var(--text-primary)' }}>Recent Audited Stream</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {stats.recentActivity.map((log) => (
                  <div key={log.id} style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '12px 14px', borderRadius: '10px', background: 'var(--bg-tertiary)',
                    fontSize: '13px',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{
                        padding: '6px 10px', borderRadius: '6px',
                        background: 'rgba(99, 102, 241, 0.1)', color: '#6366f1',
                        fontWeight: 700, fontSize: '11px',
                      }}>
                        {log.action}
                      </div>
                      <div>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{log.description}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                          By {log.user?.name || 'System'} • {new Date(log.timestamp).toLocaleString()}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Risk Scoring breakdown */}
            <div style={{
              background: 'var(--bg-card)', padding: '20px', borderRadius: '16px',
              border: '1px solid var(--border-default)',
            }}>
              <h3 style={{ fontSize: '15px', fontWeight: 700, marginBottom: '16px', color: 'var(--text-primary)' }}>Risk Matrix Breakdown</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {stats.charts.riskDistribution.map((r) => (
                  <div key={r.name} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: r.color }} />
                      <span style={{ fontSize: '13px', fontWeight: 500 }}>{r.name} Severity</span>
                    </div>
                    <span style={{ fontSize: '14px', fontWeight: 700 }}>{r.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
