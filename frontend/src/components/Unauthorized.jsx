import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const roleHome = {
    renter: { path: '/bookings', label: 'Go to My Bookings' },
    host: { path: '/host', label: 'Go to Host Dashboard' },
    admin: { path: '/admin', label: 'Go to Admin Dashboard' },
};

const Unauthorized = ({ allowedRoles = [] }) => {
    const { user } = useAuth();
    const home = roleHome[user?.role] || { path: '/', label: 'Back to Explore' };

    return (
        <div className="container py-5">
            <div className="row justify-content-center">
                <div className="col-md-7 col-lg-5">
                    <div className="card shadow-sm border-0 text-center p-4">
                        <div className="card-body">
                            <span className="badge bg-warning text-dark mb-3 px-3 py-2">
                                403 · Access Restricted
                            </span>
                            <h4 className="fw-bold mb-2">You don’t have access to this page</h4>
                            <p className="text-muted small mb-4">
                                You’re signed in as{' '}
                                <strong className="text-capitalize">{user?.role}</strong>.
                                {allowedRoles.length > 0 && (
                                    <>
                                        {' '}
                                        This section is only available to{' '}
                                        <strong>{allowedRoles.join(' / ')}</strong> accounts.
                                    </>
                                )}
                            </p>
                            <div className="d-flex justify-content-center gap-2">
                                <Link to={home.path} className="btn btn-primary btn-sm px-3">
                                    {home.label}
                                </Link>
                                <Link to="/" className="btn btn-outline-secondary btn-sm px-3">
                                    Explore Venues
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Unauthorized;