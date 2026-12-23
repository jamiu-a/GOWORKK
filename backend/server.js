require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const crypto = require('crypto');

const app = express();
app.use(express.json());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'https://gowork-ja.vercel.app',
  credentials: true
}));

// ─── Secrets from environment variables ───────────────
const JWT_SECRET = process.env.JWT_SECRET || 'your-jwt-secret-min-64-chars';
const MONGO_URI  = process.env.MONGO_URI;
const PORT = process.env.PORT || 5000;

// ─── Email transporter (Brevo / any SMTP) ─────────────
const transporter = nodemailer.createTransport({
    host:   process.env.SMTP_HOST || 'smtp-relay.brevo.com',
    port:   Number(process.env.SMTP_PORT) || 587,
    secure: false,
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
    }
});

transporter.verify((err, success) => {
  if (err) console.warn('⚠️  Email transporter verification failed:', err.message);
  else console.log('✅  Email transporter ready');
});

// ─── Database Schemas ─────────────────────────────────
const UserSchema = new mongoose.Schema({
    username:    { type: String, required: true, unique: true, trim: true, minlength: 3, maxlength: 30 },
    email:       { type: String, required: true, unique: true, lowercase: true, trim: true },
    password:    { type: String, required: true, minlength: 6 },
    role:        { type: String, enum: ['worker', 'client'], required: true },
    resetToken:  { type: String, default: null },
    resetExpiry: { type: Date,   default: null },
    createdAt:   { type: Date,   default: Date.now },
    lastLogin:   { type: Date }
});

const WorkerSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', unique: true, required: true },
    name:   { type: String, required: true, trim: true, maxlength: 80 },
    title:  { type: String, default: 'Professional Freelancer', trim: true, maxlength: 100 },
    skills: [{ type: String, trim: true }],
    rate:   { type: Number, default: 0, min: 0 },
    bio:    { type: String, default: '', maxlength: 2000 },
    location: { type: String, trim: true, maxlength: 100 },
    avatar: { type: String },
    isPublished: { type: Boolean, default: true },
    views: { type: Number, default: 0 },
    updatedAt: { type: Date, default: Date.now }
});

const ClientSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', unique: true, required: true },
    company: { type: String, default: '', trim: true, maxlength: 100 },
    companySize: { type: String, enum: ['solo', 'small', 'medium', 'large'], default: 'solo' },
    preferredContact: { type: String, enum: ['email', 'phone', 'whatsapp'], default: 'email' },
    budgetRange: { type: Number, min: 0, default: 0 },
    avatar: { type: String },
    isPublished: { type: Boolean, default: true },
    updatedAt: { type: Date, default: Date.now }
});

const User   = mongoose.model('User',   UserSchema);
const Worker = mongoose.model('Worker', WorkerSchema);
const Client = mongoose.model('Client', ClientSchema);

// ─── Auth Middleware ──────────────────────────────────
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Authorization token missing.' });
    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ error: 'Session expired or invalid.' });
        req.user = user;
        next();
    });
};

const optionalAuth = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (token) {
        jwt.verify(token, JWT_SECRET, (err, user) => {
            if (!err) req.user = user;
            next();
        });
    } else {
        next();
    }
};

const generateToken = (user) => jwt.sign(
    { id: user._id, role: user.role },
    JWT_SECRET,
    { expiresIn: '24h' }
);

// ─── REGISTER ─────────────────────────────────────────
app.post('/api/auth/register', async (req, res) => {
    try {
        const { username, email, password, role } = req.body;

        if (!username || !email || !password || !role) {
            return res.status(400).json({ error: 'All fields are required.' });
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            return res.status(400).json({ error: 'Please enter a valid email address.' });
        }

        if (password.length < 6) {
            return res.status(400).json({ error: 'Password must be at least 6 characters.' });
        }

        if (!['worker', 'client'].includes(role)) {
            return res.status(400).json({ error: 'Invalid role.' });
        }

        const hashedPassword = await bcrypt.hash(password, 12);
        const user = new User({ username, email, password: hashedPassword, role });
        await user.save();

        // Create corresponding profile based on role
        if (role === 'worker') {
            await Worker.create({ userId: user._id, name: username });
        } else if (role === 'client') {
            await Client.create({ userId: user._id, company: '', budgetRange: 0 });
        }

        const token = generateToken(user);
        res.status(201).json({
            message: 'Account created successfully!',
            token,
            role: user.role,
            username: user.username,
            email: user.email
        });
    } catch (err) {
        if (err.code === 11000) {
            const field = Object.keys(err.keyPattern)[0];
            const msg = field === 'email' ? 'An account with that email already exists.' : 'That username is already taken.';
            return res.status(400).json({ error: msg });
        }
        console.error('Registration error:', err);
        res.status(500).json({ error: 'Registration failed. Please try again.' });
    }
});

