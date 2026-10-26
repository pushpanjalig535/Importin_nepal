const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const env = fs.readFileSync('.env', 'utf8');
let srvKey = '';
let pubKey = '';
env.split(/\r?\n/).forEach(l => {
  if (l.startsWith('SUPABASE_SERVICE_ROLE_KEY=')) srvKey = l.split('=')[1].replace(/\"/g, '').trim();
  if (l.startsWith('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=')) pubKey = l.split('=')[1].replace(/\"/g, '').trim();
});

const url = 'https://srgotjajtdtnmrqjdygl.supabase.co';

async function run() {
  const supabasePub = createClient(url, pubKey);
  const resOtp = await supabasePub.auth.signInWithOtp({
    email: 'importinnepal.test@gmail.com',
    options: { shouldCreateUser: true }
  });
  console.log('signInWithOtp real email domain:', resOtp.error ? resOtp.error.message : 'Success');
}

run();
