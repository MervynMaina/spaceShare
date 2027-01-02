import PaginationBar from '../../components/PaginationBar';
import { usePagination } from '../../hook/usePagination';
import { slugifyName } from '../../utils/formatters';

const UsersTab = ({ users, searchQuery, busyId, onInspect, onToggleSuspend }) => {
    const { page, setPage, pageSize, setPageSize, totalPages, paginatedItems } = usePagination(
        users,
        10,
        searchQuery
    );

    return (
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
                        {paginatedItems.length === 0 ? (
                            <tr>
                                <td colSpan="5" className="text-center text-muted py-3">
                                    No matching users found.
                                </td>
                            </tr>
                        ) : (
                            paginatedItems.map((u) => {
                                const rolePrefix = u.role === 'host' ? 'Host' : 'Renter';
                                const slug = slugifyName(u.fullname) || rolePrefix;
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
                                                    type="button"
                                                    className="btn btn-outline-primary btn-sm"
                                                    onClick={() =>
                                                        onInspect({
                                                            title: u.fullname,
                                                            subtitle: `${u.role.toUpperCase()} · ${u.email}`,
                                                            params:
                                                                u.role === 'host'
                                                                    ? { hostId: u._id }
                                                                    : { renterId: u._id },
                                                            fileLabel: `${rolePrefix}-${slug}-${shortId}`,
                                                        })
                                                    }
                                                >
                                                    Inspect
                                                </button>
                                                {u.role !== 'admin' && (
                                                    <button
                                                        type="button"
                                                        className={`btn btn-sm ${u.isSuspended
                                                                ? 'btn-outline-success'
                                                                : 'btn-outline-danger'
                                                            }`}
                                                        onClick={() => onToggleSuspend(u)}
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
                totalItems={users.length}
                pageSize={pageSize}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
            />
        </>
    );
};

export default UsersTab;