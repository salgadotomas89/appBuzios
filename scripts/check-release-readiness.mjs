// Comprobación previa a enviar Búzios Flow a App Store / Google Play. Solo lee archivos del repositorio y del
// equipo (no toca buziosflow ni imprime secretos). Cada FALTA es una decisión o un dato que aporta una persona:
// ver docs/publicacion/expediente-tiendas.md y docs/legal/expediente-pendientes-juridicos.md.
//
//   node scripts/check-release-readiness.mjs
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const read = path => readFileSync(path, 'utf8');
const results = [];
const check = (label, ok, owner) => results.push({ label, ok, owner });

const legal = read('src/config/legal.ts');
const url = name => new RegExp(`${name} = '(https://[^']+)'`).exec(legal)?.[1];
check('URL de la política de privacidad publicada (src/config/legal.ts)', Boolean(url('PRIVACY_POLICY_URL')), 'Jurídico + Dirección');
check('URL de los términos de uso publicada', Boolean(url('TERMS_OF_USE_URL')), 'Jurídico + Dirección');
check('URL web para pedir la eliminación de cuenta (Google Play)', Boolean(url('ACCOUNT_DELETION_URL')), 'Dirección');

const pbx = read('ios/OfertasApp.xcodeproj/project.pbxproj');
check('Bundle ID de iOS definitivo (no el de la plantilla)', !pbx.includes('org.reactjs.native.example'), 'Dirección');
check('Equipo de Apple Developer configurado (DEVELOPMENT_TEAM)', /DEVELOPMENT_TEAM = [A-Z0-9]{10};/.test(pbx), 'Dirección');
const gradle = read('android/app/build.gradle');
check('applicationId de Android definitivo (no com.ofertasapp)', !/applicationId "com\.ofertasapp"/.test(gradle), 'Dirección');
const gradleProps = join(homedir(), '.gradle', 'gradle.properties');
check('Clave de subida de Google Play configurada fuera del repositorio',
  existsSync(gradleProps) && /BUZIOS_UPLOAD_STORE_FILE=/.test(read(gradleProps)) && !/LABORATORIO/i.test(read(gradleProps)), 'Dirección');

const flags = read('src/config/featureFlags.ts');
check('Sin pagos reales encendidos sin pasarela (REAL_PAYMENTS_ENABLED = false)', /REAL_PAYMENTS_ENABLED = false/.test(flags), 'Ingeniería');
check('Ofertas de ejemplo solo en desarrollo (DEMO_CATALOG_ENABLED = __DEV__)', /DEMO_CATALOG_ENABLED: boolean = __DEV__/.test(flags), 'Ingeniería');
check('Manifiesto de privacidad iOS declara los datos recogidos', /NSPrivacyCollectedDataTypeEmailAddress/.test(read('ios/OfertasApp/PrivacyInfo.xcprivacy')), 'Ingeniería');

for (const { label, ok, owner } of results) console.log(`${ok ? 'OK   ' : 'FALTA'}  ${label}${ok ? '' : `  [${owner}]`}`);
console.log(`
Además, en buziosflow antes de abrir al público (no lo comprueba este script):
  * simulated_payments_enabled = false mientras no haya pasarela: con pagos simulados cualquiera confirmaría reservas sin pagar.
  * Al menos un proveedor real aprobado con ofertas publicadas, o el catálogo de la build release estará vacío.
  * Cuenta de revisión para Apple/Google creada por el equipo (no ficticia en producción).`);
const missing = results.filter(result => !result.ok).length;
console.log(missing ? `\n${missing} requisito(s) pendientes` : '\nListo para enviar a revisión');
process.exit(missing ? 1 : 0);
