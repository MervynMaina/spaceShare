import crypto from 'crypto';
import nodemailer from 'nodemailer';
import User from '../models/User.js';
import { sendTokenCookie } from '../utils/generateToken.js';

const formatUser = (user) => ({
    _id: user._id,
    fullname: user.fullname,
    email: user.email,
    phone: user.phone,
    role: user.role,
    avatar: user.avatar,
    isSuspended: user.isSuspended,
    createdAt: user.createdAt,
});

const sendPasswordResetEmail = async ({ to, fullname, resetUrl }) => {
    const subject = 'Reset your SpaceShare password';
    const text = [
        `Hi ${fullname || 'there'},`,
        '',
        'We received a request to reset your SpaceShare password.',
        `Reset link (valid for 15 minutes): ${resetUrl}`,
        '',
        'If you did not request this, you can safely ignore this email.',
    ].join('\n');

    const html = `
        <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #1f2937;">
            <h2 style="margin-bottom: 8px;">Reset your SpaceShare password</h2>
            <p>Hi ${fullname || 'there'},</p>
            <p>We received a request to reset your SpaceShare password. Click below to set a new password (expires in 15 minutes):</p>
            <p style="margin: 20px 0;">
                <a href="${resetUrl}" style="background:#0d6efd;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;display:inline-block;">
                    Reset Password
                </a>
            </p>
            <p style="font-size: 13px; color: #6b7280;">If you did not request this, you can ignore this email.</p>
        </div>
    `;

    // Prefer Resend API if configured, otherwise fall back to Nodemailer SMTP
    if (process.env.RESEND_API_KEY) {
        const res = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                from: process.env.EMAIL_FROM || 'SpaceShare <onboarding@resend.dev>',
                to: [to],
                subject,
                html,
                text,
            }),
        });

        if (!res.ok) {
            const errBody = await res.text();
            throw new Error(`Resend error (${res.status}): ${errBody}`);
        }
        return { provider: 'resend' };
    }

    if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
        return { provider: 'none', skipped: true };
    }

    const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
        },
    });

    await transporter.sendMail({
        from: process.env.EMAIL_FROM || `"SpaceShare" <${process.env.SMTP_USER}>`,
        to,
        subject,
        text,
        html,
    });

    return { provider: 'smtp' };
};

export const register = async (req, res, next) => {
    try {
        const { fullname, email, password, phone, role } = req.body;

        if (!fullname || !email || !password) {
            res.status(400);
            throw new Error('Full name, email, and password are required');
        }

        const exists = await User.findOne({ email: email.toLowerCase().trim() });
        if (exists) {
            res.status(409);
            throw new Error('An account with that email already exists');
        }

        const safeRole = role === 'host' ? 'host' : 'renter';

        const user = await User.create({
            fullname,
            email,
            password,
            phone,
            role: safeRole,
        });

        const token = sendTokenCookie(res, user._id);

        res.status(201).json({
            success: true,
            token,
            user: formatUser(user),
        });
    } catch (error) {
        next(error);
    }
};

export const login = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            res.status(400);
            throw new Error('Email and password are required');
        }

        const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
        if (!user || !(await user.matchPassword(password))) {
            res.status(401);
            throw new Error('Invalid email or password');
        }

        if (user.isSuspended) {
            res.status(403);
            throw new Error('Account suspended — contact support');
        }

        const token = sendTokenCookie(res, user._id);

        res.status(200).json({
            success: true,
            token,
            user: formatUser(user),
        });
    } catch (error) {
        next(error);
    }
};

export const logout = (req, res) => {
    const isProd = process.env.NODE_ENV === 'production';
    res.cookie('token', '', {
        httpOnly: true,
        sameSite: isProd ? 'none' : 'lax',
        secure: isProd,
        expires: new Date(0),
    });

    res.status(200).json({ success: true, message: 'Logged out' });
};

export const getMe = async (req, res, next) => {
    try {
        res.status(200).json({
            success: true,
            user: formatUser(req.user),
        });
    } catch (error) {
        next(error);
    }
};

export const updateProfile = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id);
        if (!user) {
            res.status(404);
            throw new Error('User not found');
        }

        if (req.body.fullname) user.fullname = req.body.fullname;
        if (req.body.phone !== undefined) user.phone = req.body.phone;

        await user.save();

        res.status(200).json({
            success: true,
            user: formatUser(user),
        });
    } catch (error) {
        next(error);
    }
};

export const forgotPassword = async (req, res, next) => {
    try {
        const { email } = req.body;
        const user = await User.findOne({ email: email?.toLowerCase().trim() });

        if (!user) {
            return res.status(200).json({
                success: true,
                message: 'If that email exists, a reset link has been sent',
            });
        }

        const rawToken = crypto.randomBytes(32).toString('hex');
        user.resetPasswordToken = crypto.createHash('sha256').update(rawToken).digest('hex');
        user.resetPasswordExpire = Date.now() + 15 * 60 * 1000;
        await user.save({ validateBeforeSave: false });

        const clientBase = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');
        const resetUrl = `${clientBase}/reset-password/${rawToken}`;

        let mailStatus = { provider: 'none', skipped: true };
        try {
            mailStatus = await sendPasswordResetEmail({
                to: user.email,
                fullname: user.fullname,
                resetUrl,
            });
        } catch (mailErr) {
            console.error('Password reset email failed:', mailErr.message);
        }

        if (process.env.NODE_ENV !== 'production') {
            console.log('Password reset URL:', resetUrl);
        }

        res.status(200).json({
            success: true,
            message: 'If that email exists, a reset link has been sent',
            ...(process.env.NODE_ENV !== 'production' && {
                resetToken: rawToken,
                resetUrl,
                mailStatus,
            }),
        });
    } catch (error) {
        next(error);
    }
};

export const resetPassword = async (req, res, next) => {
    try {
        const hashedToken = crypto.createHash('sha256').update(req.params.token).digest('hex');

        const user = await User.findOne({
            resetPasswordToken: hashedToken,
            resetPasswordExpire: { $gt: Date.now() },
        });

        if (!user) {
            res.status(400);
            throw new Error('Reset token is invalid or expired');
        }

        user.password = req.body.password;
        user.resetPasswordToken = undefined;
        user.resetPasswordExpire = undefined;
        await user.save();

        const token = sendTokenCookie(res, user._id);

        res.status(200).json({
            success: true,
            token,
            user: formatUser(user),
            message: 'Password updated successfully',
        });
    } catch (error) {
        next(error);
    }
};