import PaginationBar from '../../components/PaginationBar';
import { usePagination } from '../../hook/usePagination';
import { slugifyName } from '../../utils/formatters';

const isApproved = (v) =>
    v.approvalStatus ? v.approvalStatus === 'approved' : Boolean(v.isApproved);

const VenuesTab = ({ venues, searchQuery, busyId, onInspect, onEdit, onToggleApprove }) => {
    const { page, setPage, pageSize, setPageSize, totalPages, paginatedItems } = usePagination(
        venues,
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
                            <th>Title</th>
                            <th>Host</th>
                            <th>Location</th>
                            <th>Approval</th>
                            <th className="text-end">Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {paginatedItems.length === 0 ? (
                            <tr>
                                <td colSpan="5" className="text-center text-muted py-3">
                                    No matching venues found.
                                </td>
                            </tr>
                        ) : (
                            paginatedItems.map((v) => {
                                const approved = isApproved(v);
                                const slug = slugifyName(v.title) || 'Venue';
                                const shortId = String(v._id).slice(-4);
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
                                            <div className="d-flex justify-content-end gap-2">
                                                <button
                                                    type="button"
                                                    className="btn btn-outline-primary btn-sm"
                                                    onClick={() =>
                                                        onInspect({
                                                            title: v.title,
                                                            subtitle: `Host: ${v.hostId?.fullname || 'N/A'} · ${v.location}`,
                                                            params: { venueId: v._id },
                                                            fileLabel: `Venue-${slug}-${shortId}`,
                                                        })
                                                    }
                                                >
                                                    Inspect
                                                </button>
                                                {onEdit && (
                                                    <button
                                                        type="button"
                                                        className="btn btn-outline-secondary btn-sm"
                                                        onClick={() => onEdit(v)}
                                                    >
                                                        Edit
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    className={`btn btn-sm ${approved
                                                            ? 'btn-outline-warning'
                                                            : 'btn-outline-success'
                                                        }`}
                                                    onClick={() => onToggleApprove(v)}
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
                totalItems={venues.length}
                pageSize={pageSize}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
            />
        </>
    );
};

export default VenuesTab;