import { useEffect, useMemo, useState } from 'react';
import api from '../api/client';
import { downloadCsvFallback, downloadFile } from '../utils/download';

const isVenueApproved = (v) =>
    v.approvalStatus ? v.approvalStatus === 'approved' : Boolean(v.isApproved);

const slugifyName = (val = '') =>
    String(val)
        .normalize('NFKD')
        .replace(/[^\w\s-]/g, '')
        .trim()
        .replace(/[\s_-]+/g, '_')
        .slice(0, 40);

const toLocalDateKey = (value) => {
    if (!value) return '';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const formatDateDDMMYYYY = (value) => {
    if (!value) return '—';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-GB');
};

const formatDateTimeDDMMYYYY = (value) => {
    if (!value) return '—';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '—';
    return `${d.toLocaleDateString('en-GB')} ${d.toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
    })}`;
};

const bookingBadge = (status) => {
    const map = {
        confirmed: 'success',
        pending_payment: 'warning text-dark',
        cancelled: 'danger',
        expired: 'secondary',
    };
    return map[status] || 'secondary';
};

const mapTransactionsToCsvRows = (items) =>
    items.map((t) => ({
        Receipt: t.mpesaReceiptNumber || '',
        BookingRef: t.bookingId?.referenceCode || '',
        Phone: t.phoneNumber || '',
        Amount_KES: Number(t.amount || 0),
        Status: t.status || '',
        Date: formatDateTimeDDMMYYYY(t.createdAt),
    }));

const mapInspectBookingsToCsvRows = (items) =>
    items.map((b) => ({
        Reference: b.referenceCode || '',
        Venue: b.venueId?.title || 'Venue',
        Renter: b.renterId?.fullname || 'Renter',
        Date: formatDateDDMMYYYY(b.bookingDate),
        AmountPaid_KES: Number(b.amountPaid || 0),
        Status: b.status || '',
    }));

const PaginationBar = ({
    page,
    totalPages,
    totalItems,
    pageSize,
    onPageChange,
    onPageSizeChange,
}) => {
    const showingStart = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
    const showingEnd = Math.min(totalItems, page * pageSize);

    return (
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-2 small text-muted">
            <div className="d-flex align-items-center gap-2">
                <span>
                    Showing {showingStart}–{showingEnd} of {totalItems}
                </span>
                <select
                    className="form-select form-select-sm"
                    style={{ width: 'auto' }}
                    aria-label="Rows per page"
                    value={pageSize}
                    onChange={(e) => onPageSizeChange(Number(e.target.value))}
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
                    onClick={() => onPageChange(Math.max(1, page - 1))}
                >
                    Prev
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
                    <button
                        key={num}
                        type="button"
                        className={`btn btn-sm ${num === page ? 'btn-dark' : 'btn-outline-secondary'
                            }`}
                        onClick={() => onPageChange(num)}
                    >
                        {num}
                    </button>
                ))}
                <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    disabled={page >= totalPages}
                    onClick={() => onPageChange(Math.min(totalPages, page + 1))}
                >
                    Next
                </button>
            </div>
        </div>
    );
};

