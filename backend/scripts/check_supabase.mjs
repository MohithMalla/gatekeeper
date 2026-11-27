import { createClient } from '@supabase/supabase-js';

const url = 'https://ypikshvqmvpiwbbdwwno.supabase.co';
const serviceKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlwaWtzaHZxbXZwaXdiYmR3d25vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5NTQ1MzU0NiwiZXhwIjoyMTExMDI5NTQ2fQ.j1r-la2iFJHLsg7N6f_cAPPbV13wc-Mn_bLSYruCBB8';

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

async function main() {
  const { data: profiles, error: pErr } = await supabase.from('profiles').select('*');
  console.log('Profiles:', profiles?.length, pErr?.message || 'OK');
  if (profiles) console.log('Profiles list:', profiles.map(p => ({ email: p.email, role: p.role, id: p.id })));

  const { data: assets, error: aErr } = await supabase.from('assets').select('*');
  console.log('Assets:', assets?.length, aErr?.message || 'OK');
  if (assets) console.log('Assets list:', assets.map(a => ({ tag: a.tag, risk_level: a.risk_level, id: a.id })));

  const { data: reqs, error: rErr } = await supabase.from('access_requests').select('*');
  console.log('Requests:', reqs?.length, rErr?.message || 'OK');

  const { data: approvals, error: apErr } = await supabase.from('approvals').select('*');
  console.log('Approvals:', approvals?.length, apErr?.message || 'OK');

  const { data: grants, error: gErr } = await supabase.from('grants').select('*');
  console.log('Grants:', grants?.length, gErr?.message || 'OK');

  const { data: audit, error: auErr } = await supabase.from('audit_logs').select('*');
  console.log('Audit Logs:', audit?.length, auErr?.message || 'OK');
}

main().catch(console.error);
