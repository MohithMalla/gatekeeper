import { createClient } from '@supabase/supabase-js';

const url = 'https://ypikshvqmvpiwbbdwwno.supabase.co';
const key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlwaWtzaHZxbXZwaXdiYmR3d25vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5NTQ1MzU0NiwiZXhwIjoyMTExMDI5NTQ2fQ.j1r-la2iFJHLsg7N6f_cAPPbV13wc-Mn_bLSYruCBB8';

const supabase = createClient(url, key);

async function test() {
  console.log('Connecting to Supabase at:', url);
  const { data: assets, error: err1 } = await supabase.from('assets').select('*');
  console.log('Assets count:', assets ? assets.length : 'null', 'Error:', err1 ? err1.message : 'none');
  
  const { data: profiles, error: err2 } = await supabase.from('profiles').select('*');
  console.log('Profiles count:', profiles ? profiles.length : 'null', 'Error:', err2 ? err2.message : 'none');
  
  const { data: reqs, error: err3 } = await supabase.from('access_requests').select('*');
  console.log('Requests count:', reqs ? reqs.length : 'null', 'Error:', err3 ? err3.message : 'none');
}

test();
