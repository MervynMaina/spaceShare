import { ThemeToggle } from '../context/ThemeContext';

const RenterLayout = ({ title = 'My Bookings', subtitle, actions, children }) => (
    <div className="container py-3 py-md-4" data-role="renter">
        <div className="ss-role-banner rounded p-3 mb-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div>
                <div className="d-flex align-items-center gap-2">
                    <h3 className="fw-bold mb-0">{title}</h3>
                    <span className="badge ss-role-badge">Renter</span>
                </div>
                {subtitle && <div className="small text-muted mt-1">{subtitle}</div>}
            </div>
            <div className="d-flex flex-wrap align-items-center gap-2 ss-toolbar-actions">
                <ThemeToggle />
                {actions}
            </div>
        </div>
        {children}
    </div>
);

export default RenterLayout;