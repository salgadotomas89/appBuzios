// Datos de laboratorio para las pruebas de interfaz (ios/OfertasAppUITests): un administrador, un proveedor aprobado
// con una pousada y un paseo en barco publicados, aprobados y con cupo, y las comisiones de referencia por categoría.
// Solo contra el laboratorio (scripts/lab/insforge-lab.sh up). Las contraseñas son aleatorias y se guardan en
// ~/LaboratorioBuziosFlow/ui-fixtures.json (permisos 600), nunca en el repositorio ni en la salida.
//
//   node --no-warnings scripts/lab/seed-ui.mjs
import { execFileSync } from 'node:child_process';
import { chmodSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { createClient } from '@insforge/sdk';

const lab = join(homedir(), 'LaboratorioBuziosFlow');
const env = Object.fromEntries(
  readFileSync(join(lab, 'lab.env'), 'utf8').trim().split('\n').map(line => line.split(/=(.*)/s).slice(0, 2)),
);
const run = randomBytes(3).toString('hex');
const sql = query => execFileSync('docker', ['exec', '-i', 'buziosflow-lab-postgres', 'psql', '-U', 'postgres', '-d', 'insforge', '-qAt', '-v', 'ON_ERROR_STOP=1'],
  { input: query, encoding: 'utf8' }).trim();
const anon = () => createClient({ baseUrl: env.LAB_URL, anonKey: env.LAB_ANON_KEY, isServerMode: true });

async function code(to, before) {
  for (let i = 0; i < 80; i += 1) {
    const body = await (await fetch(`${env.LAB_MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`)).json();
    if ((body.messages_count ?? 0) > before) {
      const message = await (await fetch(`${env.LAB_MAILPIT}/api/v1/message/${body.messages[0].ID}`)).json();
      return /\b(\d{6})\b/.exec(message.Text ?? '')?.[1] ?? '';
    }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw new Error(`no code for ${to}`);
}

async function account(role, name) {
  const email = `ui-${role}-${run}@lab.buziosflow.test`;
  const password = randomBytes(12).toString('base64url');
  const signUp = await anon().auth.signUp({ email, password, name });
  if (signUp.error) throw new Error(`sign-up ${role}: ${signUp.error.message}`);
  const verified = await anon().auth.verifyEmail({ email, otp: await code(email, 0) });
  if (verified.error) throw new Error(`verify ${role}: ${verified.error.message}`);
  const signIn = await anon().auth.signInWithPassword({ email, password });
  if (signIn.error) throw new Error(`sign-in ${role}: ${signIn.error.message}`);
  const db = createClient({ baseUrl: env.LAB_URL, anonKey: env.LAB_ANON_KEY, isServerMode: true, accessToken: signIn.data.accessToken }).database;
  await db.rpc('connectical_ensure_profile', {});
  return { email, password, db };
}
const must = (result, what) => {
  if (result.error) throw new Error(`${what}: ${result.error.message}`);
  return result.data;
};

const admin = await account('admin', 'Admin UI');
const extra = sql("select count(*) from public.connectical_profiles where role = 'admin'") === '0' ? '' : '--additional';
execFileSync('sh', ['-c', `{ echo 'set role project_admin;'; sh scripts/promote-admin.sh '${admin.email}' --print-sql --apply ${extra}; } | docker exec -i buziosflow-lab-postgres psql -U postgres -d insforge -qAt -v ON_ERROR_STOP=1`]);

const provider = await account('proveedor', 'Marta UI');
const application = must(await provider.db.rpc('connectical_submit_provider_application', {
  p_business_name: 'Pousada Mar Azul UI', p_category: 'pousadas', p_contact_name: 'Marta UI', p_contact_phone: '+55 22 98888-1234',
  p_contact_email: provider.email, p_location: 'Geribá', p_description: 'Pousada e passeios de laboratório',
}), 'application');
must(await admin.db.rpc('connectical_admin_review_provider_application', { p_application_id: application, p_decision: 'approved', p_note: 'UI lab', p_commission_rate_bps: 1000 }), 'approve');

const offers = [
  { category: 'pousadas', title: 'Pousada Mar Azul suíte', price: 42000, mode: 'night', units: 3, description: 'Suíte com varanda e vista para o mar', location: 'Geribá' },
  { category: 'barcos', title: 'Passeio de escuna Mar Azul', price: 9000, mode: 'person', units: 20, description: 'Passeio de escuna pelas praias de Búzios', location: 'Rua das Pedras' },
];
const ids = {};
for (const offer of offers) {
  const row = must(await provider.db.rpc('connectical_provider_upsert_offer', { p_offer_id: null, p_category: offer.category, p_title: offer.title, p_base_price_cents: offer.price, p_price_mode: offer.mode, p_published: true }), offer.title);
  ids[offer.category] = row.id;
  must(await provider.db.rpc('connectical_provider_set_offer_details', { p_offer_id: row.id, p_description: offer.description, p_location: offer.location, p_meeting_point: offer.location, p_schedule: '9h', p_min_quantity: 1, p_max_quantity: 4 }), 'details');
  must(await provider.db.rpc('connectical_provider_publish_inventory_range', { p_offer_id: row.id, p_from_date: sql('select current_date + 1'), p_nights: 30, p_total_units: offer.units }), 'inventory');
  must(await admin.db.rpc('connectical_admin_set_offer_moderation', { p_offer_id: row.id, p_status: 'approved', p_note: '' }), 'moderation');
}
const providerId = sql(`select provider_id from public.connectical_offers where id = '${ids.pousadas}'`);
for (const [category, bps] of [['pousadas', 1000], ['barcos', 1800], ['noche', 1500], ['experiencias', 1900]]) {
  must(await admin.db.rpc('connectical_admin_set_provider_category_rate', { p_provider_id: providerId, p_category: category, p_rate_bps: bps }), `rate ${category}`);
}

const file = join(lab, 'ui-fixtures.json');
writeFileSync(file, JSON.stringify({
  labUrl: env.LAB_URL, mailpit: env.LAB_MAILPIT, run,
  admin: { email: admin.email, password: admin.password },
  provider: { email: provider.email, password: provider.password },
  offers: { pousada: offers[0].title, barco: offers[1].title },
}, null, 2), { mode: 0o600 });
chmodSync(file, 0o600);
console.log(`UI fixtures ready (run ${run}): admin, provider, 2 approved offers with 30 days of inventory, reference rates. Saved to ${file}`);
