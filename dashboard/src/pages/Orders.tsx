import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ordersApi } from '../api';
import { ShoppingCart, Eye, X } from 'lucide-react';
import { NavLink } from 'react-router-dom';

export default function Orders() {
    const [statusFilter, setStatusFilter] = useState('');
    const [page, setPage] = useState(1);
    const [selectedOrder, setSelectedOrder] = useState<any>(null);

    const { data, isLoading } = useQuery({
        queryKey: ['orders', statusFilter, page],
        queryFn: () => ordersApi.list({ status: statusFilter || undefined, page, limit: 15 }).then(r => r.data),
    });

    const statuses = ['pending', 'assigned', 'accepted', 'picked_up', 'in_transit', 'delivered', 'paid', 'cancelled'];

    return (
        <div>
            <div className="page-header">
                <div>
                    <h1 className="page-title">Orders</h1>
                    <p className="page-subtitle">Track and manage your produce orders</p>
                </div>
                <NavLink to="/produce" className="btn btn-primary">
                    <ShoppingCart size={16} /> New Order
                </NavLink>
            </div>

            {/* Status segmented control */}
            <div className="filter-bar">
                <div className="status-pills">
                    <button
                        className={`status-pill ${statusFilter === '' ? 'active' : ''}`}
                        onClick={() => { setStatusFilter(''); setPage(1); }}
                    >
                        All
                    </button>
                    {statuses.map(s => (
                        <button
                            key={s}
                            className={`status-pill ${statusFilter === s ? 'active' : ''}`}
                            onClick={() => { setStatusFilter(s); setPage(1); }}
                        >
                            {s.replace('_', ' ')}
                        </button>
                    ))}
                </div>
            </div>

            {isLoading ? (
                <div className="loading"><span className="spinner" /> Loading orders...</div>
            ) : (
                <div className="card animate-in animate-in-delay-2" style={{ padding: 0, overflow: 'hidden' }}>
                    <div className="table-wrapper" style={{ border: 'none' }}>
                        <table>
                            <thead>
                                <tr>
                                    <th>Order ID</th>
                                    <th>Hotel</th>
                                    <th>Farmer</th>
                                    <th>Status</th>
                                    <th>Amount</th>
                                    <th>Delivery</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data?.items?.length ? data.items.map((order: any) => (
                                    <tr key={order.id}>
                                        <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>
                                            #{order.id.slice(0, 8)}
                                        </td>
                                        <td>{order.hotel?.name?.split(' ')[0] || '—'}</td>
                                        <td>{order.farmer?.name || <span style={{ color: 'var(--color-text-muted)' }}>Unassigned</span>}</td>
                                        <td>
                                            <span className={`badge badge-${getStatusColor(order.status)}`}>
                                                {order.status.replace('_', ' ')}
                                            </span>
                                        </td>
                                        <td style={{ fontWeight: 600 }}>KES {order.totalAmount?.toLocaleString()}</td>
                                        <td style={{ fontSize: '0.82rem' }}>{new Date(order.deliveryDate).toLocaleDateString()}</td>
                                        <td>
                                            <button className="btn btn-outline btn-sm" onClick={() => setSelectedOrder(order)}>
                                                <Eye size={14} /> View
                                            </button>
                                        </td>
                                    </tr>
                                )) : (
                                    <tr>
                                        <td colSpan={7}>
                                            <div className="empty-state">
                                                <div className="empty-state-icon">🛒</div>
                                                <div className="empty-state-text">
                                                    No orders found. Start by browsing produce to place your first order.
                                                </div>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {data && data.totalPages > 1 && (
                <div className="pagination">
                    <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>Previous</button>
                    <span style={{ color: 'var(--color-text-secondary)', fontSize: '0.82rem' }}>
                        Page {page} of {data.totalPages}
                    </span>
                    <button onClick={() => setPage(p => Math.min(data.totalPages, p + 1))} disabled={page === data.totalPages}>Next</button>
                </div>
            )}

            {/* Order Detail Modal */}
            {selectedOrder && (
                <div className="modal-overlay" onClick={() => setSelectedOrder(null)}>
                    <div className="modal-card" onClick={e => e.stopPropagation()}>
                        <div className="card-header">
                            <h2 className="card-title">Order #{selectedOrder.id.slice(0, 8)}</h2>
                            <button className="modal-close" onClick={() => setSelectedOrder(null)}>
                                <X size={16} />
                            </button>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                            <div>
                                <div style={{ fontSize: '0.68rem', color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 600, marginBottom: 4 }}>Status</div>
                                <span className={`badge badge-${getStatusColor(selectedOrder.status)}`}>{selectedOrder.status}</span>
                            </div>
                            <div>
                                <div style={{ fontSize: '0.68rem', color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 600, marginBottom: 4 }}>Payment</div>
                                <span className={`badge badge-${selectedOrder.paymentStatus === 'success' ? 'success' : 'warning'}`}>
                                    {selectedOrder.paymentStatus}
                                </span>
                            </div>
                            <div>
                                <div style={{ fontSize: '0.68rem', color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 600, marginBottom: 4 }}>Total Amount</div>
                                <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.4rem', fontWeight: 700, color: 'var(--color-accent)' }}>
                                    KES {selectedOrder.totalAmount?.toLocaleString()}
                                </div>
                            </div>
                            <div>
                                <div style={{ fontSize: '0.68rem', color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 600, marginBottom: 4 }}>Delivery Date</div>
                                <div style={{ fontSize: '0.9rem' }}>{new Date(selectedOrder.deliveryDate).toLocaleDateString()}</div>
                            </div>
                        </div>

                        {selectedOrder.items?.length > 0 && (
                            <div style={{ marginTop: 20, borderTop: '1px solid var(--color-border)', paddingTop: 16 }}>
                                <h4 style={{
                                    fontSize: '0.68rem',
                                    marginBottom: 12,
                                    color: 'var(--color-text-muted)',
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.06em',
                                    fontWeight: 600
                                }}>
                                    Order Items
                                </h4>
                                {selectedOrder.items.map((item: any, i: number) => (
                                    <div key={i} style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        padding: '10px 0',
                                        borderBottom: '1px solid var(--color-border-subtle)',
                                        fontSize: '0.875rem'
                                    }}>
                                        <span>{item.produce?.name || `Item ${i + 1}`} × {item.quantity}</span>
                                        <strong style={{ color: 'var(--color-accent)' }}>KES {item.subtotal?.toLocaleString()}</strong>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

function getStatusColor(status: string): string {
    const map: Record<string, string> = {
        pending: 'warning', assigned: 'info', accepted: 'info',
        picked_up: 'info', in_transit: 'info', delivered: 'success',
        paid: 'success', cancelled: 'danger', reassigning: 'warning',
    };
    return map[status] || 'neutral';
}
