const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const config = require('../config/env');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { signToken } = require('../utils/jwt');
const { logAudit } = require('../services/auditService');
const { sendPasswordResetEmail } = require('../services/emailService');

const googleClient = config.googleClientId
  ? new OAuth2Client(config.googleClientId)
  : null;

function computeProfileCompletion(user) {
  if (!user) return 0;
  if (user.role === 'admin') return 100;
  if (user.role === 'client') {
    const checks = [
      Boolean(user.name),
      Boolean(user.email),
      Boolean(user.companyName || user.title),
      Boolean(user.bio),
      Boolean(user.location),
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }
  const checks = [
    Boolean(user.name),
    Boolean(user.title),
    Boolean(user.bio),
    Array.isArray(user.skills) && user.skills.length > 0,
    Boolean(user.experience),
    Boolean(user.location),
    Boolean(user.primaryCategory),
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

const register = asyncHandler(async (req, res) => {
  const { name, email, password, role, title, companyName, location, termsAccepted } = req.body;

  if (!name || !email || !password || !role) {
    throw new AppError('Name, email, password, and role are required.', 400);
  }
  if (!['client', 'freelancer'].includes(role)) {
    throw new AppError('Role must be either client or freelancer.', 400);
  }
  if (String(password).length < 6) {
    throw new AppError('Password must be at least 6 characters long.', 400);
  }
  if (termsAccepted === false) {
    throw new AppError('Please accept the Terms of Service and Privacy Policy.', 400);
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(String(password), salt);

  const user = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    passwordHash,
    role,
    title: title ? String(title).trim() : '',
    companyName: companyName ? String(companyName).trim() : '',
    location: location ? String(location).trim() : '',
    termsAcceptedAt: new Date(),
  });

  const token = signToken(user);
  await logAudit({
    actorId: user._id,
    actorRole: user.role,
    action: 'user_registered',
    entityType: 'User',
    entityId: user._id,
  });

  res.status(201).json({
    success: true,
    message: 'Account registered successfully.',
    token,
    user,
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new AppError('Email and password are required.', 400);
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (user.isSuspended) {
    throw new AppError('Your account has been suspended. Please contact support.', 403);
  }

  if (!user.passwordHash) {
    throw new AppError(
      'This account uses Google Sign-In. Please continue with Google.',
      400
    );
  }

  const isMatch = await bcrypt.compare(String(password), user.passwordHash);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401);
  }

  const token = signToken(user);
  const safeUser = user.toJSON();

  res.status(200).json({
    success: true,
    message: 'Logged in successfully.',
    token,
    user: safeUser,
  });
});

const googleAuth = asyncHandler(async (req, res) => {
  const { credential, role } = req.body;

  if (!credential) {
    throw new AppError('Google ID credential token is required.', 400);
  }

  if (!googleClient || !config.googleClientId || config.googleClientId.startsWith('your_')) {
    throw new AppError(
      'Google OAuth is not configured on the server. Set GOOGLE_CLIENT_ID in backend/.env.',
      503
    );
  }

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: config.googleClientId,
    });
    payload = ticket.getPayload();
  } catch {
    throw new AppError('Invalid or expired Google Sign-In credential.', 401);
  }

  if (!payload || !payload.email || !payload.email_verified) {
    throw new AppError('Google account email is not verified.', 400);
  }

  const email = payload.email.toLowerCase();
  let user = await User.findOne({
    $or: [{ googleId: payload.sub }, { email }],
  });

  if (!user) {
    if (!role || !['client', 'freelancer'].includes(role)) {
      return res.status(400).json({
        success: false,
        needsRole: true,
        message: 'Please select whether you want to join as a Client or Freelancer.',
      });
    }

    user = await User.create({
      name: payload.name || email.split('@')[0],
      email,
      googleId: payload.sub,
      role,
      profileImage: payload.picture || '',
      termsAcceptedAt: new Date(),
    });

    await logAudit({
      actorId: user._id,
      actorRole: user.role,
      action: 'google_user_registered',
      entityType: 'User',
      entityId: user._id,
    });
  } else {
    if (user.isSuspended) {
      throw new AppError('Your account has been suspended. Please contact support.', 403);
    }
    // Never silently change an existing user's role
    if (!user.googleId) {
      user.googleId = payload.sub;
      if (!user.profileImage && payload.picture) {
        user.profileImage = payload.picture;
      }
      await user.save();
    }
  }

  const token = signToken(user);

  res.status(200).json({
    success: true,
    message: 'Signed in with Google successfully.',
    token,
    user,
  });
});

