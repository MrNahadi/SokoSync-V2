import { NavLink, useNavigate } from 'react-router-dom';
import {
    LayoutDashboard,
    ShoppingCart,
    Package,
    AlertTriangle,
    BarChart3,
    LogOut,
} from 'lucide-react';

interface LayoutProps {
    children: React.ReactNode;
}

export default function Layout({ children }: LayoutProps) {
    const navigate = useNavigate();
    const user = JSON.parse(localStorage.getItem('sokosync_user') || '{}');

    const handleLogout = () => {
        localStorage.removeItem('sokosync_token');
        localStorage.removeItem('sokosync_user');
        navigate('/login');
    };

    const initials = (user.email || 'U')
        .split('@')[0]
        .slice(0, 2)
        .toUpperCase();

    return (
        <div className="app-layout">
            <aside className="sidebar">
                <div className="sidebar-logo">
                    <div className="logo-icon">SS</div>
                    <h1>SokoSync</h1>
                </div>

                <div className="sidebar-user">
                    <div className="avatar">{initials}</div>
                    <div className="user-info">
                        <div className="user-name">{user.email?.split('@')[0] || 'User'}</div>
                        <div className="user-role">{user.role || 'Hotel Admin'}</div>
                    </div>
                </div>

                <div className="sidebar-section-label">Navigation</div>
                <nav className="sidebar-nav">
                    <NavLink to="/" end>
                        <LayoutDashboard size={18} />
                        Dashboard
                    </NavLink>
                    <NavLink to="/produce">
                        <Package size={18} />
                        Produce Catalog
                    </NavLink>
                    <NavLink to="/orders">
                        <ShoppingCart size={18} />
                        Orders
                    </NavLink>

                    <div className="sidebar-section-label" style={{ padding: '16px 8px 6px' }}>System</div>
                    <NavLink to="/crisis">
                        <AlertTriangle size={18} />
                        Crisis Mode
                    </NavLink>
                    <NavLink to="/analytics">
                        <BarChart3 size={18} />
                        Analytics
                    </NavLink>
                </nav>

                <div className="sidebar-env">
                    <span className="env-dot" />
                    Live Environment
                </div>

                <div className="sidebar-footer">
                    <button className="btn btn-outline btn-sm" onClick={handleLogout} style={{ width: '100%' }}>
                        <LogOut size={14} />
                        Sign Out
                    </button>
                </div>
            </aside>

            <main className="main-content">
                {children}
            </main>
        </div>
    );
}
