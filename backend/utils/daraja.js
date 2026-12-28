import axios from 'axios';

const getBaseUrl = () => {
    if (process.env.DARAJA_BASE_URL) {
        return process.env.DARAJA_BASE_URL.replace(/\/+$/, '');
    }
    return process.env.DARAJA_ENV === 'production'
        ? 'https://api.safaricom.co.ke'
        : 'https://sandbox.safaricom.co.ke';
};

export const normalizeKenyanPhone = (phone) => {
    const cleaned = String(phone || '').replace(/\D/g, '');
    if (cleaned.startsWith('254') && cleaned.length === 12) return cleaned;
    if (cleaned.startsWith('0') && cleaned.length === 10) return `254${cleaned.slice(1)}`;
    if (cleaned.startsWith('7') || cleaned.startsWith('1')) {
        if (cleaned.length === 9) return `254${cleaned}`;
    }
    return null;
};

const getTimestamp = () => {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return (
        now.getFullYear().toString() +
        pad(now.getMonth() + 1) +
        pad(now.getDate()) +
        pad(now.getHours()) +
        pad(now.getMinutes()) +
        pad(now.getSeconds())
    );
};

export const getDarajaAccessToken = async () => {
    const key = process.env.DARAJA_CONSUMER_KEY;
    const secret = process.env.DARAJA_CONSUMER_SECRET;

    if (!key || !secret) {
        throw new Error('Missing DARAJA_CONSUMER_KEY or DARAJA_CONSUMER_SECRET');
    }

    const auth = Buffer.from(`${key}:${secret}`).toString('base64');
    const { data } = await axios.get(
        `${getBaseUrl()}/oauth/v1/generate?grant_type=client_credentials`,
        {
            headers: { Authorization: `Basic ${auth}` },
            timeout: 15000,
        }
    );

    if (!data?.access_token) {
        throw new Error('Failed to retrieve Daraja access token');
    }

    return data.access_token;
};

export const initiateStkPush = async ({
    phoneNumber,
    amount,
    accountReference,
    transactionDesc,
}) => {
    const shortcode = process.env.DARAJA_SHORTCODE;
    const passkey = process.env.DARAJA_PASSKEY;
    const callbackUrl = process.env.DARAJA_CALLBACK_URL;

    if (!shortcode || !passkey || !callbackUrl) {
        throw new Error('Missing DARAJA_SHORTCODE, DARAJA_PASSKEY, or DARAJA_CALLBACK_URL');
    }

    const token = await getDarajaAccessToken();
    const timestamp = getTimestamp();
    const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString('base64');

    const payload = {
        BusinessShortCode: shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: 'CustomerPayBillOnline',
        Amount: Math.round(Number(amount)),
        PartyA: phoneNumber,
        PartyB: shortcode,
        PhoneNumber: phoneNumber,
        CallBackURL: callbackUrl,
        AccountReference: String(accountReference).slice(0, 12),
        TransactionDesc: String(transactionDesc || 'SpaceShare Booking').slice(0, 13),
    };

    const { data } = await axios.post(
        `${getBaseUrl()}/mpesa/stkpush/v1/processrequest`,
        payload,
        {
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
            },
            timeout: 20000,
        }
    );

    return data;
};

export const queryStkStatus = async (checkoutRequestID) => {
    const shortcode = process.env.DARAJA_SHORTCODE;
    const passkey = process.env.DARAJA_PASSKEY;
    const token = await getDarajaAccessToken();
    const timestamp = getTimestamp();
    const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString('base64');

    const { data } = await axios.post(
        `${getBaseUrl()}/mpesa/stkpushquery/v1/query`,
        {
            BusinessShortCode: shortcode,
            Password: password,
            Timestamp: timestamp,
            CheckoutRequestID: checkoutRequestID,
        },
        {
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
            },
            timeout: 20000,
        }
    );

    return data;
};