// ─── LOGIN ────────────────────────────────────────────
app.post('/api/auth/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ error: 'Username and password are required.' });
        }

        const user = await User.findOne({
            $or: [{ username }, { email: username.toLowerCase() }]
        });

        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.status(401).json({ error: 'Incorrect username or password.' });
        }

        user.lastLogin = new Date();
        await user.save();

        const token = generateToken(user);
        res.json({
            token,
            role: user.role,
            username: user.username,
            email: user.email
        });
    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ error: 'Login failed. Please try again.' });
    }
});

// ─── FORGOT PASSWORD ──────────────────────────────────
app.post('/api/auth/forgot-password', async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) return res.status(400).json({ error: 'Email is required.' });

        const user = await User.findOne({ email: email.toLowerCase() });

        const safeMsg = 'If that email is registered, a reset link has been sent.';
        if (!user) return res.json({ message: safeMsg });

        const token = crypto.randomBytes(32).toString('hex');
        const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

        user.resetToken = token;
        user.resetExpiry = expires;
        await user.save();

        const frontendUrl = process.env.FRONTEND_URL || 'https://gowork-ja.vercel.app';
        const resetLink = `${frontendUrl}/app.html?reset=${token}`;

        await transporter.sendMail({
            from: `"Go-Work" <${process.env.SMTP_USER}>`,
            to: user.email,
            subject: 'Reset your Go-Work password',
            html: `
                <div style="font-family:Inter,-apple-system,sans-serif;max-width:600px;margin:0 auto;padding:24px;">
                    <div style="background:linear-gradient(135deg,#2563eb,#06b6d4);padding:32px;border-radius:16px 16px 0 0;text-align:center;">
                        <h1 style="color:white;margin:0;font-size:24px;font-weight:700;">Reset your password</h1>
                    </div>
                    <div style="background:#fff;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 16px 16px;padding:32px;">
                        <p style="color:#475569;font-size:16px;line-height:1.6;margin-bottom:24px;">
                            Click the button below to set a new password. This link expires in 1 hour.
                        </p>
                        <a href="${resetLink}" style="display:inline-block;background:#2563eb;color:white;padding:14px 32px;border-radius:10px;text-decoration:none;font-weight:600;font-size:16px;margin-bottom:24px;">
                            Reset Password
                        </a>
                        <p style="color:#94a3b8;font-size:13px;text-align:center;">
                            If you didn't request this, you can safely ignore this email.
                        </p>
                    </div>
                </div>
            `
        });

        res.json({ message: safeMsg });
    } catch (err) {
        console.error('Forgot password error:', err);
        res.status(500).json({ error: 'Failed to send reset email. Please try again.' });
    }
});

// ─── RESET PASSWORD ───────────────────────────────────
app.post('/api/auth/reset-password', async (req, res) => {
    try {
        const { token, newPassword } = req.body;

        if (!token || !newPassword) {
            return res.status(400).json({ error: 'Token and new password are required.' });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({ error: 'Password must be at least 6 characters.' });
        }

        const user = await User.findOne({
            resetToken: token,
            resetExpiry: { $gt: new Date() }
        });

        if (!user) {
            return res.status(400).json({ error: 'This reset link is invalid or has expired. Please request a new one.' });
        }

        user.password = await bcrypt.hash(newPassword, 12);
        user.resetToken = null;
        user.resetExpiry = null;
        await user.save();

        res.json({ message: 'Password updated successfully! You can now log in.' });
    } catch (err) {
        console.error('Reset password error:', err);
        res.status(500).json({ error: 'Password reset failed. Please try again.' });
    }
});

// ─── DELETE ACCOUNT ───────────────────────────────────
app.delete('/api/auth/delete-account', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        await Worker.findOneAndDelete({ userId });
        await Client.findOneAndDelete({ userId });
        const deletedUser = await User.findByIdAndDelete(userId);
        if (!deletedUser) return res.status(404).json({ error: 'Account not found.' });
        res.json({ message: 'Your account and all data have been permanently removed from Go-Work.' });
    } catch (err) {
        console.error('Delete account error:', err);
        res.status(500).json({ error: 'Deletion failed: ' + err.message });
    }
});

