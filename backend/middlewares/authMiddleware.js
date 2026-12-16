const jwt = require('jsonwebtoken');
const { getSupabase } = require('../config/db');

const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    try {
      // Get token from header (format: "Bearer <token>")
      token = req.headers.authorization.split(' ')[1];

      // Verify token
      const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET || 'green_productivity_super_secret_jwt_key_2026'
      );

      // Get user from Supabase without password
      const supabase = getSupabase();
      const { data: user, error } = await supabase
        .from('users')
        .select('id, name, email')
        .eq('id', decoded.id)
        .maybeSingle();

      if (error) {
        console.error('Auth middleware DB error:', error.message);
        return res.status(500).json({ success: false, error: 'Database error verifying user' });
      }

      if (!user) {
        return res.status(401).json({ success: false, error: 'User not found' });
      }

      req.user = {
        ...user,
        _id: user.id
      };

      return next();
    } catch (error) {
      console.error('Auth middleware error:', error.message);
      return res.status(401).json({ success: false, error: 'Not authorized, token failed' });
    }
  }

  if (!token) {
    return res.status(401).json({ success: false, error: 'Not authorized, no token provided' });
  }
};

module.exports = { protect };
