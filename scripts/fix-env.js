const fs = require('fs');
let env = fs.readFileSync('.env', 'utf8');
env = env.replace(/DATABASE_URL=.*/, 'DATABASE_URL="file:./dev.db"');
env = env.replace(/NEXT_PUBLIC_SUPABASE_URL=.*/, 'NEXT_PUBLIC_SUPABASE_URL="https://srgotjajtdtnmrqjdygl.supabase.co"');
fs.writeFileSync('.env', env);
console.log('Successfully updated .env');
