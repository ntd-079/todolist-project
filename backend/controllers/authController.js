const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getSupabase } = require('../config/db');

// Helper to generate JWT token (30 days when rememberMe is enabled, 1 day otherwise)
const generateToken = (id, rememberMe = true) => {
  const expiresIn = rememberMe ? '30d' : '1d';
  return jwt.sign({ id }, process.env.JWT_SECRET || 'green_productivity_super_secret_jwt_key_2026', {
    expiresIn
  });
};

const getTokenExpiry = (token) => {
  const decoded = jwt.decode(token);
  return decoded && decoded.exp ? decoded.exp * 1000 : null;
};

// Escape SQL LIKE wildcards for exact case-insensitive username matching
const escapeLike = (str) => str.replace(/[\\%_]/g, '\\$&');

// @desc    Register new user
// @route   POST /api/auth/register
exports.registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !name.trim() || !email || !email.trim() || !password) {
      return res.status(400).json({ success: false, error: 'Please provide all required fields' });
    }

    const supabase = getSupabase();
    const normalizedEmail = email.trim().toLowerCase();

    // Check if user already exists
    const { data: existingUser, error: findError } = await supabase
      .from('users')
      .select('id')
      .eq('email', normalizedEmail)
      .maybeSingle();

    if (findError) {
      return res.status(500).json({ success: false, error: findError.message });
    }

    if (existingUser) {
      return res.status(400).json({ success: false, error: 'Email already registered' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create user in Supabase
    const { data: user, error: insertError } = await supabase
      .from('users')
      .insert({
        name: name.trim(),
        email: normalizedEmail,
        password: hashedPassword
      })
      .select('id, name, email')
      .single();

    if (insertError) {
      if (insertError.code === '23505') {
        return res.status(400).json({ success: false, error: 'Email already registered' });
      }
      return res.status(500).json({ success: false, error: insertError.message });
    }

    const token = generateToken(user.id, true);

    res.status(201).json({
      success: true,
      token,
      expiresAt: getTokenExpiry(token),
      user: {
        id: user.id,
        name: user.name,
        email: user.email
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// @desc    Authenticate user & get token (Login)
// @route   POST /api/auth/login
exports.loginUser = async (req, res) => {
  try {
    const { email, password, rememberMe = true } = req.body;

    if (!email || !email.trim() || !password) {
      return res.status(400).json({ success: false, error: 'Please provide email and password' });
    }

    const supabase = getSupabase();
    const trimmedInput = email.trim();
    const normalizedEmail = trimmedInput.toLowerCase();

    // Find user in Supabase by email first
    let { data: user, error } = await supabase
      .from('users')
      .select('id, name, email, password')
      .eq('email', normalizedEmail)
      .maybeSingle();

    if (error) {
      return res.status(500).json({ success: false, error: error.message });
    }

    // Fallback: Find user by username (case-insensitive)
    if (!user) {
      const nameRes = await supabase
        .from('users')
        .select('id, name, email, password')
        .ilike('name', escapeLike(trimmedInput))
        .limit(1)
        .maybeSingle();

      if (nameRes.error) {
        return res.status(500).json({ success: false, error: nameRes.error.message });
      }
      user = nameRes.data;
    }

    if (!user) {
      return res.status(401).json({ success: false, error: 'Invalid email or password' });
    }

    // Match password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, error: 'Invalid email or password' });
    }

    const token = generateToken(user.id, Boolean(rememberMe));

    res.status(200).json({
      success: true,
      token,
      expiresAt: getTokenExpiry(token),
      user: {
        id: user.id,
        name: user.name,
        email: user.email
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// @desc    Verify current token & return authenticated user info
// @route   GET /api/auth/me
exports.getMe = async (req, res) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
  res.status(200).json({
    success: true,
    expiresAt: token ? getTokenExpiry(token) : null,
    user: {
      id: req.user.id,
      name: req.user.name,
      email: req.user.email
    }
  });
};
