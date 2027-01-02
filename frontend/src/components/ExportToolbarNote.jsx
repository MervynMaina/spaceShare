import { formatDateDDMMYYYY } from '../utils/formatters';

const ExportToolbarNote = ({
    paidTotal,
    totalAmount,
    singleTotal,
    startDate = '',
    endDate = '',
    extraText = '',
}) => {
    const hasRange = Boolean(startDate || endDate);

    return (
        <div className="small text-muted">
            Dates in dd/mm/yyyy · Exports use local EAT date keys
            {typeof singleTotal === 'number' && (
                <> · Filtered Ledger: KES {singleTotal.toLocaleString()}</>
            )}
            {typeof paidTotal === 'number' && typeof totalAmount === 'number' && (
                <>
                    {' '}
                    · Paid: KES {paidTotal.toLocaleString()} / Total: KES{' '}
                    {totalAmount.toLocaleString()}
                </>
            )}
            {hasRange && (
                <>
                    {' '}
                    · Range: {formatDateDDMMYYYY(startDate, 'start')} –{' '}
                    {formatDateDDMMYYYY(endDate, 'end')}
                </>
            )}
            {extraText ? ` · ${extraText}` : ''}
        </div>
    );
};

export default ExportToolbarNote;