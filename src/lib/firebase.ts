import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { FirestoreErrorInfo, OperationType } from '../types/finance';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

let firestoreInstance: Firestore;
try {
  firestoreInstance = initializeFirestore(
    app,
    {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    },
    firebaseConfig.firestoreDatabaseId
  );
} catch {
  firestoreInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

export const db = firestoreInstance;

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function formatFriendlyError(err: unknown, fallback = 'ប្រតិបត្តិការមិនបានជោគជ័យទេ។ សូមព្យាយាមម្តងទៀត។'): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  let core = raw;
  if (raw.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string };
      if (parsed?.error) core = parsed.error;
    } catch {
      // Keep original message
    }
  }
  const lower = core.toLowerCase();
  if (lower.includes('missing or insufficient permissions') || lower.includes('permission-denied')) {
    return 'មិនទាន់មានសិទ្ធិរក្សាទុកទិន្នន័យ ឬទិន្នន័យមិនត្រឹមត្រូវតាមលក្ខខណ្ឌសុវត្ថិភាព។ សូមពិនិត្យការផ្ទៀងផ្ទាត់អ៊ីមែល ឬផ្ទុកកម្មវិធីឡើងវិញ។';
  }
  if (lower.includes('client is offline') || lower.includes('unavailable') || lower.includes('network')) {
    return 'មិនអាចភ្ជាប់ទៅកាន់ Cloud Database បានទេ។ សូមពិនិត្យអ៊ីនធឺណិតរបស់អ្នក។';
  }
  if (lower.includes('quota exceeded')) {
    return 'ដែនកំណត់ប្រើប្រាស់ប្រចាំថ្ងៃបានពេញហើយ។ សូមព្យាយាមម្តងទៀតនៅថ្ងៃស្អែក។';
  }
  return core || fallback;
}
