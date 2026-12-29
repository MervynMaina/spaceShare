import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';

const Explore = () => {
    const [venues, setVenues] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [filters, setFilters] = useState({
        search: '',
        category: '',
        location: '',
        maxPrice: '',
    });

    const fetchVenues = async (activeFilters = filters) => {
        setLoading(true);
        setError('');
        try {
            const params = {};
            if (activeFilters.search) params.search = activeFilters.search;
            if (activeFilters.category) params.category = activeFilters.category;
            if (activeFilters.location) params.location = activeFilters.location;
            if (activeFilters.maxPrice) params.maxPrice = activeFilters.maxPrice;

            const { data } = await api.get('/venues', { params });
            setVenues(data.venues || data || []);
        } catch (err) {
            setError(err.response?.data?.message || 'Could not load venues');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchVenues();
    }, []);

    const handleSubmit = (e) => {
        e.preventDefault();
        fetchVenues(filters);
    };

    const handleReset = () => {
        const cleared = { search: '', category: '', location: '', maxPrice: '' };
        setFilters(cleared);
        fetchVenues(cleared);
    };

    return (
        <div className="container py-4">
            <div className="mb-4">
                <h2 className="fw-bold mb-1">Explore Spaces</h2>
                <p className="text-muted mb-0">
                    Discover and book verified event spaces across Kenya.
                </p>
            </div>

            {/* Filter Bar */}
            <form onSubmit={handleSubmit} className="card shadow-sm border-0 mb-4">
                <div className="card-body">
                    <div className="row g-2 align-items-end">
                        <div className="col-md-3">
                            <label className="form-label small text-muted mb-1">Search</label>
                            <input
                                className="form-control"
                                placeholder="e.g. Conference, Rooftop..."
                                value={filters.search}
                                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                            />
                        </div>
                        <div className="col-md-3">
                            <label className="form-label small text-muted mb-1">Category</label>
                            <input
                                className="form-control"
                                placeholder="Conference Hall, Concert Venue..."
                                value={filters.category}
                                onChange={(e) =>
                                    setFilters({ ...filters, category: e.target.value })
                                }
                            />
                        </div>
                        <div className="col-md-2">
                            <label className="form-label small text-muted mb-1">Location</label>
                            <input
                                className="form-control"
                                placeholder="Nairobi..."
                                value={filters.location}
                                onChange={(e) =>
                                    setFilters({ ...filters, location: e.target.value })
                                }
                            />
                        </div>
                        <div className="col-md-2">
                            <label className="form-label small text-muted mb-1">
                                Max Hourly (KES)
                            </label>
                            <input
                                type="number"
                                className="form-control"
                                placeholder="10000"
                                value={filters.maxPrice}
                                onChange={(e) =>
                                    setFilters({ ...filters, maxPrice: e.target.value })
                                }
                            />
                        </div>
                        <div className="col-md-2 d-flex gap-2">
                            <button type="submit" className="btn btn-primary w-100">
                                Filter
                            </button>
                            <button
                                type="button"
                                className="btn btn-outline-secondary"
                                onClick={handleReset}
                            >
                                Reset
                            </button>
                        </div>
                    </div>
                </div>
            </form>

            {error && <div className="alert alert-danger py-2">{error}</div>}

            {loading ? (
                <div className="text-muted py-5 text-center">Loading venues...</div>
            ) : venues.length === 0 ? (
                <div className="alert alert-light border text-muted text-center py-5">
                    No venues match your filters. Try resetting your search.
                </div>
            ) : (
                <div className="row g-4">
                    {venues.map((v) => {
                        const cover =
                            v.images?.[0]?.url ||
                            v.images?.[0] ||
                            'https://via.placeholder.com/600x360?text=SpaceShare+Venue';
                        return (
                            <div className="col-md-6 col-lg-4" key={v._id}>
                                <div className="card h-100 shadow-sm border-0">
                                    <img
                                        src={cover}
                                        alt={v.title}
                                        className="card-img-top"
                                        style={{ height: 200, objectFit: 'cover' }}
                                    />
                                    <div className="card-body d-flex flex-column">
                                        <div className="d-flex justify-content-between align-items-start mb-1">
                                            <span className="badge bg-light text-dark border small">
                                                {v.category}
                                            </span>
                                            <span className="small text-muted">
                                                Up to {v.capacity} guests
                                            </span>
                                        </div>
                                        <h5 className="card-title fw-bold mb-1">{v.title}</h5>
                                        <p className="text-muted small mb-3">{v.location}</p>
                                        <div className="mt-auto d-flex justify-content-between align-items-center">
                                            <div className="fw-semibold">
                                                KES {Number(v.hourlyRate || 0).toLocaleString()}
                                                <span className="text-muted small fw-normal">
                                                    /hr
                                                </span>
                                            </div>
                                            <Link
                                                to={`/venues/${v._id}`}
                                                className="btn btn-outline-primary btn-sm"
                                            >
                                                View & Book
                                            </Link>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default Explore;