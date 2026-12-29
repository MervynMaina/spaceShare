import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Navbar = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    const role = user?.role;

    return (
        <nav className="navbar navbar-expand-lg navbar-dark bg-dark shadow-sm">
            <div className="container">
                <Link className="navbar-brand fw-bold" to="/">
                    SpaceShare
                </Link>
                <button
                    className="navbar-toggler"
                    type="button"
                    data-bs-toggle="collapse"
                    data-bs-target="#mainNav"
                >
                    <span className="navbar-toggler-icon" />
                </button>
                <div className="collapse navbar-collapse" id="mainNav">
                    <ul className="navbar-nav me-auto">
                        <li className="nav-item">
                            <Link className="nav-link" to="/">
                                Explore
                            </Link>
                        </li>
                        {user && (role === 'renter' || role === 'admin') && (
                            <li className="nav-item">
                                <Link className="nav-link" to="/bookings">
                                    My Bookings
                                </Link>
                            </li>
                        )}
                        {user && (role === 'host' || role === 'admin') && (
                            <li className="nav-item">
                                <Link className="nav-link" to="/host">
                                    Host Dashboard
                                </Link>
                            </li>
                        )}
                        {user && role === 'admin' && (
                            <li className="nav-item">
                                <Link className="nav-link" to="/admin">
                                    Admin
                                </Link>
                            </li>
                        )}
                    </ul>
                    <div className="d-flex align-items-center gap-2">
                        {user ? (
                            <>
                                <span className="text-light small me-2">
                                    {user.fullname || user.email}{' '}
                                    <span className="badge bg-secondary text-uppercase">
                                        {role}
                                    </span>
                                </span>
                                <button
                                    className="btn btn-outline-light btn-sm"
                                    onClick={handleLogout}
                                >
                                    Logout
                                </button>
                            </>
                        ) : (
                            <>
                                <Link className="btn btn-outline-light btn-sm" to="/login">
                                    Login
                                </Link>
                                <Link className="btn btn-primary btn-sm" to="/register">
                                    Sign Up
                                </Link>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </nav>
    );
};

export default Navbar;