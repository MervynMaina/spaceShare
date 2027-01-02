import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../../api/client';
import { useToast } from '../../context/ToastContext';
import AdminLayout from '../../layout/AdminLayout';
import { downloadCsvFallback, downloadFile } from '../../utils/download';
import { formatDateDDMMYYYY, formatDateTimeDDMMYYYY, toLocalDateKey } from '../../utils/formatters';
import EditVenueModal from '../host/EditVenueModal';
import InspectModal from './InspectModal';
import TransactionsTab from './TransactionsTab';
import UsersTab from './UsersTab';
import VenuesTab from './VenuesTab';

const isVenueApproved = (v) =>
    v.approvalStatus ? v.approvalStatus === 'approved' : Boolean(v.isApproved);

const mapTransactionsToCsvRows = (items) =>
    items.map((t) => ({
        Receipt: t.mpesaReceiptNumber || '',
        BookingRef: t.bookingId?.referenceCode || '',
        Phone: t.phoneNumber || '',
        Amount_KES: Number(t.amount || 0),
        Status: t.status || '',
        Date: formatDateTimeDDMMYYYY(t.createdAt, ''),
    }));

const mapInspectBookingsToCsvRows = (items) =>
    items.map((b) => ({
        Reference: b.referenceCode || '',
        Venue: b.venueId?.title || 'Venue',
        Renter: b.renterId?.fullname || 'Renter',
        Date: formatDateDDMMYYYY(b.bookingDate, ''),
        Total_KES: Number(b.totalAmount || 0),
        AmountPaid_KES: Number(b.amountPaid || 0),
        Status: b.status || '',
    }));

