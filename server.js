
require('dotenv').config();

const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const helmet = require('helmet');
const bcrypt = require('bcryptjs');

const app = express();
const PORT = process.env.PORT || 5000;

const CATEGORIES = [
  'Electronics', 'Books', 'Clothing', 'Accessories',
  'Keys', 'Documents', 'Other'
];

const LOCATIONS = [
  'Library', 'Main Building', 'Cafeteria',
  'Sports Complex', 'Auditorium', 'Hostel', 'Other'
];

// -------------------- DATABASE MODELS --------------------

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['user', 'admin'], default: 'user' }
}, { timestamps: true });

const itemSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  category: { type: String, required: true, enum: CATEGORIES },
  description: { type: String, required: true, trim: true, maxlength: 1200 },
  location: { type: String, required: true, enum: LOCATIONS },
  date: { type: Date, required: true },
  type: { type: String, enum: ['lost', 'found'], required: true },
  imageUrl: { type: String, trim: true, maxlength: 500, default: '' },
  status: {
    type: String,
    enum: ['open', 'claimed', 'returned', 'closed'],
    default: 'open'
  },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

itemSchema.index({ name: 'text', description: 'text' });

const claimSchema = new mongoose.Schema({
  item: { type: mongoose.Schema.Types.ObjectId, ref: 'Item', required: true },
  claimant: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  message: { type: String, required: true, trim: true, maxlength: 1000 },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending'
  }
}, { timestamps: true });

claimSchema.index({ item: 1, claimant: 1 }, { unique: true });

const User = mongoose.model('User', userSchema);
const Item = mongoose.model('Item', itemSchema);
const Claim = mongoose.model('Claim', claimSchema);

// -------------------- MIDDLEWARE --------------------

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));

app.use(session({
  name: 'campus.sid',
  secret: process.env.SESSION_SECRET || 'development-only-change-me',
  resave: false,
  saveUninitialized: false,
  store: process.env.MONGODB_URI
    ? MongoStore.create({
        mongoUrl: process.env.MONGODB_URI,
        touchAfter: 24 * 3600
      })
    : undefined,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.SESSION_COOKIE_SECURE === 'true',
    maxAge: 1000 * 60 * 60 * 8
  }
}));

app.use(express.static(path.join(__dirname, 'public')));

// -------------------- HELPER FUNCTIONS --------------------

const asyncRoute = fn =>
  (req, res, next) =>
    Promise.resolve(fn(req, res, next)).catch(next);

const safeUser = user => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role
});

const requireAuth = (req, res, next) => {
  req.session.user
    ? next()
    : res.status(401).json({ error: 'Please log in to continue.' });
};

const requireAdmin = (req, res, next) => {
  if (req.session.user?.role === 'admin') return next();

  return res.status(req.session.user ? 403 : 401).json({
    error: 'Administrator access required.'
  });
};

const validId = id => mongoose.isValidObjectId(id);

// -------------------- HEALTH AND META --------------------

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    database: mongoose.connection.readyState === 1
      ? 'connected'
      : 'disconnected'
  });
});

app.get('/api/meta', (req, res) => {
  res.json({ categories: CATEGORIES, locations: LOCATIONS });
});

// -------------------- AUTHENTICATION --------------------

app.get('/api/auth/me', (req, res) => {
  res.json({ user: req.session.user || null });
});

app.post('/api/auth/register', asyncRoute(async (req, res) => {
  const { name, email, password } = req.body;

  if (
    !name?.trim() ||
    !/^\S+@\S+\.\S+$/.test(email || '') ||
    typeof password !== 'string' ||
    password.length < 8
  ) {
    return res.status(400).json({
      error: 'Enter a name, valid email, and password of at least 8 characters.'
    });
  }

  const normalizedEmail = email.toLowerCase().trim();

  if (await User.exists({ email: normalizedEmail })) {
    return res.status(409).json({
      error: 'An account with this email already exists.'
    });
  }

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash: await bcrypt.hash(password, 12)
  });

  req.session.user = safeUser(user);

  res.status(201).json({ user: req.session.user });
}));

