const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

const refreshTokenSchema = new mongoose.Schema(
  {
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    userAgent: String,
    ip: String,
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true, unique: true, sparse: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['admin', 'manager', 'employee'], default: 'employee', index: true },

    employeeCode: { type: String, unique: true, sparse: true, trim: true },
    designation: { type: String, trim: true },
    department: { type: String, trim: true },
    joiningDate: Date,
    dateOfBirth: Date,
    address: String,
    emergencyContact: { name: String, phone: String },
    photo: { url: String, publicId: String },

    // Shift (HH:mm, 24h, Asia/Kolkata). Falls back to Settings defaults when empty.
    shift: {
      start: { type: String, default: '' },
      end: { type: String, default: '' },
      weekOffs: { type: [Number], default: undefined }, // 0 = Sunday
    },
    // Optional, paise
    salary: { monthly: { type: Number, min: 0, default: 0 } },

    isActive: { type: Boolean, default: true, index: true },
    deactivatedAt: Date,

    failedLoginAttempts: { type: Number, default: 0 },
    lockUntil: Date,
    lastLoginAt: Date,
    passwordChangedAt: Date,
    mustChangePassword: { type: Boolean, default: false },

    refreshTokens: { type: [refreshTokenSchema], select: false, default: [] },
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
  },
  { timestamps: true }
);

userSchema.index({ name: 'text', email: 'text', employeeCode: 'text' });

userSchema.virtual('isLocked').get(function isLocked() {
  return Boolean(this.lockUntil && this.lockUntil > new Date());
});

userSchema.statics.hashPassword = (plain) => bcrypt.hash(plain, 12);
userSchema.methods.comparePassword = function comparePassword(plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

/** Record a failed login and lock the account after MAX_FAILED_ATTEMPTS. */
userSchema.methods.registerFailedLogin = async function registerFailedLogin() {
  // Reset the counter if a previous lock already expired
  if (this.lockUntil && this.lockUntil <= new Date()) {
    this.failedLoginAttempts = 0;
    this.lockUntil = undefined;
  }
  this.failedLoginAttempts += 1;
  if (this.failedLoginAttempts >= MAX_FAILED_ATTEMPTS) {
    this.lockUntil = new Date(Date.now() + LOCK_MINUTES * 60 * 1000);
  }
  await this.save();
};

userSchema.methods.registerSuccessfulLogin = async function registerSuccessfulLogin() {
  this.failedLoginAttempts = 0;
  this.lockUntil = undefined;
  this.lastLoginAt = new Date();
  await this.save();
};

/** Safe public representation (never includes secrets). */
userSchema.methods.toSafe = function toSafe() {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    phone: this.phone,
    role: this.role,
    employeeCode: this.employeeCode,
    designation: this.designation,
    department: this.department,
    joiningDate: this.joiningDate,
    photo: this.photo,
    shift: this.shift,
    isActive: this.isActive,
    mustChangePassword: this.mustChangePassword,
    lastLoginAt: this.lastLoginAt,
  };
};

userSchema.statics.MAX_FAILED_ATTEMPTS = MAX_FAILED_ATTEMPTS;
userSchema.statics.LOCK_MINUTES = LOCK_MINUTES;

module.exports = mongoose.model('User', userSchema);
