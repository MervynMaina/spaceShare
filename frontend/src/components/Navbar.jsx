import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ThemeToggle } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';

const Navbar = () => {
    const { user, logout } = useAuth();
    const { toast } = useToast();
    const navigate = useNavigate();

    const handleLogout = async () => {
        try {
            await logout();
            toast.info('Signed out.');
        } catch (err) {
            toast.error(err?.message || 'Could not sign out cleanly.');
        } finally {
            navigate('/login');
        }
    };

    const role = user?.role || 'guest';
    const isAuthenticated = Boolean(user);

    return (
        <nav
            data-role={role}
            className="navbar navbar-expand-lg ss-navbar ss-navbar--adaptive shadow-sm sticky-top"
        >
            <div className="container">
                <Link
                    className="navbar-brand fw-bold d-flex align-items-center gap-2 text-nowrap flex-shrink-0"
                    to="/"
                >
                    <span className="ss-brand-dot" aria-hidden="true" />
                    <span>SpaceShare</span>
                </Link>

                <button
                    className="navbar-toggler border-0"
                    type="button"
                    data-bs-toggle="collapse"
                    data-bs-target="#mainNav"
                    aria-controls="mainNav"
                    aria-expanded="false"
                    aria-label="Toggle navigation"
                >
                    <span className="navbar-toggler-icon" />
                </button>

                <div className="collapse navbar-collapse" id="mainNav">
                    <ul className="navbar-nav me-auto align-items-lg-center gap-lg-1 my-2 my-lg-0">
                        <li className="nav-item">
                            <NavLink className="nav-link text-nowrap px-3" to="/" end>
                                Home
                            </NavLink>
                        </li>
                        <li className="nav-item">
                            <NavLink className="nav-link text-nowrap px-3" to="/explore">
                                Explore
                            </NavLink>
                        </li>
                        {isAuthenticated && (role === 'renter' || role === 'admin') && (
                            <li className="nav-item">
                                <NavLink className="nav-link text-nowrap px-3" to="/bookings">
                                    My Bookings
                                </NavLink>
                            </li>
                        )}
                        {isAuthenticated && (role === 'host' || role === 'admin') && (
                            <li className="nav-item">
                                <NavLink className="nav-link text-nowrap px-3" to="/host">
                                    Host Dashboard
                                </NavLink>
                            </li>
                        )}
                        {isAuthenticated && role === 'admin' && (
                            <li className="nav-item">
                                <NavLink className="nav-link text-nowrap px-3" to="/admin">
                                    Admin
                                </NavLink>
                            </li>
                        )}
                    </ul>

                    <div className="d-flex flex-wrap flex-lg-nowrap align-items-center gap-2 mt-2 mt-lg-0 flex-shrink-0">
                        <ThemeToggle className="ss-nav-toggle text-nowrap flex-shrink-0" />

                        {isAuthenticated ? (
                            <>
                                <div className="ss-user-chip d-flex align-items-center gap-2 px-2 py-1 rounded-pill">
                                    <span
                                        className="ss-user-name small text-truncate"
                                        style={{ maxWidth: 130 }}
                                        title={user.fullname || user.email}
                                    >
                                        {user.fullname || user.email}
                                    </span>
                                    <span className="badge ss-nav-badge">{role}</span>
                                </div>
                                <button
                                    type="button"
                                    className="btn ss-nav-outline btn-sm text-nowrap px-3 flex-shrink-0"
                                    onClick={handleLogout}
                                >
                                    Logout
                                </button>
                            </>
                        ) : (
                            <>
                                <Link
                                    className="btn ss-nav-outline btn-sm text-nowrap px-3 flex-shrink-0"
                                    to="/login"
                                >
                                    Login
                                </Link>
                                <Link
                                    className="btn btn-primary btn-sm text-nowrap px-3 flex-shrink-0"
                                    to="/register"
                                >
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