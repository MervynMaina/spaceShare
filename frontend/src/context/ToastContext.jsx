import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const ToastContext = createContext(null);

const VARIANT_STYLES = {
    success: { bg: 'bg-success text-white', label: 'Success' },
    error: { bg: 'bg-danger text-white', label: 'Error' },
    warning: { bg: 'bg-warning text-dark', label: 'Notice' },
    info: { bg: 'bg-dark text-white', label: 'Info' },
};

export const ToastProvider = ({ children }) => {
    const [toasts, setToasts] = useState([]);
    const [confirmState, setConfirmState] = useState(null);
    const [promptState, setPromptState] = useState(null);
    const idCounter = useRef(0);

    const dismissToast = useCallback((id) => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
    }, []);

    const showToast = useCallback(
        (message, { variant = 'info', title = '', duration = 4000 } = {}) => {
            if (!message) return;
            const id = ++idCounter.current;
            const style = VARIANT_STYLES[variant] || VARIANT_STYLES.info;
            setToasts((prev) => [
                ...prev.slice(-4),
                { id, message, variant, title: title || style.label, bg: style.bg },
            ]);
            if (duration > 0) {
                setTimeout(() => dismissToast(id), duration);
            }
        },
        [dismissToast]
    );

    const confirm = useCallback(
        ({
            title = 'Confirm Action',
            message = 'Are you sure you want to continue?',
            confirmText = 'Confirm',
            cancelText = 'Cancel',
            variant = 'danger',
        } = {}) =>
            new Promise((resolve) => {
                setConfirmState({
                    title,
                    message,
                    confirmText,
                    cancelText,
                    variant,
                    resolve,
                });
            }),
        []
    );

    const prompt = useCallback(
        ({
            title = 'Input Required',
            message = '',
            defaultValue = '',
            placeholder = '',
            confirmText = 'Continue',
            cancelText = 'Cancel',
        } = {}) =>
            new Promise((resolve) => {
                setPromptState({
                    title,
                    message,
                    value: defaultValue,
                    placeholder,
                    confirmText,
                    cancelText,
                    resolve,
                });
            }),
        []
    );

    const handleConfirmClose = useCallback(
        (accepted) => {
            if (confirmState?.resolve) confirmState.resolve(accepted);
            setConfirmState(null);
        },
        [confirmState]
    );

    const handlePromptClose = useCallback(
        (submittedValue) => {
            if (promptState?.resolve) promptState.resolve(submittedValue);
            setPromptState(null);
        },
        [promptState]
    );

    const handlePromptSubmit = (e) => {
        e.preventDefault();
        if (!promptState) return;
        handlePromptClose(promptState.value);
    };

    useEffect(() => {
        if (!confirmState && !promptState) return;
        const onKeyDown = (e) => {
            if (e.key !== 'Escape') return;
            if (promptState) handlePromptClose(null);
            else if (confirmState) handleConfirmClose(false);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [confirmState, promptState, handleConfirmClose, handlePromptClose]);

    const value = useMemo(
        () => ({
            showToast,
            dismissToast,
            confirm,
            prompt,
            toast: {
                success: (msg, opts) => showToast(msg, { ...opts, variant: 'success' }),
                error: (msg, opts) => showToast(msg, { ...opts, variant: 'error' }),
                warning: (msg, opts) => showToast(msg, { ...opts, variant: 'warning' }),
                info: (msg, opts) => showToast(msg, { ...opts, variant: 'info' }),
            },
        }),
        [showToast, dismissToast, confirm, prompt]
    );

    return (
        <ToastContext.Provider value={value}>
            {children}

            {/* Toast Stack */}
            <div
                className="toast-container position-fixed bottom-0 end-0 p-3"
                style={{ zIndex: 1090 }}
                aria-live="polite"
                aria-atomic="true"
            >
                {toasts.map((t) => (
                    <div
                        key={t.id}
                        className={`toast show border-0 shadow-sm mb-2 ${t.bg}`}
                        role="alert"
                    >
                        <div className="d-flex align-items-start justify-content-between p-2 px-3">
                            <div className="pe-2">
                                <div className="small fw-bold opacity-75">{t.title}</div>
                                <div className="small">{t.message}</div>
                            </div>
                            <button
                                type="button"
                                className={`btn-close btn-sm ${t.variant === 'warning' ? '' : 'btn-close-white'
                                    }`}
                                aria-label="Close"
                                onClick={() => dismissToast(t.id)}
                            />
                        </div>
                    </div>
                ))}
            </div>

            {/* Custom Confirmation Modal */}
            {confirmState && (
                <div
                    className="modal show d-block"
                    tabIndex="-1"
                    style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1095 }}
                    onClick={() => handleConfirmClose(false)}
                >
                    <div
                        className="modal-dialog modal-dialog-centered"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="modal-content shadow">
                            <div className="modal-header py-2">
                                <h6 className="modal-title fw-bold mb-0">{confirmState.title}</h6>
                                <button
                                    type="button"
                                    className="btn-close"
                                    aria-label="Close"
                                    onClick={() => handleConfirmClose(false)}
                                />
                            </div>
                            <div className="modal-body small">{confirmState.message}</div>
                            <div className="modal-footer py-2">
                                <button
                                    type="button"
                                    className="btn btn-outline-secondary btn-sm"
                                    onClick={() => handleConfirmClose(false)}
                                >
                                    {confirmState.cancelText}
                                </button>
                                <button
                                    type="button"
                                    className={`btn btn-${confirmState.variant} btn-sm`}
                                    onClick={() => handleConfirmClose(true)}
                                >
                                    {confirmState.confirmText}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Custom Prompt Modal */}
            {promptState && (
                <div
                    className="modal show d-block"
                    tabIndex="-1"
                    style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1096 }}
                    onClick={() => handlePromptClose(null)}
                >
                    <div
                        className="modal-dialog modal-dialog-centered"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <form className="modal-content shadow" onSubmit={handlePromptSubmit}>
                            <div className="modal-header py-2">
                                <h6 className="modal-title fw-bold mb-0">{promptState.title}</h6>
                                <button
                                    type="button"
                                    className="btn-close"
                                    aria-label="Close"
                                    onClick={() => handlePromptClose(null)}
                                />
                            </div>
                            <div className="modal-body">
                                {promptState.message && (
                                    <p className="small mb-2">{promptState.message}</p>
                                )}
                                <input
                                    type="text"
                                    className="form-control form-control-sm"
                                    value={promptState.value}
                                    placeholder={promptState.placeholder}
                                    autoFocus
                                    onChange={(e) =>
                                        setPromptState((prev) =>
                                            prev ? { ...prev, value: e.target.value } : null
                                        )
                                    }
                                />
                            </div>
                            <div className="modal-footer py-2">
                                <button
                                    type="button"
                                    className="btn btn-outline-secondary btn-sm"
                                    onClick={() => handlePromptClose(null)}
                                >
                                    {promptState.cancelText}
                                </button>
                                <button type="submit" className="btn btn-primary btn-sm">
                                    {promptState.confirmText}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </ToastContext.Provider>
    );
};

export const useToast = () => {
    const ctx = useContext(ToastContext);
    if (!ctx) throw new Error('useToast must be used within a ToastProvider');
    return ctx;
};