const AdminDashboard = () => {
    const { toast, confirm } = useToast();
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
    const [loading, setLoading] = useState(true);
    const [exporting, setExporting] = useState(false);
    const [busyId, setBusyId] = useState(null);

    const [editingVenue, setEditingVenue] = useState(null);
    const [inspect, setInspect] = useState(null);
    const [inspectBookings, setInspectBookings] = useState([]);
    const [inspectLoading, setInspectLoading] = useState(false);
    const [inspectExporting, setInspectExporting] = useState(false);
    const [downloadingId, setDownloadingId] = useState(null);
    const [emailingId, setEmailingId] = useState(null);

    const loadAdminData = useCallback(async () => {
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
            toast.error(err.response?.data?.message || 'Failed to load admin data');
        } finally {
            setLoading(false);
        }
    }, [toast]);

    useEffect(() => {
        loadAdminData();
    }, [loadAdminData]);

    const closeInspect = useCallback(() => {
        setInspect(null);
        setInspectBookings([]);
    }, []);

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
    const txLedgerTotal = useMemo(
        () => filteredTransactions.reduce((sum, t) => sum + Number(t.amount || 0), 0),
        [filteredTransactions]
    );

    const handleToggleSuspend = async (userRow) => {
        const nextAction = userRow.isSuspended ? 'Reactivate' : 'Suspend';
        const accepted = await confirm({
            title: `${nextAction} User`,
            message: `${nextAction} ${userRow.fullname} (${userRow.email})?`,
            confirmText: nextAction,
            variant: userRow.isSuspended ? 'success' : 'danger',
        });
        if (!accepted) return;

        setBusyId(userRow._id);
        try {
            const { data } = await api.patch(`/admin/users/${userRow._id}/suspend`);
            toast.success(data.message || `User ${nextAction.toLowerCase()}d.`);
            loadAdminData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Could not update user');
        } finally {
            setBusyId(null);
        }
    };

    const handleToggleApprove = async (venueRow) => {
        const approved = isVenueApproved(venueRow);
        const nextAction = approved ? 'Unapprove' : 'Approve';
        const accepted = await confirm({
            title: `${nextAction} Venue`,
            message: `${nextAction} "${venueRow.title}"?`,
            confirmText: nextAction,
            variant: approved ? 'warning' : 'success',
        });
        if (!accepted) return;

        setBusyId(venueRow._id);
        try {
            const { data } = await api.patch(`/admin/venues/${venueRow._id}/approve`);
            toast.success(data.message || `Venue ${nextAction.toLowerCase()}d.`);
            loadAdminData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Could not update venue');
        } finally {
            setBusyId(null);
        }
    };

    const handleFilterTransactions = async (e) => {
        e.preventDefault();
        if (txFilter.startDate && txFilter.endDate && txFilter.startDate > txFilter.endDate) {
            toast.warning('Start date cannot be after end date.');
            return;
        }
        try {
            const params = {};
            if (txFilter.status) params.status = txFilter.status;
            if (txFilter.startDate) params.startDate = txFilter.startDate;
            if (txFilter.endDate) params.endDate = txFilter.endDate;
            const { data } = await api.get('/admin/transactions', { params });
            setTransactions(data.transactions || []);
            toast.info('Transactions filter updated.');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Filter failed');
        }
    };

    const activeItems =
        tab === 'users' ? filteredUsers : tab === 'venues' ? filteredVenues : filteredTransactions;

    const handleExportCsv = () => {
        if (activeItems.length === 0) return;
        const today = toLocalDateKey(new Date());
        if (tab === 'transactions') {
            downloadCsvFallback(
                mapTransactionsToCsvRows(filteredTransactions),
                `SpaceShare-Transactions-${today}.csv`
            );
        } else if (tab === 'venues') {
            downloadCsvFallback(
                filteredVenues.map((v) => ({
                    Title: v.title || '',
                    Host: v.hostId?.fullname || 'Host',
                    Location: v.location || '',
                    Approval: isVenueApproved(v) ? 'Approved' : 'Pending',
                })),
                `SpaceShare-Venues-${today}.csv`
            );
        } else {
            downloadCsvFallback(
                filteredUsers.map((u) => ({
                    Name: u.fullname || '',
                    Email: u.email || '',
                    Role: u.role || '',
                    Status: u.isSuspended ? 'Suspended' : 'Active',
                })),
                `SpaceShare-Users-${today}.csv`
            );
        }
        toast.success(`Exported ${tab} CSV.`);
    };

    const handleExportExcel = async () => {
        if (txFilter.startDate && txFilter.endDate && txFilter.startDate > txFilter.endDate) {
            toast.warning('Start date cannot be after end date.');
            return;
        }
        setExporting(true);
        const today = toLocalDateKey(new Date());
        try {
            const params = {};
            if (txFilter.startDate) params.startDate = txFilter.startDate;
            if (txFilter.endDate) params.endDate = txFilter.endDate;
            const statusMap = {
                completed: 'confirmed',
                pending: 'pending_payment',
                failed: 'cancelled',
            };
            if (txFilter.status && statusMap[txFilter.status]) {
                params.status = statusMap[txFilter.status];
            }
            await downloadFile('/reports/bookings/export', `SpaceShare-Platform-${today}.xlsx`, params);
            toast.success('Exported platform Excel report.');
        } catch (err) {
            if (filteredTransactions.length > 0) {
                downloadCsvFallback(
                    mapTransactionsToCsvRows(filteredTransactions),
                    `SpaceShare-Transactions-${today}.csv`
                );
            }
            toast.warning(
                `${err.response?.data?.message || 'Excel export unavailable'} — downloaded CSV fallback instead.`
            );
        } finally {
            setExporting(false);
        }
    };

    const openInspect = async ({ title, subtitle, params, fileLabel }) => {
        setInspect({ title, subtitle, params, fileLabel });
        setInspectBookings([]);
        setInspectLoading(true);
        try {
            const { data } = await api.get('/admin/bookings', { params });
            setInspectBookings(data.bookings || []);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Could not load bookings for inspection');
        } finally {
            setInspectLoading(false);
        }
    };

    const handleInspectCsvExport = () => {
        if (!inspect || inspectBookings.length === 0) return;
        downloadCsvFallback(
            mapInspectBookingsToCsvRows(inspectBookings),
            `SpaceShare-${inspect.fileLabel}-${toLocalDateKey(new Date())}.csv`
        );
        toast.success(`Exported ${inspect.title} CSV.`);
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
            toast.success(`Downloaded scoped report for ${inspect.title}.`);
        } catch (err) {
            if (inspectBookings.length > 0) {
                downloadCsvFallback(
                    mapInspectBookingsToCsvRows(inspectBookings),
                    `SpaceShare-${inspect.fileLabel}-${today}.csv`
                );
            }
            toast.warning(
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
            toast.success(`Downloaded receipt for ${booking.referenceCode}.`);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Could not download receipt PDF');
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
            toast.success(data.message || `Receipt emailed for ${booking.referenceCode}.`);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Could not email receipt');
        } finally {
            setEmailingId(null);
        }
    };

    const kpis = (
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
    );

    const tabs = (
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <ul className="nav nav-tabs mb-0">
                {[
                    ['users', `Users (${users.length})`],
                    ['venues', `Venues (${venues.length})`],
                    ['transactions', `M-Pesa Transactions (${transactions.length})`],
                ].map(([key, label]) => (
                    <li className="nav-item" key={key}>
                        <button
                            type="button"
                            className={`nav-link ${tab === key ? 'active' : ''}`}
                            onClick={() => {
                                setTab(key);
                                setSearchQuery('');
                            }}
                        >
                            {label}
                        </button>
                    </li>
                ))}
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
    );

    return (
        <AdminLayout
            txLedgerTotal={txLedgerTotal}
            showTxLedger={tab === 'transactions'}
            kpis={kpis}
            tabs={tabs}
            actions={
                <>
                    <button
                        type="button"
                        className="btn btn-outline-success btn-sm"
                        onClick={handleExportCsv}
                        disabled={activeItems.length === 0}
                    >
                        Export CSV
                    </button>
                    <button
                        type="button"
                        className="btn btn-success btn-sm"
                        onClick={handleExportExcel}
                        disabled={exporting}
                    >
                        {exporting ? 'Exporting...' : 'Export Excel'}
                    </button>
                    <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        onClick={loadAdminData}
                    >
                        Refresh
                    </button>
                </>
            }
        >
            {loading ? (
                <div className="text-muted py-4">Loading platform data...</div>
            ) : tab === 'users' ? (
                <UsersTab
                    users={filteredUsers}
                    searchQuery={searchQuery}
                    busyId={busyId}
                    onInspect={openInspect}
                    onToggleSuspend={handleToggleSuspend}
                />
            ) : tab === 'venues' ? (
                <VenuesTab
                    venues={filteredVenues}
                    searchQuery={searchQuery}
                    busyId={busyId}
                    onInspect={openInspect}
                    onEdit={setEditingVenue}
                    onToggleApprove={handleToggleApprove}
                />
            ) : (
                <TransactionsTab
                    transactions={filteredTransactions}
                    searchQuery={searchQuery}
                    txFilter={txFilter}
                    onFilterChange={setTxFilter}
                    onApplyFilter={handleFilterTransactions}
                />
            )}

            <InspectModal
                inspect={inspect}
                bookings={inspectBookings}
                loading={inspectLoading}
                exporting={inspectExporting}
                downloadingId={downloadingId}
                emailingId={emailingId}
                onClose={closeInspect}
                onExportCsv={handleInspectCsvExport}
                onExportExcel={handleInspectExport}
                onDownloadReceipt={handleReceipt}
                onEmailReceipt={handleEmailReceipt}
            />

            <EditVenueModal
                venue={editingVenue}
                toast={toast}
                onClose={() => setEditingVenue(null)}
                onSaved={loadAdminData}
            />
        </AdminLayout>
    );
};

export default AdminDashboard;