import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const __dirname = dirname(fileURLToPath(import.meta.url));
const serviceAccountPath = join(__dirname, '..', 'serviceAccountKey.json');

const OLD_DOMAIN = '@medicadelaciudad.com';
const NEW_DOMAIN = '@mediswift.com';

// 1. Iniciar Firebase Admin
const serviceAccount = JSON.parse(readFileSync(serviceAccountPath, 'utf8'));

const app = initializeApp({
  credential: cert(serviceAccount)
});

const auth = getAuth(app);
const db = getFirestore(app);

async function migrateEmails() {
  console.log(`Iniciando migración de correos de ${OLD_DOMAIN} a ${NEW_DOMAIN}...`);
  let nextPageToken;
  let updatedCount = 0;

  do {
    // Listar usuarios en lotes de 1000
    const listUsersResult = await auth.listUsers(1000, nextPageToken);
    
    for (const userRecord of listUsersResult.users) {
      if (userRecord.email && userRecord.email.endsWith(OLD_DOMAIN)) {
        const oldEmail = userRecord.email;
        const newEmail = oldEmail.replace(OLD_DOMAIN, NEW_DOMAIN);
        
        try {
          console.log(`Migrando usuario [${userRecord.uid}]: ${oldEmail} -> ${newEmail}`);
          
          // Actualizar en Firebase Auth
          await auth.updateUser(userRecord.uid, {
            email: newEmail
          });

          // Actualizar en Firestore (colección 'users')
          await db.collection('users').doc(userRecord.uid).update({
            email: newEmail
          });

          console.log(`  - Migración completada para ${newEmail}`);
          updatedCount++;
        } catch (error) {
          console.error(`  x Error migrando a ${newEmail}:`, error.message);
        }
      }
    }
    
    nextPageToken = listUsersResult.pageToken;
  } while (nextPageToken);

  console.log(`\n======================================`);
  console.log(`Migración finalizada. Usuarios actualizados: ${updatedCount}`);
  console.log(`======================================\n`);
}

migrateEmails()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('Error general durante la migración:', err);
    process.exit(1);
  });
