import api from '../api/client';

const triggerBlobDownload = (blob, filename) => {
    const blobUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(blobUrl);
};

const sanitizeCsvCell = (value) => {
    const str = value == null ? '' : String(value);
    const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    return `"${neutralized.replace(/"/g, '""')}"`;
};

export const downloadCsvFallback = (rows, filename) => {
    const safeRows = Array.isArray(rows) ? rows : [];
    const headers = safeRows.length > 0 ? Object.keys(safeRows[0]) : [];
    const lines = [
        headers.map(sanitizeCsvCell).join(','),
        ...safeRows.map((row) => headers.map((key) => sanitizeCsvCell(row[key])).join(',')),
    ];
    const csvContent = `\uFEFF${lines.join('\r\n')}`;
    const normalizedName = filename.toLowerCase().endsWith('.csv')
        ? filename
        : `${filename.replace(/\.xlsx$/i, '')}.csv`;

    triggerBlobDownload(
        new Blob([csvContent], { type: 'text/csv;charset=utf-8;' }),
        normalizedName
    );
};

export const downloadFile = async (url, fallbackName, params = {}) => {
    const response = await api.get(url, {
        params,
        responseType: 'blob',
    });

    const disposition = response.headers['content-disposition'] || '';
    const match = disposition.match(/filename="?([^"]+)"?/i);
    const filename = match ? match[1] : fallbackName;

    triggerBlobDownload(new Blob([response.data]), filename);
};