app.post('/api/auth/login', asyncRoute(async (req, res) => {
  const user = await User.findOne({
    email: String(req.body.email || '').toLowerCase().trim()
  }).select('+passwordHash');

  if (
    !user ||
    !await bcrypt.compare(req.body.password || '', user.passwordHash)
  ) {
    return res.status(401).json({
      error: 'Email or password is incorrect.'
    });
  }

  req.session.user = safeUser(user);

  res.json({ user: req.session.user });
}));

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) {
      return res.status(500).json({ error: 'Could not log out.' });
    }

    res.clearCookie('campus.sid').json({ message: 'Logged out.' });
  });
});

// -------------------- ITEMS --------------------

app.get('/api/items', asyncRoute(async (req, res) => {
  const {
    q,
    category,
    location,
    type,
    status,
    sort = 'newest',
    page = '1',
    limit = '50'
  } = req.query;

  const filter = {};

  if (q?.trim()) filter.$text = { $search: q.trim() };
  if (category && CATEGORIES.includes(category)) filter.category = category;
  if (location && LOCATIONS.includes(location)) filter.location = location;
  if (type && ['lost', 'found'].includes(type)) filter.type = type;

  if (status && ['open', 'claimed', 'returned', 'closed'].includes(status)) {
    filter.status = status;
  }

  const sortBy = sort === 'oldest'
    ? { date: 1 }
    : sort === 'name'
      ? { name: 1 }
      : { date: -1 };

  const currentPage = Math.max(1, parseInt(page, 10) || 1);
  const pageSize = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));

  const [items, total] = await Promise.all([
    Item.find(filter)
      .sort(sortBy)
      .skip((currentPage - 1) * pageSize)
      .limit(pageSize)
      .populate('owner', 'name'),

    Item.countDocuments(filter)
  ]);

  res.json({
    items,
    total,
    page: currentPage,
    pages: Math.ceil(total / pageSize)
  });
}));

app.get('/api/items/:id', asyncRoute(async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid item ID.' });
  }

  const item = await Item.findById(req.params.id).populate('owner', 'name');

  if (!item) {
    return res.status(404).json({ error: 'Item not found.' });
  }

  res.json({ item });
}));

app.post('/api/items', requireAuth, asyncRoute(async (req, res) => {
  const {
    name, category, description, location, date, type, imageUrl = ''
  } = req.body;

  if (
    !name?.trim() ||
    !CATEGORIES.includes(category) ||
    !description?.trim() ||
    !LOCATIONS.includes(location) ||
    !date ||
    Number.isNaN(Date.parse(date)) ||
    !['lost', 'found'].includes(type)
  ) {
    return res.status(400).json({
      error: 'Name, category, description, location, date, and listing type are required.'
    });
  }

  const item = await Item.create({
    name: name.trim(),
    category,
    description: description.trim(),
    location,
    date,
    type,
    imageUrl,
    owner: req.session.user.id
  });

  res.status(201).json({ item });
}));

app.patch('/api/items/:id', requireAuth, asyncRoute(async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid item ID.' });
  }

  const item = await Item.findById(req.params.id);

  if (!item) {
    return res.status(404).json({ error: 'Item not found.' });
  }

  if (
    String(item.owner) !== req.session.user.id &&
    req.session.user.role !== 'admin'
  ) {
    return res.status(403).json({
      error: 'You can only update your own listing.'
    });
  }

  const allowed = [
    'name', 'category', 'description', 'location',
    'date', 'type', 'imageUrl', 'status'
  ];

  for (const key of allowed) {
    if (req.body[key] !== undefined) item[key] = req.body[key];
  }

  await item.save();

  res.json({ item });
}));

app.delete('/api/items/:id', requireAuth, asyncRoute(async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid item ID.' });
  }

  const item = await Item.findById(req.params.id);

  if (!item) {
    return res.status(404).json({ error: 'Item not found.' });
  }

  if (
    String(item.owner) !== req.session.user.id &&
    req.session.user.role !== 'admin'
  ) {
    return res.status(403).json({
      error: 'You can only delete your own listing.'
    });
  }

  await Promise.all([
    item.deleteOne(),
    Claim.deleteMany({ item: item._id })
  ]);

  res.json({ message: 'Listing deleted.' });
}));

