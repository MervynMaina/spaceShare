import { Link } from 'react-router-dom';

const isVenueApproved = (v) =>
    v.approvalStatus ? v.approvalStatus === 'approved' : Boolean(v.isApproved);

const MyListingsTable = ({ venues, onEdit }) => (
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
                        <th className="text-end">Actions</th>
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
                                            className={`badge bg-${approved ? 'success' : 'warning text-dark'
                                                }`}
                                        >
                                            {approved ? 'Approved' : 'Pending'}
                                        </span>
                                    </td>
                                    <td className="text-end">
                                        <div className="d-flex justify-content-end gap-2">
                                            {onEdit && (
                                                <button
                                                    type="button"
                                                    className="btn btn-outline-primary btn-sm"
                                                    onClick={() => onEdit(v)}
                                                >
                                                    Edit
                                                </button>
                                            )}
                                            <Link
                                                to={`/venues/${v._id}`}
                                                className="btn btn-outline-secondary btn-sm"
                                            >
                                                Open
                                            </Link>
                                        </div>
                                    </td>
                                </tr>
                            );
                        })
                    )}
                </tbody>
            </table>
        </div>
    </div>
);

export default MyListingsTable;