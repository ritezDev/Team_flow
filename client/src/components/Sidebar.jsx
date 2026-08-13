import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { LayoutDashboard, FolderKanban, ShieldCheck, Layers, LogOut, ChevronLeft, ChevronRight } from 'lucide-react';
import { useAuthStore, useSidebarStore } from '../store';

export default function Sidebar() {
  const { user, logout } = useAuthStore();
  const { isOpen, toggle } = useSidebarStore();

  const navItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard },
    { name: 'Projects', path: '/projects', icon: FolderKanban },
    { name: 'Audit Logs', path: '/audit-logs', icon: ShieldCheck },
  ];

  return (
    <motion.aside
      animate={{ width: isOpen ? 240 : 72 }}
      transition={{ duration: 0.2 }}
      style={{
        background: 'var(--bg-sidebar)',
        borderRight: '1px solid rgba(255, 255, 255, 0.05)',
        display: 'flex', flexDirection: 'column',
        height: '100vh', position: 'sticky', top: 0, zIndex: 30,
        color: '#f1f5f9',
      }}
    >
      {/* Brand */}
      <div style={{
        height: '64px', display: 'flex', alignItems: 'center', justifyContent: isOpen ? 'space-between' : 'center',
        padding: isOpen ? '0 20px' : '0', borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
      }}>
        {isOpen ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '36px', height: '36px', borderRadius: '10px',
              background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Layers size={20} color="white" />
            </div>
            <span style={{ fontWeight: 800, fontSize: '18px', letterSpacing: '-0.02em' }}>TeamFlow</span>
          </div>
        ) : (
          <div style={{
            width: '36px', height: '36px', borderRadius: '10px',
            background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Layers size={20} color="white" />
          </div>
        )}

        {isOpen && (
          <button onClick={toggle} style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer' }}>
            <ChevronLeft size={20} />
          </button>
        )}
      </div>

      {!isOpen && (
        <button onClick={toggle} style={{
          background: 'none', border: 'none', color: '#64748b', cursor: 'pointer',
          padding: '12px 0', width: '100%', display: 'flex', justifyContent: 'center',
        }}>
          <ChevronRight size={20} />
        </button>
      )}

      {/* Nav Menu */}
      <nav style={{ flex: 1, padding: '16px 12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => (isActive ? 'active-nav' : '')}
              style={({ isActive }) => ({
                display: 'flex', alignItems: 'center', gap: '14px',
                padding: '10px 14px', borderRadius: '10px',
                color: isActive ? '#ffffff' : '#94a3b8',
                background: isActive ? 'linear-gradient(135deg, rgba(99,102,241,0.25), rgba(139,92,246,0.15))' : 'transparent',
                borderLeft: isActive ? '3px solid #6366f1' : '3px solid transparent',
                textDecoration: 'none', fontSize: '14px', fontWeight: isActive ? 600 : 500,
                transition: 'all 0.15s ease',
              })}
            >
              <Icon size={20} color={isOpen ? undefined : '#94a3b8'} />
              {isOpen && <span>{item.name}</span>}
            </NavLink>
          );
        })}
      </nav>

      {/* User Profile */}
      <div style={{
        padding: '16px', borderTop: '1px solid rgba(255, 255, 255, 0.05)',
        display: 'flex', alignItems: 'center', justifyContent: isOpen ? 'space-between' : 'center',
      }}>
        {isOpen ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', overflow: 'hidden' }}>
            <div style={{
              width: '36px', height: '36px', borderRadius: '50%',
              background: '#334155', color: '#6366f1', fontWeight: 700,
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px',
            }}>
              {user?.name?.charAt(0) || 'U'}
            </div>
            <div style={{ overflow: 'hidden' }}>
              <div style={{ fontSize: '13px', fontWeight: 600, color: '#f1f5f9', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                {user?.name}
              </div>
              <div style={{ fontSize: '11px', color: '#818cf8', fontWeight: 500 }}>
                {user?.role}
              </div>
            </div>
          </div>
        ) : (
          <div style={{
            width: '36px', height: '36px', borderRadius: '50%',
            background: '#334155', color: '#6366f1', fontWeight: 700,
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px',
          }}>
            {user?.name?.charAt(0) || 'U'}
          </div>
        )}

        {isOpen && (
          <button onClick={logout} title="Sign Out" style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer' }}>
            <LogOut size={18} />
          </button>
        )}
      </div>
    </motion.aside>
  );
}
