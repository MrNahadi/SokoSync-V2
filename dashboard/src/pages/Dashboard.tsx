import { useQuery } from '@tanstack/react-query';
import { ordersApi, crisisApi } from '../api';
import { ShoppingCart, TrendingUp, AlertTriangle, Truck, Package, BarChart3 } from 'lucide-react';
import { NavLink } from 'react-router-dom';

export default function Dashboard() {
    const user = JSON.parse(localStorage.getItem('sokosync_user') || '{}');

    const { data: crisisData } = useQuery({
        queryKey: ['crisis-status'],
        queryFn: () => crisisApi.getStatus().then(r => r.data),
    });

    const { data: ordersData } = useQuery({
        queryKey: ['recent-orders'],
        queryFn: () => ordersApi.list({ limit: 5 }).then(r => r.data),
    });

    const crisisMode = crisisData?.enabled || false;

    const getGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return 'Good morning';
        if (hour < 17) return 'Good afternoon';
        return 'Good evening';
    };

    const userName = user.email
        ? user.email.split('@')[0].charAt(0).toUpperCase() + user.email.split('@')[0].slice(1)
        : 'there';

    const today = new Date().toLocaleDateString('en-KE', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    });

    return (
        <div>
            {/* Hero Greeting */}
            <div className="hero-greeting">
                <h2>{getGreeting()}, {userName}</h2>
                <div className="hero-date">{today} — here's your supply chain overview</div>
            </div>

            {crisisMode && (
                <div className="crisis-banner">
                    <span className="crisis-dot" />
                    <div style={{ flex: 1 }}>
                        <strong style={{ color: 'var(--color-danger)' }}>Crisis Mode Active</strong>
                        <span style={{ marginLeft: 8, color: 'var(--color-text-secondary)', fontSize: '0.82rem' }}>
                            Proportional allocation in effect — {crisisData?.reason || 'Supply disruption detected'}
                        </span>
                    </div>
                </div>
            )}

            {/* Stats Grid */}
            <div className="stats-grid">
                <div className="stat-card">
                    <div className="stat-icon green"><ShoppingCart size={20} /></div>
                    <div className="stat-value">{ordersData?.total || 0}</div>
                    <div className="stat-label">Total Orders</div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon orange"><TrendingUp size={20} /></div>
                    <div className="stat-value">92%</div>
                    <div className="stat-label">Fulfillment Rate</div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon blue"><Truck size={20} /></div>
                    <div className="stat-value">4.2h</div>
                    <div className="stat-label">Avg Delivery Time</div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon red">
                        <AlertTriangle size={20} />
                    </div>
                    <div className="stat-value" style={{ color: crisisMode ? 'var(--color-danger)' : 'inherit' }}>
                        {crisisMode ? 'ACTIVE' : 'Normal'}
                    </div>
                    <div className="stat-label">Supply Status</div>
                </div>
            </div>

            {/* Quick Actions */}
            <div className="quick-actions">
                <NavLink to="/produce" className="quick-action-btn">
                    <Package size={15} />
                    Browse Produce
                </NavLink>
                <NavLink to="/orders" className="quick-action-btn">
                    <ShoppingCart size={15} />
                    View Orders
                </NavLink>
                <NavLink to="/analytics" className="quick-action-btn">
                    <BarChart3 size={15} />
                    Analytics
                </NavLink>
            </div>

            {/* Recent Orders Table */}
            <div className="card animate-in animate-in-delay-5">
                <div className="card-header">
                    <h2 className="card-title">Recent Orders</h2>
                    <NavLink to="/orders" className="btn btn-outline btn-sm">View All</NavLink>
                </div>

                <div className="table-wrapper">
                    <table>
                        <thead>
                            <tr>
                                <th>Order ID</th>
                                <th>Status</th>
                                <th>Amount</th>
                                <th>Delivery Date</th>
                                <th>Created</th>
                            </tr>
                        </thead>
                        <tbody>
                            {ordersData?.items?.length ? ordersData.items.map((order: any) => (
                                <tr key={order.id}>
                                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>
                                        #{order.id.slice(0, 8)}
                                    </td>
                                    <td>
                                        <span className={`badge badge-${getStatusColor(order.status)}`}>
                                            {order.status}
                                        </span>
                                    </td>
                                    <td style={{ fontWeight: 600 }}>KES {order.totalAmount?.toLocaleString()}</td>
                                    <td>{new Date(order.deliveryDate).toLocaleDateString()}</td>
                                    <td style={{ color: 'var(--color-text-secondary)' }}>
                                        {new Date(order.createdAt).toLocaleDateString()}
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan={5}>
                                        <div className="empty-state">
                                            <div className="empty-state-icon">📦</div>
                                            <div className="empty-state-text">
                                                No orders yet. Start by browsing the produce catalog to place your first order.
                                            </div>
                                        </div>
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

function getStatusColor(status: string): string {
    const map: Record<string, string> = {
        pending: 'warning',
        assigned: 'info',
        accepted: 'info',
        picked_up: 'info',
        in_transit: 'info',
        delivered: 'success',
        paid: 'success',
        cancelled: 'danger',
        reassigning: 'warning',
    };
    return map[status] || 'neutral';
}
