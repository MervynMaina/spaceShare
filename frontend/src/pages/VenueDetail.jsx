import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../api/client';
import MediaGallery from '../components/MediaGallery';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import EditVenueModal from './host/EditVenueModal';

const getId = (val) => (typeof val === 'object' ? val?._id : val);

const toMediaUrls = (items = []) =>
    items
        .map((item) => (typeof item === 'string' ? item : item?.url))
        .filter(Boolean);

const computeHours = (startTime, endTime) => {
    if (!startTime || !endTime) return 0;
    const [sh, sm] = startTime.split(':').map(Number);
    const [eh, em] = endTime.split(':').map(Number);
    if ([sh, sm, eh, em].some(Number.isNaN)) return 0;
    const diffMinutes = eh * 60 + em - (sh * 60 + sm);
    return diffMinutes > 0 ? diffMinutes / 60 : 0;
};

const VenueDetail = () => {
    const { id } = useParams();
    const { user } = useAuth();
    const { toast } = useToast();
    const navigate = useNavigate();
    const redirectTimerRef = useRef(null);

    const [venue, setVenue] = useState(null);
    const [loading, setLoading] = useState(true);
    const [notFoundMsg, setNotFoundMsg] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [editingVenue, setEditingVenue] = useState(null);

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
            setNotFoundMsg('');
            try {
                const { data } = await api.get(`/venues/${id}`);
                const loadedVenue = data.venue || data;
                setVenue(loadedVenue);
                if (loadedVenue?.capacity) {
                    setForm((prev) => ({
                        ...prev,
                        guestCount: Math.min(prev.guestCount, loadedVenue.capacity),
                    }));
                }
            } catch (err) {
                const msg = err.response?.data?.message || 'Venue not found';
                setNotFoundMsg(msg);
                toast.error(msg);
            } finally {
                setLoading(false);
            }
        };
        loadVenue();
    }, [id, toast]);

    useEffect(() => {
        return () => {
            if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
        };
    }, []);

    const isOwnListing =
        Boolean(user?._id && venue?.hostId) &&
        String(getId(venue.hostId)) === String(user._id);

    const canManageListing = Boolean(user && (isOwnListing || user.role === 'admin'));

    const cardRole =
        user?.role === 'admin' || user?.role === 'host' ? user.role : 'renter';

    const photoUrls = useMemo(() => {
        const raw = venue?.images?.length ? venue.images : venue?.photos || [];
        return toMediaUrls(raw);
    }, [venue]);

    const videoUrls = useMemo(() => toMediaUrls(venue?.videos || []), [venue]);

    const estimatedHours = useMemo(
        () => computeHours(form.startTime, form.endTime),
        [form.startTime, form.endTime]
    );

    const estimatedSubtotal = useMemo(() => {
        const hourly = Number(venue?.hourlyRate || 0);
        if (!estimatedHours || !hourly) return null;
        return Math.round(estimatedHours * hourly);
    }, [estimatedHours, venue?.hourlyRate]);

    const handleBook = async (e) => {
        e.preventDefault();
        if (!user) {
            navigate('/login');
            return;
        }
        if (isOwnListing) {
            toast.warning('You cannot book your own venue listing.');
            return;
        }
        setSubmitting(true);
        try {
            const { data } = await api.post('/bookings', {
                venueId: id,
                ...form,
                guestCount: Number(form.guestCount),
            });
            toast.success(
                `Slot reserved (${data.booking?.referenceCode || 'OK'}). Redirecting to My Bookings...`
            );
            redirectTimerRef.current = setTimeout(() => navigate('/bookings'), 1200);
        } catch (err) {
            toast.error(
                err.response?.data?.message || 'Could not create booking (check slot conflicts)'
            );
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) return <div className="container py-5 text-muted">Loading venue...</div>;
    if (!venue) {
        return (
            <div className="container py-5">
                <div className="alert alert-danger mb-0">{notFoundMsg || 'Venue not found'}</div>
            </div>
        );
    }

    return (
        <div className="container py-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <Link to="/explore" className="btn btn-link px-0 text-decoration-none">
                    ← Back to Explore
                </Link>
                {canManageListing && (
                    <button
                        type="button"
                        className="btn btn-outline-primary btn-sm"
                        onClick={() => setEditingVenue(venue)}
                    >
                        Edit Listing &amp; Media
                    </button>
                )}
            </div>

            <div className="row g-4 align-items-start">
                <div className="col-lg-7">
                    <div className="mb-3">
                        <MediaGallery
                            photos={photoUrls}
                            videos={videoUrls}
                            title={venue.title}
                        />
                    </div>

                    <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
                        <span className="badge ss-role-badge">{venue.category}</span>
                        {venue.isActive === false && (
                            <span className="badge bg-secondary">Inactive</span>
                        )}
                        {venue.approvalStatus && venue.approvalStatus !== 'approved' && (
                            <span className="badge bg-warning text-dark text-uppercase">
                                {venue.approvalStatus}
                            </span>
                        )}
                    </div>

                    <h2 className="fw-bold">{venue.title}</h2>
                    <p className="text-muted mb-3">{venue.location}</p>

                    <div className="row g-2 mb-4">
                        {[
                            ['Capacity', `${venue.capacity} guests`],
                            ['Hourly', `KES ${Number(venue.hourlyRate || 0).toLocaleString()}`],
                            ['Daily', `KES ${Number(venue.dailyRate || 0).toLocaleString()}`],
                        ].map(([label, val]) => (
                            <div className="col-4" key={label}>
                                <div
                                    className="rounded p-2 text-center border"
                                    style={{
                                        backgroundColor: 'var(--ss-surface-alt)',
                                        borderColor: 'var(--ss-border)',
                                    }}
                                >
                                    <div className="small text-muted">{label}</div>
                                    <div className="fw-semibold small">{val}</div>
                                </div>
                            </div>
                        ))}
                    </div>

                    {venue.description && (
                        <>
                            <h5 className="fw-semibold">About this space</h5>
                            <p className="text-muted">{venue.description}</p>
                        </>
                    )}

                    {venue.rules && (
                        <>
                            <h5 className="fw-semibold mt-3">House rules</h5>
                            <p className="text-muted">{venue.rules}</p>
                        </>
                    )}

                    {venue.amenities?.length > 0 && (
                        <>
                            <h5 className="fw-semibold mt-3">Amenities</h5>
                            <div className="d-flex flex-wrap gap-2">
                                {venue.amenities.map((item, idx) => (
                                    <span key={idx} className="badge ss-role-badge">
                                        {item}
                                    </span>
                                ))}
                            </div>
                        </>
                    )}
                </div>

                <div className="col-lg-5" data-role={cardRole}>
                    <div className="ss-booking-card sticky-top ss-sticky-offset ss-sticky-lg">
                        <div className="ss-booking-card-header d-flex justify-content-between align-items-center">
                            <div>
                                <div className="small text-muted">Booking Summary</div>
                                <h5 className="fw-bold mb-0">Reserve this Venue</h5>
                            </div>
                            <span className="badge ss-role-badge">Instant Hold</span>
                        </div>

                        <div className="card-body p-4">
                            {isOwnListing ? (
                                <div className="alert alert-secondary mb-0">
                                    This is your listing. Manage dates and bookings from the{' '}
                                    <Link to={user?.role === 'admin' ? '/admin' : '/host'}>
                                        {user?.role === 'admin' ? 'Admin Dashboard' : 'Host Dashboard'}
                                    </Link>
                                    .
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

                                    {estimatedSubtotal !== null && (
                                        <div
                                            className="d-flex justify-content-between align-items-center rounded px-3 py-2 mb-3 border small"
                                            style={{
                                                backgroundColor: 'var(--ss-surface-alt)',
                                                borderColor: 'var(--ss-border)',
                                            }}
                                        >
                                            <span className="text-muted">
                                                Est. ({estimatedHours} hr{estimatedHours === 1 ? '' : 's'})
                                            </span>
                                            <span className="fw-semibold">
                                                KES {estimatedSubtotal.toLocaleString()}
                                            </span>
                                        </div>
                                    )}

                                    <button
                                        type="submit"
                                        className="btn btn-primary w-100 ss-booking-submit"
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

            <EditVenueModal
                venue={editingVenue}
                toast={toast}
                onClose={() => setEditingVenue(null)}
                onSaved={(updated) => setVenue(updated)}
            />
        </div>
    );
};

export default VenueDetail;