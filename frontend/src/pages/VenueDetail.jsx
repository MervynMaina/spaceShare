import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

const getId = (val) => (typeof val === 'object' ? val?._id : val);

const VenueDetail = () => {
    const { id } = useParams();
    const { user } = useAuth();
    const navigate = useNavigate();

    const [venue, setVenue] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [bookingMsg, setBookingMsg] = useState('');

    const [form, setForm] = useState({
        bookingDate: '',
        startTime: '09:00',
        endTime: '13:00',
        guestCount: 20,
        notes: '',
    });

    useEffect(() => {
        const loadVenue = async () => {
            setLoading(true);
            try {
                const { data } = await api.get(`/venues/${id}`);
                setVenue(data.venue || data);
            } catch (err) {
                setError(err.response?.data?.message || 'Venue not found');
            } finally {
                setLoading(false);
            }
        };
        loadVenue();
    }, [id]);

    const isOwnListing =
        Boolean(user?._id && venue?.hostId) &&
        String(getId(venue.hostId)) === String(user._id);

    const handleBook = async (e) => {
        e.preventDefault();
        if (!user) {
            navigate('/login');
            return;
        }
        if (isOwnListing) {
            setError('You cannot book your own venue listing.');
            return;
        }
        setSubmitting(true);
        setBookingMsg('');
        setError('');
        try {
            const { data } = await api.post('/bookings', {
                venueId: id,
                ...form,
                guestCount: Number(form.guestCount),
            });
            setBookingMsg(
                `Slot reserved (${data.booking?.referenceCode || 'OK'}). Redirecting to My Bookings...`
            );
            setTimeout(() => navigate('/bookings'), 1200);
        } catch (err) {
            setError(
                err.response?.data?.message || 'Could not create booking (check slot conflicts)'
            );
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) return <div className="container py-5 text-muted">Loading venue...</div>;
    if (!venue) {
        return (
            <div className="container py-5 alert alert-danger">
                {error || 'Venue not found'}
            </div>
        );
    }

    const cover =
        venue.images?.[0]?.url ||
        venue.images?.[0] ||
        'https://via.placeholder.com/900x420?text=SpaceShare+Venue';

    return (
        <div className="container py-4">
            <Link to="/" className="btn btn-link px-0 mb-3 text-decoration-none">
                ← Back to Explore
            </Link>

            <div className="row g-4">
                <div className="col-lg-7">
                    <img
                        src={cover}
                        alt={venue.title}
                        className="img-fluid rounded shadow-sm mb-3 w-100"
                        style={{ maxHeight: 380, objectFit: 'cover' }}
                    />
                    <span className="badge bg-light text-dark border mb-2">{venue.category}</span>
                    <h2 className="fw-bold">{venue.title}</h2>
                    <p className="text-muted mb-3">{venue.location}</p>

                    <div className="row g-2 mb-4">
                        <div className="col-4">
                            <div className="border rounded p-2 text-center bg-light">
                                <div className="small text-muted">Capacity</div>
                                <div className="fw-semibold">{venue.capacity} guests</div>
                            </div>
                        </div>
                        <div className="col-4">
                            <div className="border rounded p-2 text-center bg-light">
                                <div className="small text-muted">Hourly</div>
                                <div className="fw-semibold">
                                    KES {Number(venue.hourlyRate || 0).toLocaleString()}
                                </div>
                            </div>
                        </div>
                        <div className="col-4">
                            <div className="border rounded p-2 text-center bg-light">
                                <div className="small text-muted">Daily</div>
                                <div className="fw-semibold">
                                    KES {Number(venue.dailyRate || 0).toLocaleString()}
                                </div>
                            </div>
                        </div>
                    </div>

                    {venue.description && (
                        <>
                            <h5 className="fw-semibold">About this space</h5>
                            <p className="text-muted">{venue.description}</p>
                        </>
                    )}

                    {venue.amenities?.length > 0 && (
                        <>
                            <h5 className="fw-semibold mt-3">Amenities</h5>
                            <div className="d-flex flex-wrap gap-2">
                                {venue.amenities.map((item, idx) => (
                                    <span key={idx} className="badge bg-secondary-subtle text-dark">
                                        {item}
                                    </span>
                                ))}
                            </div>
                        </>
                    )}
                </div>

                <div className="col-lg-5">
                    <div className="card shadow-sm border-0 sticky-top" style={{ top: '1.5rem' }}>
                        <div className="card-body p-4">
                            <h5 className="fw-bold mb-3">Reserve this Venue</h5>
                            {error && <div className="alert alert-danger py-2">{error}</div>}
                            {bookingMsg && (
                                <div className="alert alert-success py-2">{bookingMsg}</div>
                            )}

                            {isOwnListing ? (
                                <div className="alert alert-secondary mb-0">
                                    This is your listing. Manage dates and bookings from the{' '}
                                    <Link to="/host">Host Dashboard</Link>.
                                </div>
                            ) : (
                                <form onSubmit={handleBook}>
                                    <div className="mb-3">
                                        <label className="form-label small">Date</label>
                                        <input
                                            type="date"
                                            className="form-control"
                                            value={form.bookingDate}
                                            onChange={(e) =>
                                                setForm({ ...form, bookingDate: e.target.value })
                                            }
                                            required
                                        />
                                    </div>
                                    <div className="row g-2 mb-3">
                                        <div className="col">
                                            <label className="form-label small">Start Time</label>
                                            <input
                                                type="time"
                                                className="form-control"
                                                value={form.startTime}
                                                onChange={(e) =>
                                                    setForm({ ...form, startTime: e.target.value })
                                                }
                                                required
                                            />
                                        </div>
                                        <div className="col">
                                            <label className="form-label small">End Time</label>
                                            <input
                                                type="time"
                                                className="form-control"
                                                value={form.endTime}
                                                onChange={(e) =>
                                                    setForm({ ...form, endTime: e.target.value })
                                                }
                                                required
                                            />
                                        </div>
                                    </div>
                                    <div className="mb-3">
                                        <label className="form-label small">Expected Guests</label>
                                        <input
                                            type="number"
                                            min="1"
                                            max={venue.capacity || 5000}
                                            className="form-control"
                                            value={form.guestCount}
                                            onChange={(e) =>
                                                setForm({ ...form, guestCount: e.target.value })
                                            }
                                            required
                                        />
                                    </div>
                                    <div className="mb-3">
                                        <label className="form-label small">
                                            Event Notes (optional)
                                        </label>
                                        <textarea
                                            className="form-control"
                                            rows="2"
                                            placeholder="Setup needs, AV, catering..."
                                            value={form.notes}
                                            onChange={(e) =>
                                                setForm({ ...form, notes: e.target.value })
                                            }
                                        />
                                    </div>
                                    <button
                                        type="submit"
                                        className="btn btn-primary w-100"
                                        disabled={submitting}
                                    >
                                        {submitting
                                            ? 'Reserving slot...'
                                            : user
                                                ? 'Book Slot'
                                                : 'Login to Book'}
                                    </button>
                                </form>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default VenueDetail;