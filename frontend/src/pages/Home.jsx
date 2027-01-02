import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const FALLBACK_VENUE_IMG =
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="360" viewBox="0 0 600 360">
            <rect width="600" height="360" fill="#1e293b"/>
            <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#94a3b8" font-family="system-ui, sans-serif" font-size="22">SpaceShare Venue</text>
        </svg>`
    );

const Home = () => {
    const { user } = useAuth();
    const { toast } = useToast();
    const navigate = useNavigate();

    const [featured, setFeatured] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');

    useEffect(() => {
        const loadFeatured = async () => {
            setLoading(true);
            try {
                const { data } = await api.get('/venues', { params: { limit: 3 } });
                const list = data.venues || data || [];
                setFeatured(list.slice(0, 3));
            } catch (err) {
                toast.error(err.response?.data?.message || 'Could not load featured venues');
            } finally {
                setLoading(false);
            }
        };
        loadFeatured();
    }, [toast]);

    const handleSearch = (e) => {
        e.preventDefault();
        const trimmed = searchQuery.trim();
        navigate(trimmed ? `/explore?search=${encodeURIComponent(trimmed)}` : '/explore');
    };

    const categories = [
        { name: 'Conference Halls', icon: '🏢', query: 'Conference Hall' },
        { name: 'Rooftops & Lounges', icon: '🌆', query: 'Rooftop' },
        { name: 'Concert Venues', icon: '🎤', query: 'Concert' },
        { name: 'Gardens & Outdoor', icon: '🌿', query: 'Garden' },
        { name: 'Studios', icon: '🎬', query: 'Studio' },
    ];

    return (
        <div>
            {/* Hero Section */}
            <section
                className="text-white py-5 border-bottom"
                style={{
                    background:
                        'radial-gradient(circle at top, var(--ss-accent-subtle), transparent 60%), #0b1120',
                    borderColor: 'var(--ss-border)',
                }}
            >
                <div className="container py-4 text-center" style={{ maxWidth: 760 }}>
                    <span className="badge ss-role-badge mb-3 px-3 py-2">
                        Verified Event Spaces Across Kenya
                    </span>
                    <h1 className="display-5 fw-bold mb-3">
                        Find and book the right space for your next event
                    </h1>
                    <p className="lead text-light opacity-75 mb-4">
                        Compare hourly and daily rates, check real-time availability, and pay
                        instantly with M-Pesa.
                    </p>

                    <form
                        onSubmit={handleSearch}
                        className="d-flex flex-column flex-sm-row gap-2 justify-content-center mx-auto"
                        style={{ maxWidth: 580 }}
                    >
                        <input
                            type="search"
                            className="form-control form-control-lg"
                            placeholder="Search by name, category, or location..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                        <button type="submit" className="btn btn-primary btn-lg px-4">
                            Explore
                        </button>
                    </form>

                    <div className="d-flex flex-wrap justify-content-center gap-2 mt-4">
                        {categories.map((cat) => (
                            <Link
                                key={cat.name}
                                to={`/explore?category=${encodeURIComponent(cat.query)}`}
                                className="btn btn-outline-light btn-sm rounded-pill"
                            >
                                {cat.icon} {cat.name}
                            </Link>
                        ))}
                    </div>
                </div>
            </section>

            {/* How It Works */}
            <section
                className="py-5 border-bottom"
                style={{
                    backgroundColor: 'var(--ss-surface-alt)',
                    borderColor: 'var(--ss-border)',
                }}
            >
                <div className="container">
                    <div className="text-center mb-4">
                        <h3 className="fw-bold mb-1">How SpaceShare Works</h3>
                        <p className="text-muted mb-0">
                            From discovery to check-in in three simple steps.
                        </p>
                    </div>
                    <div className="row g-4 text-center">
                        {[
                            [
                                '1',
                                'Discover',
                                'Filter verified halls, studios, and outdoor spaces by location, capacity, and hourly rate.',
                            ],
                            [
                                '2',
                                'Reserve & Pay',
                                'Pick your date and time slot, then confirm instantly via M-Pesa STK Push.',
                            ],
                            [
                                '3',
                                'Host & Enjoy',
                                'Get your PDF receipt emailed immediately and manage your booking from your dashboard.',
                            ],
                        ].map(([step, heading, body]) => (
                            <div className="col-md-4" key={step}>
                                <div className="card h-100 shadow-sm p-3 ss-hover-lift">
                                    <div className="card-body">
                                        <span
                                            className="badge ss-role-badge rounded-circle d-inline-flex align-items-center justify-content-center mb-3 fw-bold"
                                            style={{ width: 40, height: 40, fontSize: '1rem' }}
                                        >
                                            {step}
                                        </span>
                                        <h5 className="fw-bold">{heading}</h5>
                                        <p className="text-muted small mb-0">{body}</p>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Featured Spaces */}
            <section className="py-5">
                <div className="container">
                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
                        <div>
                            <h3 className="fw-bold mb-1">Featured Spaces</h3>
                            <p className="text-muted small mb-0">
                                Popular approved venues ready for booking.
                            </p>
                        </div>
                        <Link to="/explore" className="btn btn-outline-primary btn-sm">
                            View All Spaces →
                        </Link>
                    </div>

                    {loading ? (
                        <div className="text-muted py-4 text-center">Loading featured spaces...</div>
                    ) : featured.length === 0 ? (
                        <div
                            className="border rounded text-muted text-center py-4"
                            style={{
                                backgroundColor: 'var(--ss-surface)',
                                borderColor: 'var(--ss-border)',
                            }}
                        >
                            No featured venues available right now. Check back soon!
                        </div>
                    ) : (
                        <div className="row g-4">
                            {featured.map((v) => {
                                const cover =
                                    v.images?.[0]?.url ||
                                    v.images?.[0] ||
                                    FALLBACK_VENUE_IMG;
                                return (
                                    <div className="col-sm-6 col-md-4" key={v._id}>
                                        <div className="card h-100 shadow-sm ss-hover-lift overflow-hidden">
                                            <img
                                                src={cover}
                                                alt={v.title}
                                                className="card-img-top"
                                                style={{ height: 200, objectFit: 'cover' }}
                                            />
                                            <div className="card-body d-flex flex-column">
                                                <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                                                    <span className="badge ss-role-badge small">
                                                        {v.category}
                                                    </span>
                                                    <span className="small text-muted">
                                                        Up to {v.capacity} guests
                                                    </span>
                                                </div>
                                                <h5 className="card-title fw-bold mb-1">
                                                    {v.title}
                                                </h5>
                                                <p className="text-muted small mb-3">
                                                    {v.location}
                                                </p>
                                                <div className="mt-auto d-flex justify-content-between align-items-center">
                                                    <div className="fw-semibold">
                                                        KES{' '}
                                                        {Number(v.hourlyRate || 0).toLocaleString()}
                                                        <span className="text-muted small fw-normal">
                                                            /hr
                                                        </span>
                                                    </div>
                                                    <Link
                                                        to={`/venues/${v._id}`}
                                                        className="btn btn-outline-primary btn-sm"
                                                    >
                                                        View &amp; Book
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
            </section>

            {/* Host Call to Action */}
            <section
                className="py-5 text-white"
                data-role="host"
                style={{ backgroundColor: 'var(--ss-accent)' }}
            >
                <div className="container d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
                    <div>
                        <h3 className="fw-bold mb-1">Own a venue or studio?</h3>
                        <p className="mb-0 opacity-90">
                            List your space on SpaceShare, manage bookings, block dates, and export
                            earnings reports effortlessly.
                        </p>
                    </div>
                    <div className="d-flex flex-wrap gap-2">
                        {user?.role === 'host' ? (
                            <Link to="/host" className="btn btn-light fw-semibold">
                                Go to Host Dashboard
                            </Link>
                        ) : (
                            <Link to="/register" className="btn btn-light fw-semibold">
                                Become a Host
                            </Link>
                        )}
                        <Link to="/explore" className="btn btn-outline-light">
                            Browse Spaces
                        </Link>
                    </div>
                </div>
            </section>
        </div>
    );
};

export default Home;