// -------------------- CLAIM SUBMISSION --------------------

app.post('/api/items/:id/claims', requireAuth, asyncRoute(async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid item ID.' });
  }

  const item = await Item.findById(req.params.id);

  if (!item) {
    return res.status(404).json({ error: 'Item not found.' });
  }

  if (String(item.owner) === req.session.user.id) {
    return res.status(400).json({
      error: 'You cannot claim your own listing.'
    });
  }

  if (item.status !== 'open') {
    return res.status(400).json({
      error: 'This item is no longer available for claiming.'
    });
  }

  if (!req.body.message?.trim()) {
    return res.status(400).json({
      error: 'Please explain how you can identify or return this item.'
    });
  }

  const claim = await Claim.create({
    item: item._id,
    claimant: req.session.user.id,
    message: req.body.message.trim()
  });

  res.status(201).json({
    message: 'Claim submitted successfully.',
    claim
  });
}));

// -------------------- MY SUBMITTED CLAIMS --------------------

app.get('/api/claims/mine', requireAuth, asyncRoute(async (req, res) => {
  const claims = await Claim.find({
    claimant: req.session.user.id
  })
    .sort({ createdAt: -1 })
    .populate('item')
    .populate('claimant', 'name email');

  res.json({ claims });
}));

// -------------------- CLAIMS RECEIVED BY ITEM OWNER --------------------

app.get('/api/claims/received', requireAuth, asyncRoute(async (req, res) => {
  const myItems = await Item.find({
    owner: req.session.user.id
  }).select('_id');

  const itemIds = myItems.map(item => item._id);

  const claims = await Claim.find({
    item: { $in: itemIds }
  })
    .sort({ createdAt: -1 })
    .populate('item')
    .populate('claimant', 'name email');

  res.json({ claims });
}));

// -------------------- ITEM OWNER APPROVES OR REJECTS CLAIM --------------------

app.patch('/api/claims/:id/review', requireAuth, asyncRoute(async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid claim ID.' });
  }

  const { status } = req.body;

  if (!['approved', 'rejected'].includes(status)) {
    return res.status(400).json({
      error: 'Status must be approved or rejected.'
    });
  }

  const claim = await Claim.findById(req.params.id).populate('item');

  if (!claim) {
    return res.status(404).json({ error: 'Claim not found.' });
  }

  if (!claim.item) {
    return res.status(404).json({ error: 'The related item no longer exists.' });
  }

  // Only the original item reporter can review the claim.
  if (String(claim.item.owner) !== req.session.user.id) {
    return res.status(403).json({
      error: 'Only the person who posted this item can review its claims.'
    });
  }

  if (claim.status !== 'pending') {
    return res.status(400).json({
      error: 'This claim has already been reviewed.'
    });
  }

  if (claim.item.status !== 'open') {
    return res.status(400).json({
      error: 'This item is no longer available for claiming.'
    });
  }

  claim.status = status;
  await claim.save();

  if (status === 'approved') {
    await Item.findByIdAndUpdate(claim.item._id, {
      status: 'claimed'
    });

    // Reject all other pending claims for this item.
    await Claim.updateMany(
      {
        item: claim.item._id,
        _id: { $ne: claim._id },
        status: 'pending'
      },
      { status: 'rejected' }
    );
  }

  res.json({
    message: `Claim ${status} successfully.`,
    claim
  });
}));

// -------------------- STUDENT DASHBOARD --------------------

app.get('/api/dashboard', requireAuth, asyncRoute(async (req, res) => {
  const [items, claims] = await Promise.all([
    Item.find({ owner: req.session.user.id })
      .sort({ createdAt: -1 }),

    Claim.find({ claimant: req.session.user.id })
      .sort({ createdAt: -1 })
      .populate('item')
  ]);

  res.json({ items, claims });
}));

