import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { downloadCsvFallback, downloadFile } from '../utils/download';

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

const formatDateDDMMYYYY = (value) => {
    if (!value) return '';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-GB');
};

const toLocalDateKey = (value) => {
    if (!value) return '';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const mapBookingsToCsvRows = (items) =>
    items.map((b) => ({
        Reference: b.referenceCode || '',
        Venue: b.venueId?.title || 'Venue',
        Renter: b.renterId?.fullname || 'Renter',
        Date: formatDateDDMMYYYY(b.bookingDate),
        AmountPaid_KES: Number(b.amountPaid || 0),
        Status: b.status || '',
    }));

const HostDashboard = () => {
    const { user } = useAuth();
    const [bookings, setBookings] = useState([]);
    const [venues, setVenues] = useState([]);
    const [msg, setMsg] = useState('');
    const [exportRange, setExportRange] = useState({ startDate: '', endDate: '' });
    const [exporting, setExporting] = useState(false);
    const [downloadingId, setDownloadingId] = useState(null);
    const [emailingId, setEmailingId] = useState(null);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(5);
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

    const filteredBookings = useMemo(() => {
        return bookings.filter((b) => {
            const key = toLocalDateKey(b.bookingDate);
            if (!key) return true;
            if (exportRange.startDate && key < exportRange.startDate) return false;
            if (exportRange.endDate && key > exportRange.endDate) return false;
            return true;
        });
    }, [bookings, exportRange.startDate, exportRange.endDate]);

    const totalPages = Math.max(1, Math.ceil(filteredBookings.length / pageSize));

    useEffect(() => {
        setPage(1);
    }, [exportRange.startDate, exportRange.endDate, pageSize]);

    useEffect(() => {
        if (page > totalPages) setPage(totalPages);
    }, [page, totalPages]);

    const paginatedBookings = useMemo(() => {
        const start = (page - 1) * pageSize;
        return filteredBookings.slice(start, start + pageSize);
    }, [filteredBookings, page, pageSize]);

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

    const buildHostExportName = (ext) => {
        const hostSlug = slugifyName(user?.fullname) || 'Host';
        const suffix = user?._id ? `-${String(user._id).slice(-4)}` : '';
        const rangePart =
            exportRange.startDate || exportRange.endDate
                ? `_${exportRange.startDate || 'start'}_to_${exportRange.endDate || 'end'}`
                : '';
        const today = toLocalDateKey(new Date());
        return `SpaceShare-My_Listings-${hostSlug}${suffix}${rangePart}-${today}.${ext}`;
    };

    const handleExportCsv = () => {
        if (filteredBookings.length === 0) return;
        downloadCsvFallback(mapBookingsToCsvRows(filteredBookings), buildHostExportName('csv'));
        setMsg('Exported bookings CSV.');
    };

    const handleExportExcel = async () => {
        if (
            exportRange.startDate &&
            exportRange.endDate &&
            exportRange.startDate > exportRange.endDate
        ) {
            setMsg('Start date cannot be after end date.');
            return;
        }

        setExporting(true);
        try {
            const params = { scope: 'mine', label: user?.fullname };
            if (exportRange.startDate) params.startDate = exportRange.startDate;
            if (exportRange.endDate) params.endDate = exportRange.endDate;

            await downloadFile(
                '/reports/bookings/export',
                buildHostExportName('xlsx'),
                params
            );
        } catch (err) {
            downloadCsvFallback(mapBookingsToCsvRows(filteredBookings), buildHostExportName('csv'));
            setMsg(
                `${err.response?.data?.message || 'Excel export unavailable'} — downloaded CSV fallback instead.`
            );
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

    const handleEmailReceipt = async (booking) => {
        setEmailingId(booking._id);
        try {
            const targetEmail = booking.renterId?.email || user?.email;
            const { data } = await api.post(`/reports/bookings/${booking._id}/receipt/email`, {
                email: targetEmail,
            });
            setMsg(data.message || `Receipt emailed for ${booking.referenceCode}.`);
        } catch (err) {
            setMsg(err.response?.data?.message || 'Could not email receipt');
        } finally {
            setEmailingId(null);
        }
    };

    const totalEarnings = bookings
        .filter((b) => b.status === 'confirmed')
        .reduce((sum, b) => sum + Number(b.amountPaid || 0), 0);

    const hasRange = Boolean(exportRange.startDate || exportRange.endDate);
    const showingStart = filteredBookings.length === 0 ? 0 : (page - 1) * pageSize + 1;
    const showingEnd = Math.min(filteredBookings.length, page * pageSize);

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
                <div
                    className="table-responsive shadow-sm rounded border"
                    style={{ maxHeight: '320px', overflowY: 'auto' }}
                >
                    <table className="table table-hover align-middle mb-0 bg-white">
                        <thead className="table-light sticky-top">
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
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                    <div>
                        <h5 className="fw-bold mb-0">
                            Bookings on My Listings ({filteredBookings.length}
                            {hasRange ? ` of ${bookings.length}` : ''})
                        </h5>
                        {hasRange && (
                            <div className="small text-muted">
                                Range: {formatDateDDMMYYYY(exportRange.startDate) || 'start'} –{' '}
                                {formatDateDDMMYYYY(exportRange.endDate) || 'end'}
                            </div>
                        )}
                    </div>
                    <div className="d-flex flex-wrap align-items-center gap-2">
                        <input
                            type="date"
                            className="form-control form-control-sm"
                            style={{ width: 'auto' }}
                            aria-label="Export start date"
                            value={exportRange.startDate}
                            onChange={(e) =>
                                setExportRange((prev) => ({ ...prev, startDate: e.target.value }))
                            }
                        />
                        <input
                            type="date"
                            className="form-control form-control-sm"
                            style={{ width: 'auto' }}
                            aria-label="Export end date"
                            value={exportRange.endDate}
                            onChange={(e) =>
                                setExportRange((prev) => ({ ...prev, endDate: e.target.value }))
                            }
                        />
                        {hasRange && (
                            <button
                                type="button"
                                className="btn btn-outline-secondary btn-sm"
                                onClick={() => setExportRange({ startDate: '', endDate: '' })}
                            >
                                Clear
                            </button>
                        )}
                        <button
                            type="button"
                            className="btn btn-outline-success btn-sm"
                            onClick={handleExportCsv}
                            disabled={filteredBookings.length === 0}
                        >
                            Export CSV
                        </button>
                        <button
                            className="btn btn-success btn-sm"
                            onClick={handleExportExcel}
                            disabled={exporting || filteredBookings.length === 0}
                        >
                            {exporting ? 'Exporting...' : 'Export Excel'}
                        </button>
                    </div>
                </div>

                <div
                    className="table-responsive shadow-sm rounded border"
                    style={{ maxHeight: '420px', overflowY: 'auto' }}
                >
                    <table className="table table-hover align-middle mb-0 bg-white">
                        <thead className="table-light sticky-top">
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
                            {paginatedBookings.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="text-center text-muted py-3">
                                        {hasRange
                                            ? 'No bookings in the selected date range.'
                                            : 'No bookings on your listings yet.'}
                                    </td>
                                </tr>
                            ) : (
                                paginatedBookings.map((b) => (
                                    <tr key={b._id}>
                                        <td className="small fw-semibold">{b.referenceCode}</td>
                                        <td>{b.venueId?.title || 'Venue'}</td>
                                        <td className="small">{b.renterId?.fullname || 'Renter'}</td>
                                        <td className="small">
                                            {formatDateDDMMYYYY(b.bookingDate)}
                                        </td>
                                        <td className="small">KES {b.amountPaid || 0}</td>
                                        <td>
                                            <span className="badge bg-secondary">{b.status}</span>
                                        </td>
                                        <td className="text-end">
                                            <div className="d-flex justify-content-end flex-wrap gap-2">
                                                <button
                                                    className="btn btn-outline-primary btn-sm"
                                                    onClick={() => handleReceipt(b)}
                                                    disabled={downloadingId === b._id}
                                                >
                                                    {downloadingId === b._id
                                                        ? 'PDF...'
                                                        : 'Receipt PDF'}
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn btn-outline-secondary btn-sm"
                                                    onClick={() => handleEmailReceipt(b)}
                                                    disabled={emailingId === b._id}
                                                >
                                                    {emailingId === b._id
                                                        ? 'Sending...'
                                                        : 'Email Receipt'}
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination Bar */}
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-2 small text-muted">
                    <div className="d-flex align-items-center gap-2">
                        <span>
                            Showing {showingStart}–{showingEnd} of {filteredBookings.length}
                        </span>
                        <select
                            className="form-select form-select-sm"
                            style={{ width: 'auto' }}
                            aria-label="Rows per page"
                            value={pageSize}
                            onChange={(e) => setPageSize(Number(e.target.value))}
                        >
                            <option value={5}>5 / page</option>
                            <option value={10}>10 / page</option>
                            <option value={25}>25 / page</option>
                        </select>
                    </div>

                    <div className="d-flex align-items-center gap-1">
                        <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm"
                            disabled={page <= 1}
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                        >
                            Prev
                        </button>
                        {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
                            <button
                                key={num}
                                type="button"
                                className={`btn btn-sm ${num === page ? 'btn-dark' : 'btn-outline-secondary'
                                    }`}
                                onClick={() => setPage(num)}
                            >
                                {num}
                            </button>
                        ))}
                        <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm"
                            disabled={page >= totalPages}
                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        >
                            Next
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default HostDashboard;