const getMe = asyncHandler(async (req, res) => {
  const completion = computeProfileCompletion(req.user);
  res.status(200).json({
    success: true,
    user: req.user,
    profileCompletion: completion,
  });
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!newPassword || String(newPassword).length < 6) {
    throw new AppError('New password must be at least 6 characters long.', 400);
  }

  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  if (user.passwordHash) {
    if (!currentPassword) {
      throw new AppError('Current password is required.', 400);
    }
    const valid = await bcrypt.compare(String(currentPassword), user.passwordHash);
    if (!valid) {
      throw new AppError('Current password is incorrect.', 401);
    }
  }

  const salt = await bcrypt.genSalt(10);
  user.passwordHash = await bcrypt.hash(String(newPassword), salt);
  await user.save();

  res.status(200).json({
    success: true,
    message: 'Password updated successfully.',
  });
});

const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  if (!email) {
    throw new AppError('Please enter your account email address.', 400);
  }

  const user = await User.findOne({ email: String(email).trim().toLowerCase() });
  if (!user) {
    // Avoid user enumeration
    return res.status(200).json({
      success: true,
      message: 'If an account with that email exists, password reset instructions have been prepared.',
    });
  }

  const rawToken = crypto.randomBytes(24).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

  user.passwordResetTokenHash = tokenHash;
  user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
  await user.save();

  const resetUrl = `${config.allowedOrigins[0] || config.clientUrl}/login`;
  let emailResult = { delivered: false, provider: 'smtp_unconfigured' };
  try {
    emailResult = await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      resetToken: rawToken,
      resetUrl,
    });
  } catch (err) {
    console.warn('[EMAIL] Password reset delivery failed:', err.message);
  }

  await logAudit({
    actorId: user._id,
    actorRole: user.role,
    action: 'password_reset_requested',
    entityType: 'User',
    entityId: user._id,
    details: `emailDelivered=${emailResult.delivered} (${emailResult.provider})`,
  });

  res.status(200).json({
    success: true,
    emailDelivered: emailResult.delivered,
    provider: emailResult.provider,
    message: emailResult.delivered
      ? 'Password reset instructions have been sent to your email address.'
      : 'Password reset token generated (SMTP email delivery is not configured in this environment).',
    ...(config.nodeEnv !== 'production' && !emailResult.delivered
      ? { devResetToken: rawToken }
      : {}),
  });
});

const resetPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;
  if (!token || !newPassword || String(newPassword).length < 6) {
    throw new AppError('Valid reset token and new password (min 6 characters) are required.', 400);
  }

  const tokenHash = crypto.createHash('sha256').update(String(token).trim()).digest('hex');
  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpiresAt: { $gt: new Date() },
  }).select('+passwordHash +passwordResetTokenHash +passwordResetExpiresAt');

  if (!user) {
    throw new AppError('Password reset token is invalid or has expired.', 400);
  }

  const salt = await bcrypt.genSalt(10);
  user.passwordHash = await bcrypt.hash(String(newPassword), salt);
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpiresAt = undefined;
  await user.save();

  res.status(200).json({
    success: true,
    message: 'Password has been reset successfully. You can now sign in.',
  });
});

const logout = asyncHandler(async (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
});

module.exports = {
  register,
  login,
  logout,
  googleAuth,
  getMe,
  changePassword,
  forgotPassword,
  resetPassword,
  computeProfileCompletion,
};
