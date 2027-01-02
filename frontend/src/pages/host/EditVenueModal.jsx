import { useEffect, useState } from 'react';
import api from '../../api/client';

const normalizeVenueForm = (venue) => ({
    title: venue?.title || '',
    category: venue?.category || 'Conference Hall',
    location: venue?.location || '',
    description: venue?.description || '',
    capacity: venue?.capacity ?? 50,
    hourlyRate: venue?.hourlyRate ?? 0,
    dailyRate: venue?.dailyRate ?? 0,
    amenitiesText: Array.isArray(venue?.amenities) ? venue.amenities.join(', ') : '',
    rules: venue?.rules || '',
    photos: Array.isArray(venue?.images)
        ? venue.images
        : Array.isArray(venue?.photos)
            ? venue.photos
            : [],
    videos: Array.isArray(venue?.videos) ? venue.videos : [],
    isActive: venue?.isActive !== false,
});

const EditVenueModal = ({ venue, toast, onClose, onSaved }) => {
    const [form, setForm] = useState(() => normalizeVenueForm(venue));
    const [photoUrlInput, setPhotoUrlInput] = useState('');
    const [videoUrlInput, setVideoUrlInput] = useState('');
    const [uploading, setUploading] = useState(false);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        setForm(normalizeVenueForm(venue));
        setPhotoUrlInput('');
        setVideoUrlInput('');
    }, [venue]);

    useEffect(() => {
        if (!venue) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [venue, onClose]);

    if (!venue) return null;

    const addPhotoUrl = () => {
        const trimmed = photoUrlInput.trim();
        if (!trimmed) return;
        setForm((prev) => ({ ...prev, photos: [...prev.photos, trimmed] }));
        setPhotoUrlInput('');
    };

    const addVideoUrl = () => {
        const trimmed = videoUrlInput.trim();
        if (!trimmed) return;
        setForm((prev) => ({ ...prev, videos: [...prev.videos, trimmed] }));
        setVideoUrlInput('');
    };

    const handleFileUpload = async (e) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;

        setUploading(true);
        try {
            const payload = new FormData();
            files.forEach((file) => payload.append('media', file));

            const { data } = await api.post(`/venues/${venue._id}/media`, payload, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });

            const uploadedPhotos = data.images || data.photos || [];
            const uploadedVideos = data.videos || [];
            setForm((prev) => ({
                ...prev,
                photos: [...prev.photos, ...uploadedPhotos],
                videos: [...prev.videos, ...uploadedVideos],
            }));
            toast.success('Media uploaded.');
        } catch (err) {
            toast.error(
                err.response?.data?.message ||
                'File upload endpoint not ready yet — paste photo/video URLs below.'
            );
        } finally {
            setUploading(false);
            e.target.value = '';
        }
    };

    const makeCoverPhoto = (index) => {
        if (index === 0) return;
        setForm((prev) => {
            const next = [...prev.photos];
            const [picked] = next.splice(index, 1);
            next.unshift(picked);
            return { ...prev, photos: next };
        });
    };

    const removePhoto = (index) =>
        setForm((prev) => ({ ...prev, photos: prev.photos.filter((_, i) => i !== index) }));

    const removeVideo = (index) =>
        setForm((prev) => ({ ...prev, videos: prev.videos.filter((_, i) => i !== index) }));

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const amenities = form.amenitiesText
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);

            const payload = {
                title: form.title.trim(),
                category: form.category.trim(),
                location: form.location.trim(),
                description: form.description.trim(),
                capacity: Number(form.capacity),
                hourlyRate: Number(form.hourlyRate),
                dailyRate: Number(form.dailyRate),
                amenities,
                rules: form.rules.trim(),
                images: form.photos,
                photos: form.photos,
                videos: form.videos,
                isActive: form.isActive,
            };

            const { data } = await api.patch(`/venues/${venue._id}`, payload);
            toast.success('Listing updated. Changes requiring review may re-enter approval.');
            onSaved(data.venue || { ...venue, ...payload });
            onClose();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Could not update listing');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div
            className="modal show d-block"
            tabIndex="-1"
            style={{ backgroundColor: 'rgba(0,0,0,0.55)' }}
            onClick={onClose}
        >
            <div
                className="modal-dialog modal-lg modal-dialog-scrollable"
                onClick={(e) => e.stopPropagation()}
            >
                <form className="modal-content" onSubmit={handleSubmit}>
                    <div className="modal-header">
                        <div>
                            <h5 className="modal-title fw-bold mb-0">Customize Listing</h5>
                            <div className="small text-muted">{venue.title}</div>
                        </div>
                        <button type="button" className="btn-close" onClick={onClose} />
                    </div>

                    <div className="modal-body">
                        <div className="row g-2 mb-3">
                            <div className="col-md-6">
                                <label className="form-label small fw-semibold">Title</label>
                                <input
                                    className="form-control form-control-sm"
                                    value={form.title}
                                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="col-md-3">
                                <label className="form-label small fw-semibold">Category</label>
                                <input
                                    className="form-control form-control-sm"
                                    value={form.category}
                                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="col-md-3">
                                <label className="form-label small fw-semibold">Location</label>
                                <input
                                    className="form-control form-control-sm"
                                    value={form.location}
                                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                                    required
                                />
                            </div>
                        </div>

                        <div className="row g-2 mb-3">
                            <div className="col-4">
                                <label className="form-label small fw-semibold">Capacity</label>
                                <input
                                    type="number"
                                    min="1"
                                    className="form-control form-control-sm"
                                    value={form.capacity}
                                    onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                                />
                            </div>
                            <div className="col-4">
                                <label className="form-label small fw-semibold">Hourly (KES)</label>
                                <input
                                    type="number"
                                    min="0"
                                    className="form-control form-control-sm"
                                    value={form.hourlyRate}
                                    onChange={(e) => setForm({ ...form, hourlyRate: e.target.value })}
                                />
                            </div>
                            <div className="col-4">
                                <label className="form-label small fw-semibold">Daily (KES)</label>
                                <input
                                    type="number"
                                    min="0"
                                    className="form-control form-control-sm"
                                    value={form.dailyRate}
                                    onChange={(e) => setForm({ ...form, dailyRate: e.target.value })}
                                />
                            </div>
                        </div>

                        <div className="mb-3">
                            <label className="form-label small fw-semibold">Description</label>
                            <textarea
                                rows="3"
                                className="form-control form-control-sm"
                                placeholder="Lighting, acoustics, parking, setup notes..."
                                value={form.description}
                                onChange={(e) => setForm({ ...form, description: e.target.value })}
                            />
                        </div>

                        <div className="row g-2 mb-3">
                            <div className="col-md-6">
                                <label className="form-label small fw-semibold">
                                    Amenities (comma-separated)
                                </label>
                                <input
                                    className="form-control form-control-sm"
                                    placeholder="Wi-Fi, Projector, Soundproof, Backup Power"
                                    value={form.amenitiesText}
                                    onChange={(e) =>
                                        setForm({ ...form, amenitiesText: e.target.value })
                                    }
                                />
                            </div>
                            <div className="col-md-6">
                                <label className="form-label small fw-semibold">House Rules</label>
                                <input
                                    className="form-control form-control-sm"
                                    placeholder="No smoking indoors, quiet hours after 10 PM"
                                    value={form.rules}
                                    onChange={(e) => setForm({ ...form, rules: e.target.value })}
                                />
                            </div>
                        </div>

                        <hr />

                        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                            <h6 className="fw-bold mb-0">Photos &amp; Videos</h6>
                            <label className="btn btn-outline-primary btn-sm mb-0">
                                {uploading ? 'Uploading...' : 'Upload Files'}
                                <input
                                    type="file"
                                    accept="image/*,video/*"
                                    multiple
                                    hidden
                                    disabled={uploading}
                                    onChange={handleFileUpload}
                                />
                            </label>
                        </div>

                        <div className="row g-2 mb-2">
                            <div className="col-md-6">
                                <div className="input-group input-group-sm">
                                    <input
                                        className="form-control"
                                        placeholder="Add photo URL..."
                                        value={photoUrlInput}
                                        onChange={(e) => setPhotoUrlInput(e.target.value)}
                                    />
                                    <button
                                        type="button"
                                        className="btn btn-outline-secondary"
                                        onClick={addPhotoUrl}
                                    >
                                        Add Photo
                                    </button>
                                </div>
                            </div>
                            <div className="col-md-6">
                                <div className="input-group input-group-sm">
                                    <input
                                        className="form-control"
                                        placeholder="Add video URL (mp4 / YouTube / Vimeo)..."
                                        value={videoUrlInput}
                                        onChange={(e) => setVideoUrlInput(e.target.value)}
                                    />
                                    <button
                                        type="button"
                                        className="btn btn-outline-secondary"
                                        onClick={addVideoUrl}
                                    >
                                        Add Video
                                    </button>
                                </div>
                            </div>
                        </div>

                        {form.photos.length > 0 && (
                            <div className="row g-2 mb-3">
                                {form.photos.map((url, idx) => (
                                    <div className="col-6 col-sm-4 col-md-3" key={`${url}-${idx}`}>
                                        <div className="border rounded p-1 bg-light">
                                            <img
                                                src={url}
                                                alt={`Photo ${idx + 1}`}
                                                className="w-100 rounded mb-1 object-fit-cover"
                                                style={{ height: '76px' }}
                                            />
                                            <div className="d-flex justify-content-between gap-1">
                                                <button
                                                    type="button"
                                                    className={`btn btn-sm py-0 px-1 ${idx === 0
                                                            ? 'btn-primary'
                                                            : 'btn-outline-secondary'
                                                        }`}
                                                    onClick={() => makeCoverPhoto(idx)}
                                                >
                                                    {idx === 0 ? 'Cover' : 'Set Cover'}
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn btn-outline-danger btn-sm py-0 px-1"
                                                    onClick={() => removePhoto(idx)}
                                                >
                                                    ×
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {form.videos.length > 0 && (
                            <ul className="list-group list-group-flush mb-3 small">
                                {form.videos.map((url, idx) => (
                                    <li
                                        key={`${url}-${idx}`}
                                        className="list-group-item d-flex justify-content-between align-items-center px-0"
                                    >
                                        <span className="text-truncate me-2">{url}</span>
                                        <button
                                            type="button"
                                            className="btn btn-outline-danger btn-sm py-0"
                                            onClick={() => removeVideo(idx)}
                                        >
                                            Remove
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}

                        <div className="form-check form-switch">
                            <input
                                id="venueActiveSwitch"
                                type="checkbox"
                                className="form-check-input"
                                checked={form.isActive}
                                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                            />
                            <label htmlFor="venueActiveSwitch" className="form-check-label small">
                                Listing visible for bookings
                            </label>
                        </div>
                    </div>

                    <div className="modal-footer">
                        <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
                            Cancel
                        </button>
                        <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                            {saving ? 'Saving...' : 'Save Changes'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default EditVenueModal;