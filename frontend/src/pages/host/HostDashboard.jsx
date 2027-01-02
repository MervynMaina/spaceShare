import { useCallback, useEffect, useState } from 'react';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import HostLayout from '../../layout/HostLayout';
import { downloadFile } from '../../utils/download';
import BlockDateCard from './BlockDateCard';
import CreateVenueCard from './CreateVenueCard';
import EditVenueModal from './EditVenueModal';
import IncomingBookingsTab from './IncomingBookingsTab';
import MyListingsTable from './MyListingsTable';

const getId = (val) => (typeof val === 'object' ? val?._id : val);

const HostDashboard = () => {
    const { user } = useAuth();
    const { toast } = useToast();
    const [bookings, setBookings] = useState([]);
    const [venues, setVenues] = useState([]);
    const [editingVenue, setEditingVenue] = useState(null);
    const [downloadingId, setDownloadingId] = useState(null);
    const [emailingId, setEmailingId] = useState(null);

    const loadData = useCallback(async () => {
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
            toast.error(err.response?.data?.message || 'Error loading dashboard');
        }
    }, [toast, user?._id]);

    useEffect(() => {
        if (user?._id) loadData();
    }, [user?._id, loadData]);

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
            const targetEmail = booking.renterId?.email || user?.email;
            const { data } = await api.post(`/reports/bookings/${booking._id}/receipt/email`, {
                email: targetEmail,
            });
            toast.success(data.message || `Receipt emailed for ${booking.referenceCode}.`);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Could not email receipt');
        } finally {
            setEmailingId(null);
        }
    };

    const totalEarnings = bookings
        .filter((b) => b.status === 'confirmed')
        .reduce((sum, b) => sum + Number(b.amountPaid || 0), 0);

    const summaryCards = (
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
    );

    const topPanels = (
        <div className="row g-4">
            <CreateVenueCard toast={toast} onCreated={loadData} />
            <BlockDateCard venues={venues} toast={toast} onBlocked={loadData} />
        </div>
    );

    return (
        <HostLayout summaryCards={summaryCards} topPanels={topPanels}>
            <MyListingsTable venues={venues} onEdit={setEditingVenue} />
            <IncomingBookingsTab
                bookings={bookings}
                user={user}
                toast={toast}
                downloadingId={downloadingId}
                emailingId={emailingId}
                onDownloadReceipt={handleReceipt}
                onEmailReceipt={handleEmailReceipt}
            />
            <EditVenueModal
                venue={editingVenue}
                toast={toast}
                onClose={() => setEditingVenue(null)}
                onSaved={loadData}
            />
        </HostLayout>
    );
};

export default HostDashboard;