import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { analyticsApi } from '../api';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell } from 'recharts';
import { TrendingUp, DollarSign, Leaf, Clock } from 'lucide-react';

export default function Analytics() {
    const [period, setPeriod] = useState('month');
    const user = JSON.parse(localStorage.getItem('sokosync_user') || '{}');

    const { data, isLoading } = useQuery({
        queryKey: ['analytics', user.entityId, period],
        queryFn: () => {
            if (!user.entityId) return null;
            return analyticsApi.getHotelAnalytics(user.entityId, period).then(r => r.data);
        },
        enabled: !!user.entityId,
    });

    const orderTrend = data?.orders?.map((o: any) => ({
        date: new Date(o.createdAt).toLocaleDateString('en-KE', { month: 'short', day: 'numeric' }),
        amount: o.totalAmount,
    })) || [
            { date: 'Feb 01', amount: 12000 },
            { date: 'Feb 05', amount: 18500 },
            { date: 'Feb 08', amount: 9200 },
            { date: 'Feb 12', amount: 24000 },
            { date: 'Feb 15', amount: 15600 },
            { date: 'Feb 18', amount: 21000 },
        ];

    const categoryData = [
        { name: 'Vegetables', value: 45 },
        { name: 'Fruits', value: 25 },
        { name: 'Dairy', value: 15 },
        { name: 'Herbs', value: 10 },
        { name: 'Eggs', value: 5 },
    ];

    const COLORS = ['#5a8a6c', '#d4724e', '#5b9fce', '#c9a84c', '#78b08a'];

    const stats = {
        totalSpend: data?.totalSpend || 98500,
        fulfillmentRate: data?.fulfillmentRate || 92.5,
        carbonFootprint: data?.carbonFootprint || 12.4,
        wealthRetention: data?.wealthRetention || 87.3,
        avgDeliveryHours: data?.avgDeliveryHours || 4.2,
        totalOrders: data?.totalOrders || 24,
    };

    return (
        <div>
            <div className="page-header">
                <div>
                    <h1 className="page-title">Analytics</h1>
                    <p className="page-subtitle">Supply chain performance and sustainability metrics</p>
                </div>
                <div className="period-toggle">
                    <button className={period === 'week' ? 'active' : ''} onClick={() => setPeriod('week')}>Week</button>
                    <button className={period === 'month' ? 'active' : ''} onClick={() => setPeriod('month')}>Month</button>
                </div>
            </div>

            <div className="stats-grid">
                <div className="stat-card">
                    <div className="stat-icon green"><DollarSign size={20} /></div>
                    <div className="stat-value">KES {stats.totalSpend.toLocaleString()}</div>
                    <div className="stat-label">Total Spend</div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon orange"><TrendingUp size={20} /></div>
                    <div className="stat-value">{stats.fulfillmentRate}%</div>
                    <div className="stat-label">Fulfillment Rate</div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon blue"><Clock size={20} /></div>
                    <div className="stat-value">{stats.avgDeliveryHours}h</div>
                    <div className="stat-label">Avg Delivery Time</div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon gold"><Leaf size={20} /></div>
                    <div className="stat-value">{stats.carbonFootprint}kg</div>
                    <div className="stat-label">Carbon Footprint</div>
                </div>
            </div>

            {/* Wealth Retention Hero */}
            <div className="card wealth-hero animate-in animate-in-delay-4" style={{ marginBottom: 24 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
                    <div style={{ flex: 1 }}>
                        <h3 style={{
                            fontSize: '0.72rem',
                            color: 'var(--color-text-muted)',
                            textTransform: 'uppercase',
                            letterSpacing: '0.08em',
                            marginBottom: 6,
                            fontWeight: 600,
                        }}>
                            Wealth Retention Metric
                        </h3>
                        <div style={{
                            fontFamily: 'var(--font-display)',
                            fontSize: '3rem',
                            fontWeight: 700,
                            lineHeight: 1,
                            background: 'linear-gradient(135deg, var(--color-primary-light), var(--color-accent), var(--color-gold))',
                            WebkitBackgroundClip: 'text',
                            WebkitTextFillColor: 'transparent',
                        }}>
                            {stats.wealthRetention}%
                        </div>
                        <p style={{
                            fontFamily: 'var(--font-display)',
                            fontStyle: 'italic',
                            color: 'var(--color-text-secondary)',
                            fontSize: '0.9rem',
                            marginTop: 8,
                        }}>
                            Percentage of transaction value retained within local farming communities
                        </p>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: '2.5rem', marginBottom: 4 }}>🌾</div>
                        <div style={{
                            fontSize: '0.72rem',
                            color: 'var(--color-primary-light)',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            letterSpacing: '0.06em',
                        }}>
                            {stats.totalOrders} orders
                        </div>
                    </div>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 24, marginBottom: 24 }}>
                {/* Order Spend Trend */}
                <div className="card animate-in animate-in-delay-5">
                    <h3 className="card-title">Order Spend Trend</h3>
                    <div className="chart-container">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={orderTrend}>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(228, 224, 218, 0.04)" />
                                <XAxis dataKey="date" tick={{ fill: '#978f82', fontSize: 12 }} />
                                <YAxis tick={{ fill: '#978f82', fontSize: 12 }} />
                                <Tooltip
                                    contentStyle={{
                                        background: '#151823',
                                        border: '1px solid rgba(228, 224, 218, 0.08)',
                                        borderRadius: 10,
                                        fontFamily: 'Outfit',
                                    }}
                                    labelStyle={{ color: '#e4e0da' }}
                                />
                                <Line
                                    type="monotone"
                                    dataKey="amount"
                                    stroke="#d4724e"
                                    strokeWidth={2}
                                    dot={{ fill: '#d4724e', r: 4, stroke: '#151823', strokeWidth: 2 }}
                                    activeDot={{ r: 6, fill: '#d4724e', stroke: '#e89474', strokeWidth: 2 }}
                                />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Category Distribution */}
                <div className="card animate-in animate-in-delay-6">
                    <h3 className="card-title">Category Breakdown</h3>
                    <div className="chart-container" style={{ height: 220 }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie data={categoryData} cx="50%" cy="50%" innerRadius={55} outerRadius={90} paddingAngle={3} dataKey="value">
                                    {categoryData.map((_entry, index) => (
                                        <Cell key={index} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip
                                    contentStyle={{
                                        background: '#151823',
                                        border: '1px solid rgba(228, 224, 218, 0.08)',
                                        borderRadius: 10,
                                        fontFamily: 'Outfit',
                                    }}
                                />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                    {/* Vertical legend with bars */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
                        {categoryData.map((entry, index) => (
                            <div key={entry.name} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                <div style={{
                                    width: 4,
                                    height: 20,
                                    borderRadius: 2,
                                    background: COLORS[index],
                                    flexShrink: 0,
                                }} />
                                <span style={{ flex: 1, fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>{entry.name}</span>
                                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--color-text)' }}>{entry.value}%</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
