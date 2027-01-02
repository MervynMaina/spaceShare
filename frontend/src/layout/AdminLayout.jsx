import ExportToolbarNote from '../components/ExportToolbarNote';
import { ThemeToggle } from '../context/ThemeContext';

const AdminLayout = ({
    title = 'Admin Dashboard',
    txLedgerTotal,
    showTxLedger = false,
    actions,
    kpis,
    tabs,
    children,
}) => (
    <div className="container py-3 py-md-4" data-role="admin">
        <div className="ss-role-banner rounded p-3 mb-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div>
                <div className="d-flex align-items-center gap-2">
                    <h3 className="fw-bold mb-0">{title}</h3>
                    <span className="badge ss-role-badge">Admin</span>
                </div>
                <ExportToolbarNote singleTotal={showTxLedger ? txLedgerTotal : undefined} />
            </div>
            <div className="d-flex flex-wrap align-items-center gap-2 ss-toolbar-actions">
                <ThemeToggle />
                {actions}
            </div>
        </div>

        {kpis}
        {tabs}
        {children}
    </div>
);

export default AdminLayout;