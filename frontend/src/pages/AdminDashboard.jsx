import { useEffect, useState } from 'react';
import api from '../api/client';
import { downloadFile } from '../utils/download';

const isVenueApproved = (v) =>
    v.approvalStatus ? v.approvalStatus === 'approved' : Boolean(v.isApproved);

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
    const [msg, setMsg] = useState('');
    const [loading, setLoading] = useState(true);
    const [exporting, setExporting] = useState(false);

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
        try {
            const { data } = await api.patch(`/admin/users/${id}/suspend`);
            setMsg(data.message);
            loadAdminData();
        } catch (err) {
            setMsg(err.response?.data?.message || 'Could not update user');
        }
    };

    const handleToggleApprove = async (id) => {
        try {
            const { data } = await api.patch(`/admin/venues/${id}/approve`);
            setMsg(data.message);
            loadAdminData();
        } catch (err) {
            setMsg(err.response?.data?.message || 'Could not update venue');
        }
    };

    const handleFilterTransactions = async (e) => {
        e.preventDefault();
        try {
            const params = {};
            if (txFilter.status) params.status = txFilter.status;
            if (txFilter.startDate) params.startDate = txFilter.startDate;
            if (txFilter.endDate) params.endDate = txFilter.endDate;
            const { data } = await api.get('/admin/transactions', { params });
            setTransactions(data.transactions || []);
        } catch (err) {
            setMsg(err.response?.data?.message || 'Filter failed');
        }
    };

    const handleExportExcel = async () => {
        setExporting(true);
        try {
            const params = {};
            if (txFilter.startDate) params.startDate = txFilter.startDate;
            if (txFilter.endDate) params.endDate = txFilter.endDate;
            await downloadFile('/reports/bookings/export', 'SpaceShare-Admin-Bookings.xlsx', params);
        } catch (err) {
            setMsg(err.response?.data?.message || 'Could not export bookings report');
        } finally {
            setExporting(false);
        }
    };

    return (
        <div className="container py-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
                <h3 className="fw-bold mb-0">Admin Dashboard</h3>
                <div className="d-flex gap-2">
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

            {/* Tabs */}
            <ul className="nav nav-tabs mb-3">
                <li className="nav-item">
                    <button
                        className={`nav-link ${tab === 'users' ? 'active' : ''}`}
                        onClick={() => setTab('users')}
                    >
                        Users ({users.length})
                    </button>
                </li>
                <li className="nav-item">
                    <button
                        className={`nav-link ${tab === 'venues' ? 'active' : ''}`}
                        onClick={() => setTab('venues')}
                    >
                        Venues ({venues.length})
                    </button>
                </li>
                <li className="nav-item">
                    <button
                        className={`nav-link ${tab === 'transactions' ? 'active' : ''}`}
                        onClick={() => setTab('transactions')}
                    >
                        M-Pesa Transactions ({transactions.length})
                    </button>
                </li>
            </ul>

            {loading ? (
                <div className="text-muted py-4">Loading platform data...</div>
            ) : tab === 'users' ? (
                <div className="table-responsive shadow-sm rounded border">
                    <table className="table table-hover align-middle mb-0 bg-white">
                        <thead className="table-light">
                            <tr>
                                <th>Name</th>
                                <th>Email</th>
                                <th>Role</th>
                                <th>Status</th>
                                <th className="text-end">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.map((u) => (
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
                                            className={`badge bg-${u.isSuspended ? 'danger' : 'success'}`}
                                        >
                                            {u.isSuspended ? 'Suspended' : 'Active'}
                                        </span>
                                    </td>
                                    <td className="text-end">
                                        {u.role !== 'admin' && (
                                            <button
                                                className={`btn btn-sm ${u.isSuspended
                                                        ? 'btn-outline-success'
                                                        : 'btn-outline-danger'
                                                    }`}
                                                onClick={() => handleToggleSuspend(u._id)}
                                            >
                                                {u.isSuspended ? 'Reactivate' : 'Suspend'}
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : tab === 'venues' ? (
                <div className="table-responsive shadow-sm rounded border">
                    <table className="table table-hover align-middle mb-0 bg-white">
                        <thead className="table-light">
                            <tr>
                                <th>Title</th>
                                <th>Host</th>
                                <th>Location</th>
                                <th>Approval</th>
                                <th className="text-end">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {venues.map((v) => {
                                const approved = isVenueApproved(v);
                                return (
                                    <tr key={v._id}>
                                        <td className="fw-semibold">{v.title}</td>
                                        <td className="small">{v.hostId?.fullname || 'Host'}</td>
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
                                            <button
                                                className={`btn btn-sm ${approved
                                                        ? 'btn-outline-warning'
                                                        : 'btn-outline-success'
                                                    }`}
                                                onClick={() => handleToggleApprove(v._id)}
                                            >
                                                {approved ? 'Unapprove' : 'Approve'}
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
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

                    <div className="table-responsive shadow-sm rounded border">
                        <table className="table table-hover align-middle mb-0 bg-white">
                            <thead className="table-light">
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
                                {transactions.map((t) => (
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
                                            {new Date(t.createdAt).toLocaleString()}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </>
            )}
        </div>
    );
};

export default AdminDashboard;