// -------------------- ADMIN ROUTES --------------------

app.get('/api/admin/stats', requireAdmin, asyncRoute(async (req, res) => {
  const [
    items,
    claims,
    users,
    openItems,
    pendingClaims
  ] = await Promise.all([
    Item.countDocuments(),
    Claim.countDocuments(),
    User.countDocuments(),
    Item.countDocuments({ status: 'open' }),
    Claim.countDocuments({ status: 'pending' })
  ]);

  res.json({ items, claims, users, openItems, pendingClaims });
}));

app.get('/api/admin/claims', requireAdmin, asyncRoute(async (req, res) => {
  const claims = await Claim.find()
    .sort({ createdAt: -1 })
    .populate('item')
    .populate('claimant', 'name email');

  res.json({ claims });
}));

app.patch('/api/admin/claims/:id', requireAdmin, asyncRoute(async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid claim ID.' });
  }

  if (!['approved', 'rejected'].includes(req.body.status)) {
    return res.status(400).json({
      error: 'Status must be approved or rejected.'
    });
  }

  const claim = await Claim.findById(req.params.id).populate('item');

  if (!claim) {
    return res.status(404).json({ error: 'Claim not found.' });
  }

  if (!claim.item) {
    return res.status(404).json({ error: 'Related item not found.' });
  }

  if (claim.status !== 'pending' || claim.item.status !== 'open') {
    return res.status(400).json({
      error: 'This claim or item has already been reviewed.'
    });
  }

  claim.status = req.body.status;
  await claim.save();

  if (req.body.status === 'approved') {
    await Item.findByIdAndUpdate(claim.item._id, { status: 'claimed' });

    await Claim.updateMany(
      {
        item: claim.item._id,
        _id: { $ne: claim._id },
        status: 'pending'
      },
      { status: 'rejected' }
    );
  }

  res.json({ claim });
}));

app.get('/api/admin/items', requireAdmin, asyncRoute(async (req, res) => {
  const items = await Item.find()
    .sort({ createdAt: -1 })
    .populate('owner', 'name email');

  res.json({ items });
}));

app.patch('/api/admin/items/:id/status', requireAdmin, asyncRoute(async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid item ID.' });
  }

  if (!['open', 'claimed', 'returned', 'closed'].includes(req.body.status)) {
    return res.status(400).json({ error: 'Invalid item status.' });
  }

  const item = await Item.findByIdAndUpdate(
    req.params.id,
    { status: req.body.status },
    { new: true, runValidators: true }
  );

  if (!item) {
    return res.status(404).json({ error: 'Item not found.' });
  }

  res.json({ item });
}));

// -------------------- ERROR HANDLING --------------------

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.use((err, req, res, next) => {
  console.error(err);

  if (err.code === 11000) {
    return res.status(409).json({
      error: 'You have already submitted a claim for this item.'
    });
  }

  if (err.name === 'ValidationError') {
    return res.status(400).json({ error: err.message });
  }

  res.status(500).json({
    error: 'Something went wrong. Please try again.'
  });
});

// -------------------- START SERVER --------------------

async function start() {
  if (!process.env.MONGODB_URI) {
    throw new Error('Set MONGODB_URI in your .env file.');
  }

  await mongoose.connect(process.env.MONGODB_URI);

  console.log('MongoDB connected successfully.');

  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const adminEmail = process.env.ADMIN_EMAIL.toLowerCase().trim();

    const exists = await User.exists({ email: adminEmail });

    if (!exists) {
      await User.create({
        name: 'Portal Admin',
        email: adminEmail,
        passwordHash: await bcrypt.hash(process.env.ADMIN_PASSWORD, 12),
        role: 'admin'
      });

      console.log('Admin account created.');
    }
  }

  app.listen(PORT, () => {
    console.log(`Campus portal running on port ${PORT}`);
  });
}

if (require.main === module) {
  start().catch(err => {
    console.error('Server startup failed:', err);
    process.exit(1);
  });
}

module.exports = { app, User, Item, Claim };
