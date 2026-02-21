import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { produceApi } from '../api';
import { Package, Search, Star } from 'lucide-react';

export default function Produce() {
    const [category, setCategory] = useState('');
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);

    const { data, isLoading } = useQuery({
        queryKey: ['produce', category, page],
        queryFn: () => produceApi.list({ category: category || undefined, page, limit: 12 }).then(r => r.data),
    });

    const categories = ['vegetables', 'fruits', 'herbs', 'dairy', 'eggs'];

    return (
        <div>
            <div className="page-header">
                <div>
                    <h1 className="page-title">Produce Catalog</h1>
                    <p className="page-subtitle">Browse fresh produce from verified local farmers</p>
                </div>
            </div>

            <div className="filter-bar">
                <div style={{ position: 'relative', flex: 1, maxWidth: 320 }}>
                    <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }} />
                    <input
                        type="text"
                        className="form-input"
                        placeholder="Search produce..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        style={{ paddingLeft: 36 }}
                    />
                </div>
                <div className="category-pills">
                    <button
                        className={`category-pill ${category === '' ? 'active' : ''}`}
                        onClick={() => { setCategory(''); setPage(1); }}
                    >
                        All
                    </button>
                    {categories.map(c => (
                        <button
                            key={c}
                            className={`category-pill ${category === c ? 'active' : ''}`}
                            onClick={() => { setCategory(c); setPage(1); }}
                        >
                            {c}
                        </button>
                    ))}
                </div>
            </div>

            {isLoading ? (
                <div className="loading"><span className="spinner" /> Loading produce...</div>
            ) : (
                <>
                    <div className="produce-grid">
                        {data?.items?.map((item: any, index: number) => (
                            <div
                                key={item.id}
                                className="card produce-card"
                                style={{ cursor: 'pointer', animationDelay: `${index * 0.06}s` }}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
                                    <div>
                                        <h3 style={{
                                            fontFamily: 'var(--font-display)',
                                            fontSize: '1.2rem',
                                            fontWeight: 600,
                                            marginBottom: 6,
                                            color: 'var(--color-text)'
                                        }}>
                                            {item.name}
                                        </h3>
                                        <span className="badge badge-neutral" style={{ textTransform: 'capitalize' }}>
                                            {item.category}
                                        </span>
                                    </div>
                                    <div className="stat-icon green" style={{ width: 38, height: 38 }}>
                                        <Package size={16} />
                                    </div>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
                                    <div>
                                        <div style={{
                                            fontSize: '0.68rem',
                                            color: 'var(--color-text-muted)',
                                            marginBottom: 3,
                                            fontWeight: 600,
                                            textTransform: 'uppercase',
                                            letterSpacing: '0.06em'
                                        }}>
                                            Price
                                        </div>
                                        <div style={{
                                            fontFamily: 'var(--font-display)',
                                            fontSize: '1.25rem',
                                            fontWeight: 700,
                                            color: 'var(--color-accent)'
                                        }}>
                                            KES {item.pricePerUnit}/{item.unit}
                                        </div>
                                    </div>
                                    <div>
                                        <div style={{
                                            fontSize: '0.68rem',
                                            color: 'var(--color-text-muted)',
                                            marginBottom: 3,
                                            fontWeight: 600,
                                            textTransform: 'uppercase',
                                            letterSpacing: '0.06em'
                                        }}>
                                            Available
                                        </div>
                                        <div style={{
                                            fontFamily: 'var(--font-display)',
                                            fontSize: '1.25rem',
                                            fontWeight: 700
                                        }}>
                                            {item.availableQuantity} {item.unit}
                                        </div>
                                    </div>
                                </div>

                                {item.farmer && (
                                    <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: 12 }}>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                            <div style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', fontWeight: 500 }}>
                                                {item.farmer.name}
                                            </div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                                <Star size={13} style={{ color: 'var(--color-gold)' }} />
                                                <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--color-gold)' }}>
                                                    {item.farmer.trustScore}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="trust-score-bar" style={{ marginTop: 8 }}>
                                            <div
                                                className="fill"
                                                style={{
                                                    width: `${item.farmer.trustScore}%`,
                                                    background: item.farmer.trustScore >= 80 ? 'var(--color-primary-light)'
                                                        : item.farmer.trustScore >= 50 ? 'var(--color-accent)'
                                                            : 'var(--color-danger)',
                                                }}
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>

                    {!data?.items?.length && (
                        <div className="empty-state">
                            <div className="empty-state-icon">🌱</div>
                            <div className="empty-state-text">
                                No produce found. Adjust your filters or check back later.
                            </div>
                        </div>
                    )}

                    {data && data.totalPages > 1 && (
                        <div className="pagination">
                            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>Previous</button>
                            {Array.from({ length: data.totalPages }, (_, i) => (
                                <button key={i + 1} className={page === i + 1 ? 'active' : ''} onClick={() => setPage(i + 1)}>
                                    {i + 1}
                                </button>
                            ))}
                            <button onClick={() => setPage(p => Math.min(data.totalPages, p + 1))} disabled={page === data.totalPages}>Next</button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
