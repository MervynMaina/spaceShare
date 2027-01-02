import { useState } from 'react';
import api from '../../api/client';

const INITIAL_VENUE = {
    title: '',
    category: 'Conference Hall',
    location: '',
    capacity: 50,
    hourlyRate: 2500,
    dailyRate: 15000,
};

const CreateVenueCard = ({ toast, onCreated }) => {
    const [newVenue, setNewVenue] = useState(INITIAL_VENUE);
    const [submitting, setSubmitting] = useState(false);

    const handleCreateVenue = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            await api.post('/venues', newVenue);
            toast.success('Venue created (pending admin approval).');
            setNewVenue(INITIAL_VENUE);
            onCreated();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Could not create venue');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="col-lg-6">
            <div className="card shadow-sm h-100">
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
                                        setNewVenue({ ...newVenue, category: e.target.value })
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
                                        setNewVenue({ ...newVenue, location: e.target.value })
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
                        <button className="btn btn-primary w-100" disabled={submitting}>
                            {submitting ? 'Creating...' : 'Create Listing'}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default CreateVenueCard;