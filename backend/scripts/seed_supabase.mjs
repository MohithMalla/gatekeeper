import { createClient } from '@supabase/supabase-js';

const url = 'https://ypikshvqmvpiwbbdwwno.supabase.co';
const serviceKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlwaWtzaHZxbXZwaXdiYmR3d25vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5NTQ1MzU0NiwiZXhwIjoyMTExMDI5NTQ2fQ.j1r-la2iFJHLsg7N6f_cAPPbV13wc-Mn_bLSYruCBB8';

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

async function seed() {
  console.log('Seeding assets...');
  const assets = [
    {
      id: 'a0000000-0000-0000-0000-000000000001',
      tag: 'PLC-03',
      name: 'Filter Backwash',
      description: 'Controls sand and granular activated carbon filter backwash sequences and valving.',
      risk_level: 'MEDIUM',
      criticality: 'ELEVATED',
      status: 'ONLINE',
    },
    {
      id: 'a0000000-0000-0000-0000-000000000002',
      tag: 'PLC-05',
      name: 'Intake Pumps',
      description: 'Controls raw river water intake suction pumps, variable speed drives, and bar screens.',
      risk_level: 'MEDIUM',
      criticality: 'STANDARD',
      status: 'ONLINE',
    },
    {
      id: 'a0000000-0000-0000-0000-000000000003',
      tag: 'PLC-07',
      name: 'Chlorine Dosing',
      description: 'CRITICAL chemical feed system governing sodium hypochlorite injection and disinfection dosing setpoints.',
      risk_level: 'HIGH',
      criticality: 'CRITICAL',
      status: 'ONLINE',
    },
    {
      id: 'a0000000-0000-0000-0000-000000000004',
      tag: 'HMI-02',
      name: 'Operator Screen',
      description: 'Main treatment plant floor SCADA operator terminal with global setpoint override capabilities.',
      risk_level: 'HIGH',
      criticality: 'CRITICAL',
      status: 'ONLINE',
    },
  ];

  await supabase.from('assets').upsert(assets, { onConflict: 'tag' });
  console.log('Assets seeded successfully!');

  const usersToCreate = [
    {
      email: 'asha@kvwb.water.gov',
      password: 'Asha@GateKeeper2026!',
      full_name: 'Asha Patel',
      role: 'SUPERVISOR',
      organization: 'Kestrel Valley Water Board',
      shift: 'Day Shift',
    },
    {
      email: 'joel@kvwb.water.gov',
      password: 'Joel@GateKeeper2026!',
      full_name: 'Joel Vance',
      role: 'SUPERVISOR',
      organization: 'Kestrel Valley Water Board',
      shift: 'Night Shift',
    },
    {
      email: 'karan@aquilonpumps.com',
      password: 'Karan@GateKeeper2026!',
      full_name: 'Karan Sharma',
      role: 'VENDOR',
      organization: 'Aquilon Pumps',
      shift: null,
    },
    {
      email: 'meera@brightlinecontrols.com',
      password: 'Meera@GateKeeper2026!',
      full_name: 'Meera Nair',
      role: 'VENDOR',
      organization: 'Brightline Controls',
      shift: null,
    },
    {
      email: 'admin@kvwb.water.gov',
      password: 'Admin@GateKeeper2026!',
      full_name: 'Plant Administrator',
      role: 'ADMIN',
      organization: 'Kestrel Valley Water Board',
      shift: null,
    },
  ];

  console.log('Creating users in Supabase Auth & Profiles...');
  const { data: userList } = await supabase.auth.admin.listUsers();
  
  for (const u of usersToCreate) {
    let userId;
    const existing = userList?.users?.find(x => x.email?.toLowerCase() === u.email.toLowerCase());
    
    if (existing) {
      userId = existing.id;
      console.log(`User ${u.email} already exists with ID:`, userId);
    } else {
      const { data: created, error: createErr } = await supabase.auth.admin.createUser({
        email: u.email,
        password: u.password,
        email_confirm: true,
        user_metadata: { full_name: u.full_name, role: u.role }
      });
      if (createErr) {
        console.error(`Failed to create ${u.email}:`, createErr.message);
        continue;
      }
      userId = created.user.id;
      console.log(`Created user ${u.email} with ID:`, userId);
    }

    // Upsert profile
    const { error: pErr } = await supabase.from('profiles').upsert({
      id: userId,
      email: u.email,
      full_name: u.full_name,
      role: u.role,
      organization: u.organization,
      shift: u.shift,
    }, { onConflict: 'id' });

    if (pErr) {
      console.error(`Error updating profile for ${u.email}:`, pErr.message);
    } else {
      console.log(`Profile synced for ${u.email}`);
    }
  }

  console.log('Seed completed successfully!');
}

seed();