// ─── GET CURRENT USER ─────────────────────────────────
app.get('/api/auth/me', authenticateToken, async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select('-password -resetToken -resetExpiry');
        if (!user) return res.status(404).json({ error: 'User not found.' });

        // Also fetch associated profile
        let profile = null;
        if (user.role === 'worker') {
            profile = await Worker.findOne({ userId: req.user.id }).lean();
        } else if (user.role === 'client') {
            profile = await Client.findOne({ userId: req.user.id }).lean();
        }

        res.json({ user, profile });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ─── WORKER PROFILES ──────────────────────────────────
app.get('/api/workers', optionalAuth, async (req, res) => {
    try {
        const { skill, maxRate, location, page = 1, limit = 20 } = req.query;
        let filters = { isPublished: true };

        if (skill) filters.skills = { $regex: skill, $options: 'i' };
        if (maxRate) filters.rate = { $lte: Number(maxRate) };
        if (location) filters.location = { $regex: location, $options: 'i' };

        const skip = (Number(page) - 1) * Number(limit);
        const [workers, total] = await Promise.all([
            Worker.find(filters)
                .populate('userId', 'username email role createdAt')
                .sort({ updatedAt: -1 })
                .skip(skip)
                .limit(Number(limit))
                .lean(),
            Worker.countDocuments(filters)
        ]);

        res.json({ workers, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
    } catch (err) {
        console.error('Get workers error:', err);
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/workers/me', authenticateToken, async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select('-password -resetToken -resetExpiry');
        if (!user) return res.status(404).json({ error: 'User not found.' });

        let profile = null;
        if (user.role === 'worker') {
            profile = await Worker.findOne({ userId: req.user.id }).lean();
        } else if (user.role === 'client') {
            profile = await Client.findOne({ userId: req.user.id }).lean();
        }

        if (!profile) return res.json({ profileMissing: true, user });
        res.json({ profileMissing: false, user, profile });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/workers/:id', optionalAuth, async (req, res) => {
    try {
        const worker = await Worker.findById(req.params.id)
            .populate('userId', 'username email role createdAt')
            .lean();
        if (!worker) return res.status(404).json({ error: 'Worker not found.' });

        await Worker.findByIdAndUpdate(req.params.id, { $inc: { views: 1 } });

        res.json(worker);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/workers', authenticateToken, async (req, res) => {
    try {
        if (req.user.role !== 'worker') {
            return res.status(403).json({ error: 'Only workers can create profiles.' });
        }

        const { name, title, skills, rate, bio, location } = req.body;

        if (!name || !skills || !rate) {
            return res.status(400).json({ error: 'Display name, skills, and hourly rate are required.' });
        }

        const skillsArray = Array.isArray(skills)
            ? skills.filter(s => s.trim()).map(s => s.trim())
            : skills.split(',').map(s => s.trim()).filter(Boolean);

        const worker = await Worker.findOneAndUpdate(
            { userId: req.user.id },
            {
                name,
                title,
                skills: skillsArray,
                rate: Number(rate),
                bio: bio || '',
                location: location || '',
                isPublished: true,
                updatedAt: new Date()
            },
            { new: true, upsert: true, runValidators: true }
        );

        res.json({ message: 'Profile saved!', worker });
    } catch (err) {
        console.error('Save profile error:', err);
        res.status(500).json({ error: err.message });
    }
});

app.patch('/api/workers/:id', authenticateToken, async (req, res) => {
    try {
        const worker = await Worker.findById(req.params.id);
        if (!worker) return res.status(404).json({ error: 'Worker not found.' });
        if (worker.userId.toString() !== req.user.id) {
            return res.status(403).json({ error: 'Not authorized to edit this profile.' });
        }

        const updates = { ...req.body, updatedAt: new Date() };
        if (updates.skills && Array.isArray(updates.skills)) {
            updates.skills = updates.skills.filter(s => s.trim()).map(s => s.trim());
        }

        const updated = await Worker.findByIdAndUpdate(req.params.id, updates, {
            new: true, runValidators: true
        });

        res.json({ message: 'Profile updated!', worker: updated });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/workers/me', authenticateToken, async (req, res) => {
    try {
        if (req.user.role !== 'worker') {
            return res.status(403).json({ error: 'Only workers can delete profiles.' });
        }
        await Worker.findOneAndDelete({ userId: req.user.id });
        res.json({ message: 'Profile deleted.' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ─── CLIENT PROFILES ──────────────────────────────────
app.get('/api/clients', optionalAuth, async (req, res) => {
    try {
        const { budgetMin, budgetMax } = req.query;
        let filters = { isPublished: true };

        if (budgetMin) filters.budgetRange = { $gte: Number(budgetMin) };
        if (budgetMax) filters.budgetRange = { $lte: Number(budgetMax) };

        const clients = await Client.find(filters)
            .populate('userId', 'username email role createdAt')
            .sort({ updatedAt: -1 })
            .lean();

        res.json(clients);
    } catch (err) {
        console.error('Get clients error:', err);
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/clients/me', authenticateToken, async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select('-password -resetToken -resetExpiry');
        if (!user) return res.status(404).json({ error: 'User not found.' });

        const profile = await Client.findOne({ userId: req.user.id }).lean();
        if (!profile) return res.json({ profileMissing: true, user });

        res.json({ profileMissing: false, user, profile });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/clients', authenticateToken, async (req, res) => {
    try {
        if (req.user.role !== 'client') {
            return res.status(403).json({ error: 'Only clients can create profiles.' });
        }

        const { company, budgetRange, preferredContact } = req.body;

        if (!budgetRange) {
            return res.status(400).json({ error: 'Budget range is required.' });
        }

        const client = await Client.findOneAndUpdate(
            { userId: req.user.id },
            {
                company: req.body.company || '',
                budgetRange: Number(budgetRange),
                preferredContact: preferredContact || 'email',
                updatedAt: new Date()
            },
            { new: true, upsert: true, runValidators: true }
        );

        res.json({ message: 'Profile saved!', profile });
    } catch (err) {
        console.error('Save client profile error:', err);
        res.status(500).json({ error: err.message });
    }
});

// ─── PRICE NEGOTIATION ──────────────────────────────────
app.post('/api/negotiate', authenticateToken, async (req, res) => {
    try {
        if (req.user.role !== 'worker' && req.user.role !== 'client') {
            return res.status(403).json({ error: 'Only workers or clients can negotiate.' });
        }

        const { workerId, clientId, proposedRate, message } = req.body;

        if (!workerId || !clientId || !proposedRate) {
            return res.status(400).json({ error: 'Worker ID, Client ID, and proposed rate are required.' });
        }

        if (proposedRate < 0) {
            return res.status(400).json({ error: 'Proposed rate must be positive.' });
        }

        // Find the worker and client
        const worker = await Worker.findById(workerId);
        const client = await Client.findById(clientId);

        if (!worker || !client) {
            return res.status(404).json({ error: 'Worker or client not found.' });
        }

        // Create negotiation record (we'll store it in a simple collection)
        // For now, we'll just return the negotiation details
        const negotiation = {
            workerId,
            clientId,
            proposedRate,
            message,
            status: 'pending',
            createdAt: new Date(),
            workerRate: worker.rate,
            clientBudgetRange: client.budgetRange
        };

        res.json({
            message: 'Negotiation request submitted successfully!',
            negotiation
        });
    } catch (err) {
        console.error('Negotiation error:', err);
        res.status(500).json({ error: err.message });
    }
});

// ─── HEALTH CHECK ─────────────────────────────────────
app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        env: process.env.NODE_ENV || 'development'
    });
});

// ─── START SERVER ─────────────────────────────────────
mongoose.connect(MONGO_URI)
    .then(() => {
        console.log('✅ Database connected successfully!');
        app.listen(PORT, '0.0.0.0', () => {
            console.log(`🚀 Server running on port ${PORT}`);
            console.log(`   Environment: ${process.env.NODE_ENV || 'development'}`);
            console.log(`   Frontend URL: ${process.env.FRONTEND_URL || 'https://gowork-ja.vercel.app'}`);
        });
    })
    .catch(err => {
        console.error('❌ CRITICAL DATABASE ERROR:', err.message);
        process.exit(1);
    });

process.on('SIGTERM', async () => {
    console.log('SIGTERM received, shutting down gracefully...');
    await mongoose.connection.close();
    process.exit(0);
});