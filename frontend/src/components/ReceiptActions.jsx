const ReceiptActions = ({
    booking,
    compact = false,
    downloadingId,
    emailingId,
    onDownload,
    onEmail,
}) => {
    const isDownloading = downloadingId === booking._id;
    const isEmailing = emailingId === booking._id;
    const sizeClass = compact ? 'btn-sm py-0 px-2' : 'btn-sm';

    return (
        <div className={`d-flex justify-content-end ${compact ? 'gap-1' : 'flex-wrap gap-2'}`}>
            <button
                type="button"
                className={`btn btn-outline-primary ${sizeClass}`}
                onClick={() => onDownload(booking)}
                disabled={isDownloading}
            >
                {isDownloading ? (compact ? '...' : 'PDF...') : compact ? 'PDF' : 'Receipt PDF'}
            </button>
            <button
                type="button"
                className={`btn btn-outline-secondary ${sizeClass}`}
                onClick={() => onEmail(booking)}
                disabled={isEmailing}
            >
                {isEmailing ? (compact ? '...' : 'Sending...') : compact ? 'Email' : 'Email Receipt'}
            </button>
        </div>
    );
};

export default ReceiptActions;