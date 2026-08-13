import { useState, useEffect } from 'react';
import { Download, ShieldCheck, Search, Filter } from 'lucide-react';
import api from '../services/api';

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    fetchAuditLogs();
  }, [action, entityType, page]);

  const fetchAuditLogs = async () => {
    setLoading(true);
    try {
      const res = await api.get('/audit-logs', {
        params: { action, entityType, page, limit: 15 },
      });
      setLogs(res.data.data);
      setTotalPages(res.data.pagination.totalPages);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = (format) => {
    const token = localStorage.getItem('token');
    window.open(`http://localhost:5000/api/audit-logs/export?format=${format}&token=${token}`, '_blank');
  };

  return (
    <div style={{ padding: '28px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--text-primary)' }}>Immutable Audit Logs</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>Compliance, traceability, and historical activity records</p>
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            onClick={() => handleExport('csv')}
            style={{
              padding: '8px 14px', borderRadius: '10px',
              background: 'var(--bg-card)', border: '1px solid var(--border-default)',
              color: 'var(--text-primary)', fontWeight: 600, fontSize: '13px',
              display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer',
            }}
          >
            <Download size={16} /> Export CSV
          </button>
          <button
            onClick={() => handleExport('json')}
            style={{
              padding: '8px 14px', borderRadius: '10px',
              background: 'var(--bg-card)', border: '1px solid var(--border-default)',
              color: 'var(--text-primary)', fontWeight: 600, fontSize: '13px',
              display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer',
            }}
          >
            <Download size={16} /> Export JSON
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div style={{
        background: 'var(--bg-card)', padding: '16px', borderRadius: '14px',
        border: '1px solid var(--border-default)', display: 'flex', gap: '16px', alignItems: 'center',
      }}>
        <Filter size={18} color="var(--text-muted)" />
        <select
          value={action} onChange={(e) => setAction(e.target.value)}
          style={{
            padding: '8px 12px', borderRadius: '8px',
            background: 'var(--bg-tertiary)', border: '1px solid var(--border-default)',
            color: 'var(--text-primary)', fontSize: '13px', outline: 'none',
          }}
        >
          <option value="">All Actions</option>
          <option value="Project Created">Project Created</option>
          <option value="Task Created">Task Created</option>
          <option value="Submission Created">Submission Created</option>
          <option value="Review Submitted">Review Submitted</option>
        </select>

        <select
          value={entityType} onChange={(e) => setEntityType(e.target.value)}
          style={{
            padding: '8px 12px', borderRadius: '8px',
            background: 'var(--bg-tertiary)', border: '1px solid var(--border-default)',
            color: 'var(--text-primary)', fontSize: '13px', outline: 'none',
          }}
        >
          <option value="">All Entities</option>
          <option value="Project">Project</option>
          <option value="Task">Task</option>
          <option value="Submission">Submission</option>
          <option value="Issue">Issue</option>
        </select>
      </div>

      {/* Table */}
      <div style={{
        background: 'var(--bg-card)', borderRadius: '16px', border: '1px solid var(--border-default)',
        overflow: 'hidden', boxShadow: 'var(--shadow-sm)',
      }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
          <thead>
            <tr style={{ background: 'var(--bg-tertiary)', borderBottom: '1px solid var(--border-default)', color: 'var(--text-secondary)' }}>
              <th style={{ padding: '12px 16px', fontWeight: 600 }}>Timestamp</th>
              <th style={{ padding: '12px 16px', fontWeight: 600 }}>User</th>
              <th style={{ padding: '12px 16px', fontWeight: 600 }}>Action</th>
              <th style={{ padding: '12px 16px', fontWeight: 600 }}>Entity</th>
              <th style={{ padding: '12px 16px', fontWeight: 600 }}>Description</th>
              <th style={{ padding: '12px 16px', fontWeight: 600 }}>IP Address</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id} style={{ borderBottom: '1px solid var(--border-light)' }}>
                <td style={{ padding: '12px 16px', color: 'var(--text-muted)' }}>
                  {new Date(log.timestamp).toLocaleString()}
                </td>
                <td style={{ padding: '12px 16px', fontWeight: 600 }}>
                  {log.user ? log.user.name : 'System'}
                </td>
                <td style={{ padding: '12px 16px' }}>
                  <span className="badge" style={{ background: 'rgba(99,102,241,0.1)', color: '#6366f1' }}>
                    {log.action}
                  </span>
                </td>
                <td style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>
                  {log.entityType}
                </td>
                <td style={{ padding: '12px 16px', color: 'var(--text-primary)' }}>
                  {log.description}
                </td>
                <td style={{ padding: '12px 16px', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                  {log.ipAddress || '127.0.0.1'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Pagination */}
        <div style={{ padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-default)' }}>
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Page {page} of {totalPages}</span>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              disabled={page <= 1} onClick={() => setPage(page - 1)}
              style={{ padding: '4px 12px', borderRadius: '6px', border: '1px solid var(--border-default)', background: 'var(--bg-tertiary)', cursor: 'pointer' }}
            >
              Prev
            </button>
            <button
              disabled={page >= totalPages} onClick={() => setPage(page + 1)}
              style={{ padding: '4px 12px', borderRadius: '6px', border: '1px solid var(--border-default)', background: 'var(--bg-tertiary)', cursor: 'pointer' }}
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