const AdminDashboard = () => {
    const [tab, setTab] = useState('users');
    const [stats, setStats] = useState({
        totalUsers: 0,
        totalVenues: 0,
        pendingVenues: 0,
        totalBookings: 0,
        totalRevenue: 0,
    });
    const [users, setUsers] = useState([]);
    const [venues, setVenues] = useState([]);
    const [transactions, setTransactions] = useState([]);
    const [txFilter, setTxFilter] = useState({ status: '', startDate: '', endDate: '' });
    const [searchQuery, setSearchQuery] = useState('');
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [msg, setMsg] = useState('');
    const [loading, setLoading] = useState(true);
    const [exporting, setExporting] = useState(false);
    const [busyId, setBusyId] = useState(null);

    // Inspect modal state
    const [inspect, setInspect] = useState(null);
    const [inspectBookings, setInspectBookings] = useState([]);
    const [inspectPage, setInspectPage] = useState(1);
    const [inspectPageSize, setInspectPageSize] = useState(5);
    const [inspectLoading, setInspectLoading] = useState(false);
    const [inspectExporting, setInspectExporting] = useState(false);
    const [downloadingId, setDownloadingId] = useState(null);
    const [emailingId, setEmailingId] = useState(null);

    const loadAdminData = async () => {
        setLoading(true);
        try {
            const [sRes, uRes, vRes, tRes] = await Promise.all([
                api.get('/admin/stats'),
                api.get('/admin/users'),
                api.get('/admin/venues'),
                api.get('/admin/transactions'),
            ]);
            setStats(sRes.data.stats || {});
            setUsers(uRes.data.users || []);
            setVenues(vRes.data.venues || []);
            setTransactions(tRes.data.transactions || []);
        } catch (err) {
            setMsg(err.response?.data?.message || 'Failed to load admin data');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadAdminData();
    }, []);

    const handleToggleSuspend = async (id) => {
        setBusyId(id);
        try {
            const { data } = await api.patch(`/admin/users/${id}/suspend`);
            setMsg(data.message);
            loadAdminData();
        } catch (err) {
            setMsg(err.response?.data?.message || 'Could not update user');
        } finally {
            setBusyId(null);
        }
    };

    const handleToggleApprove = async (id) => {
        setBusyId(id);
        try {
            const { data } = await api.patch(`/admin/venues/${id}/approve`);
            setMsg(data.message);
            loadAdminData();
        } catch (err) {
            setMsg(err.response?.data?.message || 'Could not update venue');
        } finally {
            setBusyId(null);
        }
    };

    const handleFilterTransactions = async (e) => {
        e.preventDefault();
        if (
            txFilter.startDate &&
            txFilter.endDate &&
            txFilter.startDate > txFilter.endDate
        ) {
            setMsg('Start date cannot be after end date.');
            return;
        }
        try {
            const params = {};
            if (txFilter.status) params.status = txFilter.status;
            if (txFilter.startDate) params.startDate = txFilter.startDate;
            if (txFilter.endDate) params.endDate = txFilter.endDate;
            const { data } = await api.get('/admin/transactions', { params });
            setTransactions(data.transactions || []);
            setPage(1);
        } catch (err) {
            setMsg(err.response?.data?.message || 'Filter failed');
        }
    };

    const q = searchQuery.trim().toLowerCase();
    const filteredUsers = useMemo(
        () =>
            q
                ? users.filter(
                    (u) =>
                        u.fullname?.toLowerCase().includes(q) ||
                        u.email?.toLowerCase().includes(q) ||
                        u.role?.toLowerCase().includes(q)
                )
                : users,
        [users, q]
    );

    const filteredVenues = useMemo(
        () =>
            q
                ? venues.filter(
                    (v) =>
                        v.title?.toLowerCase().includes(q) ||
                        v.location?.toLowerCase().includes(q) ||
                        v.hostId?.fullname?.toLowerCase().includes(q)
                )
                : venues,
        [venues, q]
    );

    const filteredTransactions = useMemo(
        () =>
            q
                ? transactions.filter(
                    (t) =>
                        t.mpesaReceiptNumber?.toLowerCase().includes(q) ||
                        t.bookingId?.referenceCode?.toLowerCase().includes(q) ||
                        t.phoneNumber?.toLowerCase().includes(q)
                )
                : transactions,
        [transactions, q]
    );

    const handleExportCsv = () => {
        const today = toLocalDateKey(new Date());
        if (tab === 'transactions') {
            downloadCsvFallback(
                mapTransactionsToCsvRows(filteredTransactions),
                `SpaceShare-Transactions-${today}.csv`
            );
            setMsg('Exported transactions CSV.');
            return;
        }
        if (tab === 'venues') {
            downloadCsvFallback(
                filteredVenues.map((v) => ({
                    Title: v.title || '',
                    Host: v.hostId?.fullname || 'Host',
                    Location: v.location || '',
                    Approval: isVenueApproved(v) ? 'Approved' : 'Pending',
                })),
                `SpaceShare-Venues-${today}.csv`
            );
            setMsg('Exported venues CSV.');
            return;
        }
        downloadCsvFallback(
            filteredUsers.map((u) => ({
                Name: u.fullname || '',
                Email: u.email || '',
                Role: u.role || '',
                Status: u.isSuspended ? 'Suspended' : 'Active',
            })),
            `SpaceShare-Users-${today}.csv`
        );
        setMsg('Exported users CSV.');
    };

    const handleExportExcel = async () => {
        if (
            txFilter.startDate &&
            txFilter.endDate &&
            txFilter.startDate > txFilter.endDate
        ) {
            setMsg('Start date cannot be after end date.');
            return;
        }

        setExporting(true);
        const today = toLocalDateKey(new Date());
        try {
            const params = {};
            if (txFilter.startDate) params.startDate = txFilter.startDate;
            if (txFilter.endDate) params.endDate = txFilter.endDate;
            if (txFilter.status) {
                const statusMap = {
                    completed: 'confirmed',
                    pending: 'pending_payment',
                    failed: 'cancelled',
                };
                if (statusMap[txFilter.status]) params.status = statusMap[txFilter.status];
            }
            await downloadFile(
                '/reports/bookings/export',
                `SpaceShare-Platform-${today}.xlsx`,
                params
            );
        } catch (err) {
            downloadCsvFallback(
                mapTransactionsToCsvRows(filteredTransactions),
                `SpaceShare-Transactions-${today}.csv`
            );
            setMsg(
                `${err.response?.data?.message || 'Excel export unavailable'} — downloaded CSV fallback instead.`
            );
        } finally {
            setExporting(false);
        }
    };

    const openInspect = async ({ title, subtitle, params, fileLabel }) => {
        setInspect({ title, subtitle, params, fileLabel });
        setInspectBookings([]);
        setInspectPage(1);
        setInspectLoading(true);
        try {
            const { data } = await api.get('/admin/bookings', { params });
            setInspectBookings(data.bookings || []);
        } catch (err) {
            setMsg(err.response?.data?.message || 'Could not load bookings for inspection');
        } finally {
            setInspectLoading(false);
        }
    };

    const closeInspect = () => {
        setInspect(null);
        setInspectBookings([]);
        setInspectPage(1);
    };

    const handleInspectExport = async () => {
        if (!inspect) return;
        setInspectExporting(true);
        const today = toLocalDateKey(new Date());
        try {
            await downloadFile(
                '/reports/bookings/export',
                `SpaceShare-${inspect.fileLabel}-${today}.xlsx`,
                { ...inspect.params, label: inspect.title }
            );
        } catch (err) {
            downloadCsvFallback(
                mapInspectBookingsToCsvRows(inspectBookings),
                `SpaceShare-${inspect.fileLabel}-${today}.csv`
            );
            setMsg(
                `${err.response?.data?.message || 'Scoped Excel export unavailable'} — downloaded CSV fallback instead.`
            );
        } finally {
            setInspectExporting(false);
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
            const targetEmail = booking.renterId?.email;
            const { data } = await api.post(`/reports/bookings/${booking._id}/receipt/email`, {
                ...(targetEmail ? { email: targetEmail } : {}),
            });
            setMsg(data.message || `Receipt emailed for ${booking.referenceCode}.`);
        } catch (err) {
            setMsg(err.response?.data?.message || 'Could not email receipt');
        } finally {
            setEmailingId(null);
        }
    };

    const activeItems =
        tab === 'users'
            ? filteredUsers
            : tab === 'venues'
                ? filteredVenues
                : filteredTransactions;

    const totalPages = Math.max(1, Math.ceil(activeItems.length / pageSize));

    useEffect(() => {
        setPage(1);
    }, [tab, q, pageSize]);

    useEffect(() => {
        if (page > totalPages) setPage(totalPages);
    }, [page, totalPages]);

    const paginatedUsers = useMemo(() => {
        const start = (page - 1) * pageSize;
        return filteredUsers.slice(start, start + pageSize);
    }, [filteredUsers, page, pageSize]);

    const paginatedVenues = useMemo(() => {
        const start = (page - 1) * pageSize;
        return filteredVenues.slice(start, start + pageSize);
    }, [filteredVenues, page, pageSize]);

    const paginatedTransactions = useMemo(() => {
        const start = (page - 1) * pageSize;
        return filteredTransactions.slice(start, start + pageSize);
    }, [filteredTransactions, page, pageSize]);

    const inspectTotalPages = Math.max(1, Math.ceil(inspectBookings.length / inspectPageSize));

    useEffect(() => {
        if (inspectPage > inspectTotalPages) setInspectPage(inspectTotalPages);
    }, [inspectPage, inspectTotalPages]);

    const paginatedInspectBookings = useMemo(() => {
        const start = (inspectPage - 1) * inspectPageSize;
        return inspectBookings.slice(start, start + inspectPageSize);
    }, [inspectBookings, inspectPage, inspectPageSize]);

    return (
        <div className="container py-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <h3 className="fw-bold mb-0">Admin Dashboard</h3>
                <div className="d-flex gap-2">
                    <button
                        type="button"
                        className="btn btn-outline-success btn-sm"
                        onClick={handleExportCsv}
                        disabled={activeItems.length === 0}
                    >
                        Export CSV
                    </button>
                    <button
                        className="btn btn-success btn-sm"
                        onClick={handleExportExcel}
                        disabled={exporting}
                    >
                        {exporting ? 'Exporting...' : 'Export Excel'}
                    </button>
                    <button className="btn btn-outline-secondary btn-sm" onClick={loadAdminData}>
                        Refresh
                    </button>
                </div>
            </div>

            {msg && (
                <div className="alert alert-info alert-dismissible py-2">
                    {msg}
                    <button className="btn-close" onClick={() => setMsg('')} />
                </div>
            )}

            {/* KPI Cards */}
            <div className="row g-3 mb-4">
                <div className="col-6 col-md-3">
                    <div className="card border-0 shadow-sm bg-dark text-white">
                        <div className="card-body">
                            <div className="small opacity-75">Total Users</div>
                            <h3 className="fw-bold mb-0">{stats.totalUsers}</h3>
                        </div>
                    </div>
                </div>
                <div className="col-6 col-md-3">
                    <div className="card border-0 shadow-sm bg-primary text-white">
                        <div className="card-body">
                            <div className="small opacity-75">Venues (Pending)</div>
                            <h3 className="fw-bold mb-0">
                                {stats.totalVenues}{' '}
                                <span className="fs-6 fw-normal">({stats.pendingVenues})</span>
                            </h3>
                        </div>
                    </div>
                </div>
                <div className="col-6 col-md-3">
                    <div className="card border-0 shadow-sm bg-secondary text-white">
                        <div className="card-body">
                            <div className="small opacity-75">Total Bookings</div>
                            <h3 className="fw-bold mb-0">{stats.totalBookings}</h3>
                        </div>
                    </div>
                </div>
                <div className="col-6 col-md-3">
                    <div className="card border-0 shadow-sm bg-success text-white">
                        <div className="card-body">
                            <div className="small opacity-75">Confirmed Revenue</div>
                            <h3 className="fw-bold mb-0">
                                KES {Number(stats.totalRevenue || 0).toLocaleString()}
                            </h3>
                        </div>
                    </div>
                </div>
            </div>

            {/* Tabs + Search */}
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <ul className="nav nav-tabs mb-0">
                    <li className="nav-item">
                        <button
                            className={`nav-link ${tab === 'users' ? 'active' : ''}`}
                            onClick={() => {
                                setTab('users');
                                setSearchQuery('');
                            }}
                        >
                            Users ({users.length})
                        </button>
                    </li>
                    <li className="nav-item">
                        <button
                            className={`nav-link ${tab === 'venues' ? 'active' : ''}`}
                            onClick={() => {
                                setTab('venues');
                                setSearchQuery('');
                            }}
                        >
                            Venues ({venues.length})
                        </button>
                    </li>
                    <li className="nav-item">
                        <button
                            className={`nav-link ${tab === 'transactions' ? 'active' : ''}`}
                            onClick={() => {
                                setTab('transactions');
                                setSearchQuery('');
                            }}
                        >
                            M-Pesa Transactions ({transactions.length})
                        </button>
                    </li>
                </ul>

                <input
                    type="search"
                    className="form-control form-control-sm"
                    style={{ maxWidth: '280px' }}
                    placeholder={
                        tab === 'users'
                            ? 'Search name, email, role...'
                            : tab === 'venues'
                                ? 'Search venue, host, location...'
                                : 'Search receipt, ref, phone...'
                    }
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />
            </div>

            {loading ? (
                <div className="text-muted py-4">Loading platform data...</div>
            ) : tab === 'users' ? (
                <>
                    <div
                        className="table-responsive shadow-sm rounded border"
                        style={{ maxHeight: '460px', overflowY: 'auto' }}
                    >
                        <table className="table table-hover align-middle mb-0 bg-white">
                            <thead className="table-light sticky-top">
                                <tr>
                                    <th>Name</th>
                                    <th>Email</th>
                                    <th>Role</th>
                                    <th>Status</th>
                                    <th className="text-end">Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {paginatedUsers.length === 0 ? (
                                    <tr>
                                        <td colSpan="5" className="text-center text-muted py-3">
                                            No matching users found.
                                        </td>
                                    </tr>
                                ) : (
                                    paginatedUsers.map((u) => {
                                        const rolePrefix = u.role === 'host' ? 'Host' : 'Renter';
                                        const userSlug = slugifyName(u.fullname) || rolePrefix;
                                        const shortId = String(u._id).slice(-4);
                                        return (
                                            <tr key={u._id}>
                                                <td className="fw-semibold">{u.fullname}</td>
                                                <td className="small">{u.email}</td>
                                                <td>
                                                    <span className="badge bg-secondary text-uppercase">
                                                        {u.role}
                                                    </span>
                                                </td>
                                                <td>
                                                    <span
                                                        className={`badge bg-${u.isSuspended ? 'danger' : 'success'
                                                            }`}
                                                    >
                                                        {u.isSuspended ? 'Suspended' : 'Active'}
                                                    </span>
                                                </td>
                                                <td className="text-end">
                                                    <div className="d-flex justify-content-end gap-2">
                                                        <button
                                                            className="btn btn-outline-primary btn-sm"
                                                            onClick={() =>
                                                                openInspect({
                                                                    title: u.fullname,
                                                                    subtitle: `${u.role.toUpperCase()} · ${u.email}`,
                                                                    params:
                                                                        u.role === 'host'
                                                                            ? { hostId: u._id }
                                                                            : { renterId: u._id },
                                                                    fileLabel: `${rolePrefix}-${userSlug}-${shortId}`,
                                                                })
                                                            }
                                                        >
                                                            Inspect
                                                        </button>
                                                        {u.role !== 'admin' && (
                                                            <button
                                                                className={`btn btn-sm ${u.isSuspended
                                                                        ? 'btn-outline-success'
                                                                        : 'btn-outline-danger'
                                                                    }`}
                                                                onClick={() => handleToggleSuspend(u._id)}
                                                                disabled={busyId === u._id}
                                                            >
                                                                {busyId === u._id
                                                                    ? '...'
                                                                    : u.isSuspended
                                                                        ? 'Reactivate'
                                                                        : 'Suspend'}
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                    <PaginationBar
                        page={page}
                        totalPages={totalPages}
                        totalItems={filteredUsers.length}
                        pageSize={pageSize}
                        onPageChange={setPage}
                        onPageSizeChange={setPageSize}
                    />
                </>
            ) : tab === 'venues' ? (
                <>
                    <div
                        className="table-responsive shadow-sm rounded border"
                        style={{ maxHeight: '460px', overflowY: 'auto' }}
                    >
                        <table className="table table-hover align-middle mb-0 bg-white">
                            <thead className="table-light sticky-top">
                                <tr>
                                    <th>Title</th>
                                    <th>Host</th>
                                    <th>Location</th>
                                    <th>Approval</th>
                                    <th className="text-end">Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {paginatedVenues.length === 0 ? (
                                    <tr>
                                        <td colSpan="5" className="text-center text-muted py-3">
                                            No matching venues found.
                                        </td>
                                    </tr>
                                ) : (
                                    paginatedVenues.map((v) => {
                                        const approved = isVenueApproved(v);
                                        const venueSlug = slugifyName(v.title) || 'Venue';
                                        const shortId = String(v._id).slice(-4);
                                        return (
                                            <tr key={v._id}>
                                                <td className="fw-semibold">{v.title}</td>
                                                <td className="small">
                                                    {v.hostId?.fullname || 'Host'}
                                                </td>
                                                <td className="small">{v.location}</td>
                                                <td>
                                                    <span
                                                        className={`badge bg-${approved ? 'success' : 'warning text-dark'
                                                            }`}
                                                    >
                                                        {approved ? 'Approved' : 'Pending'}
                                                    </span>
                                                </td>
                                                <td className="text-end">
                                                    <div className="d-flex justify-content-end gap-2">
                                                        <button
                                                            className="btn btn-outline-primary btn-sm"
                                                            onClick={() =>
                                                                openInspect({
                                                                    title: v.title,
                                                                    subtitle: `Host: ${v.hostId?.fullname || 'N/A'} · ${v.location}`,
                                                                    params: { venueId: v._id },
                                                                    fileLabel: `Venue-${venueSlug}-${shortId}`,
                                                                })
                                                            }
                                                        >
                                                            Inspect
                                                        </button>
                                                        <button
                                                            className={`btn btn-sm ${approved
                                                                    ? 'btn-outline-warning'
                                                                    : 'btn-outline-success'
                                                                }`}
                                                            onClick={() => handleToggleApprove(v._id)}
                                                            disabled={busyId === v._id}
                                                        >
                                                            {busyId === v._id
                                                                ? '...'
                                                                : approved
                                                                    ? 'Unapprove'
                                                                    : 'Approve'}
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                    <PaginationBar
                        page={page}
                        totalPages={totalPages}
                        totalItems={filteredVenues.length}
                        pageSize={pageSize}
                        onPageChange={setPage}
                        onPageSizeChange={setPageSize}
                    />
                </>
            ) : (
                <>
                    <form onSubmit={handleFilterTransactions} className="row g-2 mb-3">
                        <div className="col-md-3">
                            <select
                                className="form-select form-select-sm"
                                value={txFilter.status}
                                onChange={(e) =>
                                    setTxFilter({ ...txFilter, status: e.target.value })
                                }
                            >
                                <option value="">All Statuses</option>
                                <option value="completed">Completed</option>
                                <option value="pending">Pending</option>
                                <option value="failed">Failed</option>
                            </select>
                        </div>
                        <div className="col-md-3">
                            <input
                                type="date"
                                className="form-control form-control-sm"
                                value={txFilter.startDate}
                                onChange={(e) =>
                                    setTxFilter({ ...txFilter, startDate: e.target.value })
                                }
                            />
                        </div>
                        <div className="col-md-3">
                            <input
                                type="date"
                                className="form-control form-control-sm"
                                value={txFilter.endDate}
                                onChange={(e) =>
                                    setTxFilter({ ...txFilter, endDate: e.target.value })
                                }
                            />
                        </div>
                        <div className="col-md-3">
                            <button className="btn btn-primary btn-sm w-100">Apply Filter</button>
                        </div>
                    </form>

                    <div
                        className="table-responsive shadow-sm rounded border"
                        style={{ maxHeight: '460px', overflowY: 'auto' }}
                    >
                        <table className="table table-hover align-middle mb-0 bg-white">
                            <thead className="table-light sticky-top">
                                <tr>
                                    <th>Receipt</th>
                                    <th>Booking Ref</th>
                                    <th>Phone</th>
                                    <th>Amount</th>
                                    <th>Status</th>
                                    <th>Date</th>
                                </tr>
                            </thead>
                            <tbody>
                                {paginatedTransactions.length === 0 ? (
                                    <tr>
                                        <td colSpan="6" className="text-center text-muted py-3">
                                            No matching transactions found.
                                        </td>
                                    </tr>
                                ) : (
                                    paginatedTransactions.map((t) => (
                                        <tr key={t._id}>
                                            <td className="small fw-semibold">
                                                {t.mpesaReceiptNumber || '—'}
                                            </td>
                                            <td className="small">
                                                {t.bookingId?.referenceCode || '—'}
                                            </td>
                                            <td className="small">{t.phoneNumber || '—'}</td>
                                            <td className="small">KES {t.amount || 0}</td>
                                            <td>
                                                <span
                                                    className={`badge bg-${t.status === 'completed'
                                                            ? 'success'
                                                            : t.status === 'failed'
                                                                ? 'danger'
                                                                : 'warning text-dark'
                                                        }`}
                                                >
                                                    {t.status}
                                                </span>
                                            </td>
                                            <td className="small">
                                                {formatDateTimeDDMMYYYY(t.createdAt)}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                    <PaginationBar
                        page={page}
                        totalPages={totalPages}
                        totalItems={filteredTransactions.length}
                        pageSize={pageSize}
                        onPageChange={setPage}
                        onPageSizeChange={setPageSize}
                    />
                </>
            )}

            {/* Inspect Drill-Down Modal */}
            {inspect && (
                <div
                    className="modal show d-block"
                    tabIndex="-1"
                    style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
                    onClick={closeInspect}
                >
                    <div
                        className="modal-dialog modal-lg modal-dialog-scrollable"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="modal-content">
                            <div className="modal-header">
                                <div>
                                    <h5 className="modal-title fw-bold mb-0">{inspect.title}</h5>
                                    <div className="small text-muted">{inspect.subtitle}</div>
                                </div>
                                <button
                                    type="button"
                                    className="btn-close"
                                    onClick={closeInspect}
                                />
                            </div>
                            <div className="modal-body">
                                {inspectLoading ? (
                                    <div className="text-muted py-3">Loading bookings...</div>
                                ) : inspectBookings.length === 0 ? (
                                    <div className="alert alert-light border text-muted mb-0">
                                        No bookings found for this record.
                                    </div>
                                ) : (
                                    <>
                                        <div
                                            className="table-responsive"
                                            style={{ maxHeight: '340px', overflowY: 'auto' }}
                                        >
                                            <table className="table table-sm table-hover align-middle mb-0">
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
                                                    {paginatedInspectBookings.map((b) => (
                                                        <tr key={b._id}>
                                                            <td className="small fw-semibold">
                                                                {b.referenceCode}
                                                            </td>
                                                            <td className="small">
                                                                {b.venueId?.title || 'Venue'}
                                                            </td>
                                                            <td className="small">
                                                                {b.renterId?.fullname || 'Renter'}
                                                            </td>
                                                            <td className="small">
                                                                {formatDateDDMMYYYY(b.bookingDate)}
                                                            </td>
                                                            <td className="small">
                                                                KES {b.amountPaid || 0}
                                                            </td>
                                                            <td>
                                                                <span
                                                                    className={`badge bg-${bookingBadge(
                                                                        b.status
                                                                    )}`}
                                                                >
                                                                    {b.status.replace('_', ' ')}
                                                                </span>
                                                            </td>
                                                            <td className="text-end">
                                                                <div className="d-flex justify-content-end gap-1">
                                                                    <button
                                                                        className="btn btn-outline-primary btn-sm py-0 px-2"
                                                                        onClick={() => handleReceipt(b)}
                                                                        disabled={
                                                                            downloadingId === b._id
                                                                        }
                                                                    >
                                                                        {downloadingId === b._id
                                                                            ? '...'
                                                                            : 'PDF'}
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        className="btn btn-outline-secondary btn-sm py-0 px-2"
                                                                        onClick={() =>
                                                                            handleEmailReceipt(b)
                                                                        }
                                                                        disabled={emailingId === b._id}
                                                                    >
                                                                        {emailingId === b._id
                                                                            ? '...'
                                                                            : 'Email'}
                                                                    </button>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                        <PaginationBar
                                            page={inspectPage}
                                            totalPages={inspectTotalPages}
                                            totalItems={inspectBookings.length}
                                            pageSize={inspectPageSize}
                                            onPageChange={setInspectPage}
                                            onPageSizeChange={(size) => {
                                                setInspectPageSize(size);
                                                setInspectPage(1);
                                            }}
                                        />
                                    </>
                                )}
                            </div>
                            <div className="modal-footer">
                                <button
                                    type="button"
                                    className="btn btn-outline-success btn-sm"
                                    onClick={() =>
                                        downloadCsvFallback(
                                            mapInspectBookingsToCsvRows(inspectBookings),
                                            `SpaceShare-${inspect.fileLabel}-${toLocalDateKey(
                                                new Date()
                                            )}.csv`
                                        )
                                    }
                                    disabled={inspectBookings.length === 0}
                                >
                                    Export CSV
                                </button>
                                <button
                                    className="btn btn-success btn-sm"
                                    onClick={handleInspectExport}
                                    disabled={inspectExporting || inspectBookings.length === 0}
                                >
                                    {inspectExporting
                                        ? 'Exporting...'
                                        : 'Download Scoped Report (.xlsx)'}
                                </button>
                                <button
                                    className="btn btn-secondary btn-sm"
                                    onClick={closeInspect}
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminDashboard;