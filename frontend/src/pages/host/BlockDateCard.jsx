import { useState } from 'react';
import api from '../../api/client';

const INITIAL_BLOCK = {
    venueId: '',
    date: '',
    reason: 'Maintenance',
};

const BlockDateCard = ({ venues, toast, onBlocked }) => {
    const [blockForm, setBlockForm] = useState(INITIAL_BLOCK);
    const [submitting, setSubmitting] = useState(false);

    const handleBlockDate = async (e) => {
        e.preventDefault();
        if (!blockForm.venueId || !blockForm.date) return;
        setSubmitting(true);
        try {
            await api.post(`/venues/${blockForm.venueId}/blocked-dates`, {
                date: blockForm.date,
                isFullDay: true,
                reason: blockForm.reason,
            });
            toast.success('Date blocked successfully.');
            setBlockForm(INITIAL_BLOCK);
            onBlocked();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Could not block date');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="col-lg-6">
            <div className="card shadow-sm h-100">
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
                        <button className="btn btn-outline-dark w-100" disabled={submitting}>
                            {submitting ? 'Blocking...' : 'Block Date'}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default BlockDateCard;