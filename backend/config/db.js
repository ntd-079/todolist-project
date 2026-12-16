const { createClient } = require('@supabase/supabase-js');

let supabaseClient = null;

const getSupabaseConfig = () => {
  const rawUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const url = rawUrl.trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_KEY;

  return { url, key };
};

const getSupabase = () => {
  if (supabaseClient) {
    return supabaseClient;
  }

  const { url, key } = getSupabaseConfig();
  if (!url || !key) {
    throw new Error(
      'Supabase is not configured. Please set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in environment variables.'
    );
  }

  supabaseClient = createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });

  return supabaseClient;
};

const checkDatabaseConnection = async () => {
  const supabase = getSupabase();
  const { error } = await supabase.from('users').select('id').limit(1);

  if (error) {
    throw new Error(error.message || 'Failed to query Supabase database.');
  }

  return true;
};

module.exports = {
  getSupabase,
  getSupabaseConfig,
  checkDatabaseConnection
};
