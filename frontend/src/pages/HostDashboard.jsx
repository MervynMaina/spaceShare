import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { downloadFile } from '../utils/download';

const getId = (val) => (typeof val === 'object' ? val?._id : val);
const isVenueApproved = (v) =>
    v.approvalStatus ? v.approvalStatus === 'approved' : Boolean(v.isApproved);

const slugifyName = (val = '') =>
    String(val)
        .normalize('NFKD')
        .replace(/[^\w\s-]/g, '')
        .trim()
        .replace(/[\s_-]+/g, '_')
        .slice(0, 40);

const HostDashboard = () => {
    const { user } = useAuth();
    const [bookings, setBookings] = useState([]);
    const [venues, setVenues] = useState([]);
    const [msg, setMsg] = useState('');
    const [exporting, setExporting] = useState(false);
    const [downloadingId, setDownloadingId] = useState(null);
    const [newVenue, setNewVenue] = useState({
        title: '',
        category: 'Conference Hall',
        location: '',
        capacity: 50,
        hourlyRate: 2500,
        dailyRate: 15000,
    });
    const [blockForm, setBlockForm] = useState({
        venueId: '',
        date: '',
        reason: 'Maintenance',
    });

    const loadData = async () => {
        try {
            const [bRes, vRes] = await Promise.all([
                api.get('/bookings/mine'),
                api.get('/venues'),
            ]);

            const allVenues = vRes.data.venues || vRes.data || [];
            // Always strictly scope /host to listings owned by the current user
            const ownedVenues = allVenues.filter(
                (v) => String(getId(v.hostId)) === String(user?._id)
            );
            const ownedVenueIds = new Set(ownedVenues.map((v) => String(v._id)));

            const allBookings = bRes.data.bookings || [];
            const incomingBookings = allBookings.filter((b) => {
                const bHostId = getId(b.hostId) || getId(b.venueId?.hostId);
                const bVenueId = getId(b.venueId);
                if (bHostId) return String(bHostId) === String(user?._id);
                return ownedVenueIds.has(String(bVenueId));
            });

            setVenues(ownedVenues);
            setBookings(incomingBookings);
        } catch (err) {
            setMsg(err.response?.data?.message || 'Error loading dashboard');
        }
    };

    useEffect(() => {
        if (user?._id) loadData();
    }, [user?._id]);

    const handleCreateVenue = async (e) => {
        e.preventDefault();
        try {
            await api.post('/venues', newVenue);
            setMsg('Venue created (pending admin approval).');
            setNewVenue({
                title: '',
                category: 'Conference Hall',
                location: '',
                capacity: 50,
                hourlyRate: 2500,
                dailyRate: 15000,
            });
            loadData();
        } catch (err) {
            setMsg(err.response?.data?.message || 'Could not create venue');
        }
    };

    const handleBlockDate = async (e) => {
        e.preventDefault();
        if (!blockForm.venueId || !blockForm.date) return;
        try {
            await api.post(`/venues/${blockForm.venueId}/blocked-dates`, {
                date: blockForm.date,
                isFullDay: true,
                reason: blockForm.reason,
            });
            setMsg('Date blocked successfully.');
            setBlockForm({ venueId: '', date: '', reason: 'Maintenance' });
            loadData();
        } catch (err) {
            setMsg(err.response?.data?.message || 'Could not block date');
        }
    };

    const handleExportExcel = async () => {
        setExporting(true);
        try {
            const hostSlug = slugifyName(user?.fullname) || 'Host';
            const suffix = user?._id ? `-${String(user._id).slice(-4)}` : '';
            const today = new Date().toISOString().split('T')[0];
            await downloadFile(
                '/reports/bookings/export',
                `SpaceShare-My_Listings-${hostSlug}${suffix}-${today}.xlsx`,
                { scope: 'mine', label: user?.fullname }
            );
        } catch (err) {
            setMsg(err.response?.data?.message || 'Could not export bookings report');
        } finally {
            setExporting(false);
        }
    };

    const handleReceipt = async (booking) => {
        setDownloadingId(booking._id);
        try {
            await downloadFile(
                `/reports/bookings/${booking._id}/receipt`,
                `SpaceShare-Receipt-${booking.referenceCode}.pdf`
            );
        } catch (err) {
            setMsg(err.response?.data?.message || 'Could not download receipt PDF');
        } finally {
            setDownloadingId(null);
        }
    };

    const totalEarnings = bookings
        .filter((b) => b.status === 'confirmed')
        .reduce((sum, b) => sum + Number(b.amountPaid || 0), 0);

    return (
        <div className="container py-4">
            <h3 className="fw-bold mb-3">Host Dashboard</h3>
            {msg && (
                <div className="alert alert-info alert-dismissible py-2">
                    {msg}
                    <button className="btn-close" onClick={() => setMsg('')} />
                </div>
            )}

            {/* Live Summary Cards */}
            <div className="row g-3 mb-4">
                <div className="col-md-4">
                    <div className="card shadow-sm border-0 bg-primary text-white">
                        <div className="card-body">
                            <div className="small opacity-75">Confirmed Earnings</div>
                            <h3 className="fw-bold mb-0">KES {totalEarnings.toLocaleString()}</h3>
                        </div>
                    </div>
                </div>
                <div className="col-md-4">
                    <div className="card shadow-sm border-0 bg-dark text-white">
                        <div className="card-body">
                            <div className="small opacity-75">Bookings on My Listings</div>
                            <h3 className="fw-bold mb-0">{bookings.length}</h3>
                        </div>
                    </div>
                </div>
                <div className="col-md-4">
                    <div className="card shadow-sm border-0 bg-success text-white">
                        <div className="card-body">
                            <div className="small opacity-75">My Listings</div>
                            <h3 className="fw-bold mb-0">{venues.length}</h3>
                        </div>
                    </div>
                </div>
            </div>

            <div className="row g-4">
                {/* Create Venue */}
                <div className="col-lg-6">
                    <div className="card shadow-sm">
                        <div className="card-body">
                            <h5 className="fw-bold mb-3">Add New Venue</h5>
                            <form onSubmit={handleCreateVenue}>
                                <div className="mb-2">
                                    <input
                                        className="form-control"
                                        placeholder="Venue Title"
                                        value={newVenue.title}
                                        onChange={(e) =>
                                            setNewVenue({ ...newVenue, title: e.target.value })
                                        }
                                        required
                                    />
                                </div>
                                <div className="row g-2 mb-2">
                                    <div className="col">
                                        <input
                                            className="form-control"
                                            placeholder="Category"
                                            value={newVenue.category}
                                            onChange={(e) =>
                                                setNewVenue({
                                                    ...newVenue,
                                                    category: e.target.value,
                                                })
                                            }
                                            required
                                        />
                                    </div>
                                    <div className="col">
                                        <input
                                            className="form-control"
                                            placeholder="Location"
                                            value={newVenue.location}
                                            onChange={(e) =>
                                                setNewVenue({
                                                    ...newVenue,
                                                    location: e.target.value,
                                                })
                                            }
                                            required
                                        />
                                    </div>
                                </div>
                                <div className="row g-2 mb-3">
                                    <div className="col">
                                        <input
                                            type="number"
                                            className="form-control"
                                            placeholder="Capacity"
                                            value={newVenue.capacity}
                                            onChange={(e) =>
                                                setNewVenue({
                                                    ...newVenue,
                                                    capacity: Number(e.target.value),
                                                })
                                            }
                                        />
                                    </div>
                                    <div className="col">
                                        <input
                                            type="number"
                                            className="form-control"
                                            placeholder="Hourly Rate"
                                            value={newVenue.hourlyRate}
                                            onChange={(e) =>
                                                setNewVenue({
                                                    ...newVenue,
                                                    hourlyRate: Number(e.target.value),
                                                })
                                            }
                                        />
                                    </div>
                                    <div className="col">
                                        <input
                                            type="number"
                                            className="form-control"
                                            placeholder="Daily Rate"
                                            value={newVenue.dailyRate}
                                            onChange={(e) =>
                                                setNewVenue({
                                                    ...newVenue,
                                                    dailyRate: Number(e.target.value),
                                                })
                                            }
                                        />
                                    </div>
                                </div>
                                <button className="btn btn-primary w-100">Create Listing</button>
                            </form>
                        </div>
                    </div>
                </div>

                {/* Block Date */}
                <div className="col-lg-6">
                    <div className="card shadow-sm">
                        <div className="card-body">
                            <h5 className="fw-bold mb-3">Block a Date</h5>
                            <form onSubmit={handleBlockDate}>
                                <div className="mb-2">
                                    <select
                                        className="form-select"
                                        value={blockForm.venueId}
                                        onChange={(e) =>
                                            setBlockForm({ ...blockForm, venueId: e.target.value })
                                        }
                                        required
                                    >
                                        <option value="">Select My Venue</option>
                                        {venues.map((v) => (
                                            <option key={v._id} value={v._id}>
                                                {v.title}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="mb-2">
                                    <input
                                        type="date"
                                        className="form-control"
                                        value={blockForm.date}
                                        onChange={(e) =>
                                            setBlockForm({ ...blockForm, date: e.target.value })
                                        }
                                        required
                                    />
                                </div>
                                <div className="mb-3">
                                    <input
                                        className="form-control"
                                        placeholder="Reason (e.g. Maintenance)"
                                        value={blockForm.reason}
                                        onChange={(e) =>
                                            setBlockForm({ ...blockForm, reason: e.target.value })
                                        }
                                    />
                                </div>
                                <button className="btn btn-outline-dark w-100">Block Date</button>
                            </form>
                        </div>
                    </div>
                </div>
            </div>

            {/* My Listings */}
            <div className="mt-4">
                <h5 className="fw-bold mb-3">My Listings ({venues.length})</h5>
                <div className="table-responsive shadow-sm rounded border">
                    <table className="table table-hover align-middle mb-0 bg-white">
                        <thead className="table-light">
                            <tr>
                                <th>Title</th>
                                <th>Category</th>
                                <th>Location</th>
                                <th>Hourly</th>
                                <th>Status</th>
                                <th className="text-end">View</th>
                            </tr>
                        </thead>
                        <tbody>
                            {venues.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="text-center text-muted py-3">
                                        No listings under your account yet.
                                    </td>
                                </tr>
                            ) : (
                                venues.map((v) => {
                                    const approved = isVenueApproved(v);
                                    return (
                                        <tr key={v._id}>
                                            <td className="fw-semibold">{v.title}</td>
                                            <td className="small">{v.category}</td>
                                            <td className="small">{v.location}</td>
                                            <td className="small">
                                                KES {Number(v.hourlyRate || 0).toLocaleString()}
                                            </td>
                                            <td>
                                                <span
                                                    className={`badge bg-${approved
                                                        ? 'success'
                                                        : 'warning text-dark'
                                                        }`}
                                                >
                                                    {approved ? 'Approved' : 'Pending'}
                                                </span>
                                            </td>
                                            <td className="text-end">
                                                <Link
                                                    to={`/venues/${v._id}`}
                                                    className="btn btn-outline-secondary btn-sm"
                                                >
                                                    Open
                                                </Link>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Incoming Bookings */}
            <div className="mt-4">
                <div className="d-flex justify-content-between align-items-center mb-3">
                    <h5 className="fw-bold mb-0">Bookings on My Listings ({bookings.length})</h5>
                    <button
                        className="btn btn-success btn-sm"
                        onClick={handleExportExcel}
                        disabled={exporting || bookings.length === 0}
                    >
                        {exporting ? 'Exporting...' : 'Export Excel'}
                    </button>
                </div>
                <div className="table-responsive shadow-sm rounded border">
                    <table className="table table-hover align-middle mb-0 bg-white">
                        <thead className="table-light">
                            <tr>
                                <th>Ref</th>
                                <th>Venue</th>
                                <th>Renter</th>
                                <th>Date</th>
                                <th>Paid</th>
                                <th>Status</th>
                                <th className="text-end">Receipt</th>
                            </tr>
                        </thead>
                        <tbody>
                            {bookings.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="text-center text-muted py-3">
                                        No bookings on your listings yet.
                                    </td>
                                </tr>
                            ) : (
                                bookings.map((b) => (
                                    <tr key={b._id}>
                                        <td className="small fw-semibold">{b.referenceCode}</td>
                                        <td>{b.venueId?.title || 'Venue'}</td>
                                        <td className="small">{b.renterId?.fullname || 'Renter'}</td>
                                        <td className="small">
                                            {new Date(b.bookingDate).toLocaleDateString()}
                                        </td>
                                        <td className="small">KES {b.amountPaid || 0}</td>
                                        <td>
                                            <span className="badge bg-secondary">{b.status}</span>
                                        </td>
                                        <td className="text-end">
                                            <button
                                                className="btn btn-outline-primary btn-sm"
                                                onClick={() => handleReceipt(b)}
                                                disabled={downloadingId === b._id}
                                            >
                                                {downloadingId === b._id ? 'PDF...' : 'Receipt PDF'}
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default HostDashboard;