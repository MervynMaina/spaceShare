import crypto from 'crypto';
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

        // Prevent self-assigning admin on public registration
        const safeRole = role === 'host' ? 'host' : 'renter';

        const user = await User.create({
            fullname,
            email,
            password,
            phone,
            role: safeRole,
        });

        sendTokenCookie(res, user._id);

        res.status(201).json({
            success: true,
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

        sendTokenCookie(res, user._id);

        res.status(200).json({
            success: true,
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

        // Always return generic success to avoid leaking registered emails
        if (!user) {
            return res.status(200).json({
                success: true,
                message: 'If that email exists, a reset token has been generated',
            });
        }

        const rawToken = crypto.randomBytes(32).toString('hex');
        user.resetPasswordToken = crypto.createHash('sha256').update(rawToken).digest('hex');
        user.resetPasswordExpire = Date.now() + 15 * 60 * 1000;
        await user.save({ validateBeforeSave: false });

        const resetUrl = `${process.env.CLIENT_URL || 'http://localhost:5173'}/reset-password/${rawToken}`;

        // Wire Nodemailer here on Day 7; log URL in dev for testing
        if (process.env.NODE_ENV !== 'production') {
            console.log('Password reset URL:', resetUrl);
        }

        res.status(200).json({
            success: true,
            message: 'If that email exists, a reset token has been generated',
            ...(process.env.NODE_ENV !== 'production' && { resetToken: rawToken }),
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

        sendTokenCookie(res, user._id);

        res.status(200).json({
            success: true,
            message: 'Password updated successfully',
        });
    } catch (error) {
        next(error);
    }
};