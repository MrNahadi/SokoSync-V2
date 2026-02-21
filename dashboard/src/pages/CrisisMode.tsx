import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { crisisApi } from '../api';
import { AlertTriangle, Shield, MapPin, Users } from 'lucide-react';

export default function CrisisMode() {
    const queryClient = useQueryClient();
    const [reason, setReason] = useState('');

    const { data: crisisData, isLoading } = useQuery({
        queryKey: ['crisis-status'],
        queryFn: () => crisisApi.getStatus().then(r => r.data),
    });

    const { data: clustersData } = useQuery({
        queryKey: ['farm-clusters'],
        queryFn: () => crisisApi.getClusters().then(r => r.data),
    });

    const toggleMutation = useMutation({
        mutationFn: (data: { enabled: boolean; reason: string }) => crisisApi.toggle(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['crisis-status'] });
            queryClient.invalidateQueries({ queryKey: ['farm-clusters'] });
            setReason('');
        },
    });

    const isActive = crisisData?.enabled || false;

    const handleToggle = () => {
        if (!isActive && !reason.trim()) return;
        toggleMutation.mutate({
            enabled: !isActive,
            reason: isActive ? 'Crisis resolved' : reason,
        });
    };

    return (
        <div>
            <div className="page-header">
                <div>
                    <h1 className="page-title">Crisis Mode</h1>
                    <p className="page-subtitle">Supply resilience management and proportional allocation</p>
                </div>
            </div>

            {isActive && (
                <div className="crisis-banner">
                    <span className="crisis-dot" />
                    <div style={{ flex: 1 }}>
                        <strong style={{ color: 'var(--color-danger)', fontSize: '0.95rem' }}>Crisis Mode ACTIVE</strong>
                        <div style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', marginTop: 4 }}>
                            {crisisData?.reason} — Activated {crisisData?.activatedAt ? new Date(crisisData.activatedAt).toLocaleString() : ''}
                        </div>
                    </div>
                    <button className="btn btn-danger btn-sm" onClick={handleToggle} disabled={toggleMutation.isPending}>
                        Deactivate
                    </button>
                </div>
            )}

            <div className="stats-grid">
                <div className="stat-card">
                    <div className="stat-icon red"><AlertTriangle size={20} /></div>
                    <div className="stat-value" style={{ color: isActive ? 'var(--color-danger)' : 'var(--color-primary-light)' }}>
                        {isActive ? 'Active' : 'Normal'}
                    </div>
                    <div className="stat-label">System Status</div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon green"><MapPin size={20} /></div>
                    <div className="stat-value">{clustersData?.clusters?.length || 0}</div>
                    <div className="stat-label">Farm Clusters</div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon orange"><Users size={20} /></div>
                    <div className="stat-value">
                        {clustersData?.clusters?.reduce((sum: number, c: any) => sum + (c.farmers?.length || 0), 0) || 0}
                    </div>
                    <div className="stat-label">Active Farmers</div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon blue"><Shield size={20} /></div>
                    <div className="stat-value">
                        {clustersData?.clusters?.filter((c: any) => c.crisisStatus === 'normal').length || 0}
                    </div>
                    <div className="stat-label">Healthy Clusters</div>
                </div>
            </div>

            {!isActive && (
                <div className="card animate-in animate-in-delay-4" style={{ marginBottom: 24 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                        <AlertTriangle size={18} style={{ color: 'var(--color-danger)' }} />
                        <h3 style={{
                            fontFamily: 'var(--font-display)',
                            fontSize: '1.2rem',
                            fontWeight: 600,
                            color: 'var(--color-danger)',
                        }}>
                            Activate Crisis Mode
                        </h3>
                    </div>
                    <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem', marginBottom: 16, lineHeight: 1.6 }}>
                        Activating crisis mode will enable proportional allocation to ensure fair distribution across all hotels during supply disruptions.
                    </p>
                    <div className="form-group">
                        <label className="form-label">Reason for Activation</label>
                        <input
                            type="text"
                            className="form-input"
                            placeholder="e.g., Drought affecting Kiambu cluster supply..."
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                        />
                    </div>
                    <button
                        className="btn btn-danger"
                        onClick={handleToggle}
                        disabled={!reason.trim() || toggleMutation.isPending}
                    >
                        <AlertTriangle size={16} />
                        {toggleMutation.isPending ? 'Activating...' : 'Activate Crisis Mode'}
                    </button>
                </div>
            )}

            <div className="card animate-in animate-in-delay-5">
                <div className="card-header">
                    <h2 className="card-title">Farm Clusters</h2>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>
                    {clustersData?.clusters?.map((cluster: any, index: number) => (
                        <div
                            key={cluster.id}
                            className={`cluster-card status-${cluster.crisisStatus || 'normal'} animate-in`}
                            style={{ animationDelay: `${0.3 + index * 0.08}s` }}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, paddingLeft: 8 }}>
                                <h4 style={{
                                    fontFamily: 'var(--font-display)',
                                    fontWeight: 700,
                                    fontSize: '1.05rem'
                                }}>
                                    {cluster.name}
                                </h4>
                                <span className={`badge badge-${cluster.crisisStatus === 'critical' ? 'danger' :
                                    cluster.crisisStatus === 'warning' ? 'warning' : 'success'}`}>
                                    {cluster.crisisStatus}
                                </span>
                            </div>
                            <div style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', paddingLeft: 8, display: 'grid', gap: 4 }}>
                                <div>📍 {cluster.centerLat?.toFixed(4)}, {cluster.centerLng?.toFixed(4)}</div>
                                <div>👨‍🌾 {cluster.farmers?.length || 0} farmers</div>
                                <div>📦 {cluster.farmers?.reduce((sum: number, f: any) =>
                                    sum + (f.produce?.reduce((s: number, p: any) => s + (p.availableQuantity || 0), 0) || 0), 0)} units available</div>
                            </div>
                        </div>
                    ))}
                </div>

                {(!clustersData?.clusters?.length) && (
                    <div className="empty-state">
                        <div className="empty-state-icon">🗺️</div>
                        <div className="empty-state-text">No farm clusters configured.</div>
                    </div>
                )}
            </div>
        </div>
    );
}
