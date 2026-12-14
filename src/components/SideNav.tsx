import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { BadgeCheck, BookOpen, Inbox, Layers, PanelLeftClose, PanelLeftOpen, Plug, Radar, RotateCcw, type LucideIcon } from 'lucide-react';
import { useStore } from '../state/store';
import { queue } from '../state/selectors';
import { Avatar } from './ui';

interface Item {
  to: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

export function SideNav() {
  const { user, data, actions } = useStore();
  const [collapsed, setCollapsed] = useState(false);
  const attention = queue(data, user).attention.length;

  const sections: { section: string; items: Item[] }[] = [
    {
      section: 'Platform',
      items: [
        { to: '/connectors', label: 'Connectors', icon: Plug },
        { to: '/discovery', label: 'Asset Discovery', icon: Radar },
      ],
    },
    {
      section: 'Catalog',
      items: [
        { to: '/assets', label: 'Assets', icon: Layers },
        { to: '/glossary', label: 'Business Glossary', icon: BookOpen },
        { to: '/golden-records', label: 'Golden Records', icon: BadgeCheck },
      ],
    },
    { section: 'Work', items: [{ to: '/work-queue', label: 'Work Queue', icon: Inbox, badge: attention }] },
  ];

  return (
    <aside className={`nav${collapsed ? ' collapsed' : ''}`} aria-label="Main navigation">
      <div className="nav-top">
        <div className="brand-mark">C</div>
        {!collapsed && (
          <div>
            <div className="brand-name">Concord</div>
            <div className="brand-sub">Data Catalog & Governance</div>
          </div>
        )}
        <button className="btn ghost sm icon nav-collapse" onClick={() => setCollapsed((c) => !c)} aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'} title={collapsed ? 'Expand' : 'Collapse'}>
          {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
        </button>
      </div>

      {sections.map((sec) => (
        <div className="nav-section" key={sec.section}>
          {!collapsed && <div className="nav-label">{sec.section}</div>}
          {sec.items.map((it) => (
            <NavLink key={it.to} to={it.to} className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`} title={collapsed ? it.label : undefined}>
              <it.icon size={18} />
              {!collapsed && <span>{it.label}</span>}
              {!!it.badge && <span className="nav-badge">{it.badge}</span>}
            </NavLink>
          ))}
        </div>
      ))}

      <div className="nav-bottom">
        <div className="user-card" title={collapsed ? `${user.name} · ${user.roles.join(', ')}` : undefined}>
          <Avatar name={user.name} lg />
          {!collapsed && (
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="strong small">{user.name}</div>
              <div className="xs muted" title={user.roles.join(', ')}>{user.role}</div>
            </div>
          )}
          {!collapsed && (
            <button className="btn ghost xs icon" title="Reset demo data" aria-label="Reset demo data" onClick={() => confirm('Reset all demo data to the starting state?') && actions.reset()}>
              <RotateCcw size={14} />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
