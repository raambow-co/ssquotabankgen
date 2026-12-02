import { initializeApp, getApps, getApp } from 'firebase/app';
import { 
  getFirestore, 
  collection, 
  doc, 
  getDocs, 
  getDoc, 
  setDoc, 
  deleteDoc, 
  onSnapshot, 
  query, 
  orderBy,
  writeBatch
} from 'firebase/firestore';
import {
  getAuth,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
  setPersistence,
  browserLocalPersistence
} from 'firebase/auth';

export const AUTHORIZED_UID = 'EfudOsKTcpeu9jEOfXsNKEOIdCI2';

export const firebaseConfig = {
  projectId: "srimaanquotationgen",
  appId: "1:345034889780:web:e3cbcc55418974d1d58861",
  storageBucket: "srimaanquotationgen.firebasestorage.app",
  apiKey: "AIzaSyBZB5TS80ze-ekTIpt2hTLavrY0WgKNW9Y",
  authDomain: "srimaanquotationgen.firebaseapp.com",
  messagingSenderId: "345034889780",
  measurementId: "G-8ESGEZ2PL4"
};

// Initialize Firebase safely (prevent re-initialization during HMR)
export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);

/**
 * Verify whether a Firebase user object matches the single authorized UID
 */
export const isAuthorizedUser = (user) => {
  return Boolean(user && user.uid === AUTHORIZED_UID);
};

/**
 * Convert Firebase Authentication error codes into clear user-facing messages
 */
export const getAuthErrorMessage = (error) => {
  const code = error?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email address or password. Please verify your credentials and try again.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Contact the administrator.';
    case 'auth/too-many-requests':
      return 'Too many failed sign-in attempts. Please wait a few minutes and try again.';
    case 'auth/network-request-failed':
      return 'Network error: Unable to reach Firebase Authentication. Check your internet connection.';
    case 'auth/unauthorized-uid':
      return 'Unauthorized access. This account is not permitted to access Srimaan Solar Quotation Generator.';
    default:
      return error?.message || 'Sign-in failed. Please try again.';
  }
};

/**
 * Sign in with Firebase Email/Password using browserLocalPersistence
 * Immediately signs out if authenticated UID does not match AUTHORIZED_UID
 */
export const loginWithEmailPassword = async (email, password) => {
  const trimmedEmail = String(email || '').trim();
  if (!trimmedEmail || !password) {
    return {
      success: false,
      code: 'auth/missing-credentials',
      error: 'Please enter both email address and password.'
    };
  }

  try {
    await setPersistence(auth, browserLocalPersistence);
    const credential = await signInWithEmailAndPassword(auth, trimmedEmail, password);

    if (!isAuthorizedUser(credential.user)) {
      await signOut(auth);
      return {
        success: false,
        code: 'auth/unauthorized-uid',
        error: 'Unauthorized access. This account is not permitted to access Srimaan Solar Quotation Generator.'
      };
    }

    return {
      success: true,
      user: credential.user
    };
  } catch (error) {
    return {
      success: false,
      code: error?.code || 'auth/unknown',
      error: getAuthErrorMessage(error)
    };
  }
};

/**
 * Sign out the active Firebase Authentication session
 */
export const logoutUser = async () => {
  try {
    await signOut(auth);
    return { success: true };
  } catch (error) {
    console.error('Error signing out:', error);
    return { success: false, error };
  }
};

/**
 * Subscribe to Firebase Authentication state changes and enforce AUTHORIZED_UID
 */
export const subscribeAuthState = ({ onAuthorized, onUnauthenticated, onUnauthorized }) => {
  setPersistence(auth, browserLocalPersistence).catch((err) => {
    console.warn('Auth persistence setup warning:', err);
  });

  return onAuthStateChanged(auth, async (user) => {
    if (!user) {
      if (onUnauthenticated) onUnauthenticated();
      return;
    }

    if (!isAuthorizedUser(user)) {
      try {
        await signOut(auth);
      } catch (err) {
        console.warn('Error signing out unauthorized user:', err);
      }
      if (onUnauthorized) {
        onUnauthorized('Unauthorized access. This account is not permitted to access Srimaan Solar Quotation Generator.');
      }
      return;
    }

    if (onAuthorized) onAuthorized(user);
  });
};

// Helper to remove any undefined fields before sending to Firestore
const sanitizeData = (data) => {
  return JSON.parse(JSON.stringify(data, (key, value) => {
    return value === undefined ? null : value;
  }));
};

/**
 * Check whether current active Firebase Auth session is authorized for Firestore access
 */
const assertAuthorizedFirestoreAccess = () => {
  const currentUser = auth.currentUser;
  if (!isAuthorizedUser(currentUser)) {
    return {
      authorized: false,
      error: new Error('Firestore operation blocked: unauthorized or unauthenticated session.')
    };
  }
  return { authorized: true, user: currentUser };
};

const safeTimestamp = (quote) => {
  if (!quote) return 0;
  const raw = quote.updatedAt || quote.date;
  if (!raw) return 0;
  if (typeof raw?.toDate === 'function') {
    const t = raw.toDate().getTime();
    return Number.isFinite(t) ? t : 0;
  }
  if (typeof raw === 'object' && typeof raw.seconds === 'number') {
    return raw.seconds * 1000 + Math.floor((raw.nanoseconds || 0) / 1e6);
  }
  const t = new Date(raw).getTime();
  if (Number.isFinite(t)) return t;
  // Handle DD/MM/YYYY if present
  const dmy = String(raw).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (dmy) {
    const parsed = new Date(`${dmy[3]}-${dmy[2]}-${dmy[1]}`).getTime();
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
};

/**
 * Merge cloud quotations with local quotations without overwriting newer unsynced offline edits
 */
export const mergeQuotationsPreferNewer = (localQuotes = [], cloudQuotes = []) => {
  const cloudById = new Map();
  (cloudQuotes || []).forEach((cq) => {
    if (cq && cq.id) {
      cloudById.set(String(cq.id), cq);
    }
  });

  const mergedMap = new Map();
  cloudById.forEach((cq, id) => {
    mergedMap.set(id, cq);
  });

  const pendingToPush = [];

  (localQuotes || []).forEach((lq) => {
    if (!lq || !lq.id) return;
    const id = String(lq.id);
    const cloudMatch = cloudById.get(id);

    if (!cloudMatch) {
      // Only preserve local-only record if it was created/edited locally pending sync
      if (lq._pendingCloudSync) {
        mergedMap.set(id, lq);
        pendingToPush.push(lq);
      }
      return;
    }

    if (lq._pendingCloudSync) {
      const localTs = safeTimestamp(lq);
      const cloudTs = safeTimestamp(cloudMatch);
      if (localTs >= cloudTs) {
        mergedMap.set(id, lq);
        pendingToPush.push(lq);
      }
    }
  });

  const merged = Array.from(mergedMap.values()).sort((a, b) => safeTimestamp(b) - safeTimestamp(a));
  return { merged, pendingToPush };
};

/**
 * Subscribe to real-time updates for all quotations (Authorized UID only)
 * @param {Function} onUpdate - callback (quotes, meta) when quotations change
 * @param {Function} onError - callback when error occurs
 * @returns {Function} unsubscribe function
 */
export const subscribeQuotations = (onUpdate, onError) => {
  const access = assertAuthorizedFirestoreAccess();
  if (!access.authorized) {
    if (onError) onError(access.error);
    return () => {};
  }

  try {
    const qCol = collection(db, 'quotations');
    return onSnapshot(
      qCol,
      (snapshot) => {
        if (!isAuthorizedUser(auth.currentUser)) {
          return;
        }
        const quotes = [];
        snapshot.forEach((docSnap) => {
          quotes.push({ ...docSnap.data(), id: docSnap.id });
        });
        quotes.sort((a, b) => safeTimestamp(b) - safeTimestamp(a));
        onUpdate(quotes, {
          fromCache: Boolean(snapshot.metadata?.fromCache),
          empty: snapshot.empty
        });
      },
      (error) => {
        console.warn('Firestore quotations listener error (using local cache):', error?.code || error?.message);
        if (onError) onError(error);
      }
    );
  } catch (error) {
    console.warn('Failed to subscribe to quotations:', error?.message);
    if (onError) onError(error);
    return () => {};
  }
};

/**
 * Save or update a single quotation in Cloud Firestore (Authorized UID only)
 */
export const saveQuotationToCloud = async (quotation) => {
  if (!quotation || !quotation.id) return { success: false, error: new Error('Invalid quotation') };
  const access = assertAuthorizedFirestoreAccess();
  if (!access.authorized) {
    return { success: false, error: access.error };
  }

  try {
    const cleanQuote = { ...quotation };
    delete cleanQuote._pendingCloudSync;

    const sanitized = sanitizeData({
      ...cleanQuote,
      updatedAt: quotation.updatedAt || new Date().toISOString()
    });
    const docRef = doc(db, 'quotations', String(quotation.id));
    await setDoc(docRef, sanitized, { merge: true });
    return { success: true };
  } catch (error) {
    console.error('Error saving quotation to Firestore:', error?.code || error?.message);
    return { success: false, error };
  }
};

/**
 * Delete a quotation from Cloud Firestore (Authorized UID only)
 */
export const deleteQuotationFromCloud = async (quotationId) => {
  if (!quotationId) return { success: false, error: new Error('Invalid quotation ID') };
  const access = assertAuthorizedFirestoreAccess();
  if (!access.authorized) {
    return { success: false, error: access.error };
  }

  try {
    const docRef = doc(db, 'quotations', String(quotationId));
    await deleteDoc(docRef);
    return { success: true };
  } catch (error) {
    console.error('Error deleting quotation from Firestore:', error?.code || error?.message);
    return { success: false, error };
  }
};

/**
 * Save master company and bank settings to Cloud Firestore (Authorized UID only)
 */
export const saveSettingsToCloud = async (settings) => {
  const access = assertAuthorizedFirestoreAccess();
  if (!access.authorized) {
    return { success: false, error: access.error };
  }

  try {
    const sanitized = sanitizeData({
      ...settings,
      updatedAt: new Date().toISOString()
    });
    const docRef = doc(db, 'settings', 'master');
    await setDoc(docRef, sanitized, { merge: true });
    return { success: true };
  } catch (error) {
    console.error('Error saving settings to Firestore:', error?.code || error?.message);
    return { success: false, error };
  }
};

/**
 * Subscribe to real-time updates for master settings (Authorized UID only)
 */
export const subscribeSettings = (onUpdate, onError) => {
  const access = assertAuthorizedFirestoreAccess();
  if (!access.authorized) {
    if (onError) onError(access.error);
    return () => {};
  }

  try {
    const docRef = doc(db, 'settings', 'master');
    return onSnapshot(
      docRef,
      (docSnap) => {
        if (!isAuthorizedUser(auth.currentUser)) {
          return;
        }
        if (docSnap.exists()) {
          onUpdate(docSnap.data());
        }
      },
      (error) => {
        console.warn('Firestore settings listener error:', error?.code || error?.message);
        if (onError) onError(error);
      }
    );
  } catch (error) {
    console.warn('Failed to subscribe to settings:', error?.message);
    if (onError) onError(error);
    return () => {};
  }
};

/**
 * Initial seed: ONLY if authorized AND confirmed server snapshot is empty (never on read/auth failure)
 */
export const seedInitialQuotationsIfEmpty = async (initialQuotes = [], snapshotMeta = null) => {
  const access = assertAuthorizedFirestoreAccess();
  if (!access.authorized) {
    return { success: false, seeded: false, error: access.error };
  }

  // Never trigger reseeding from an unconfirmed local cache snapshot
  if (snapshotMeta && snapshotMeta.fromCache) {
    return { success: false, seeded: false, skippedReason: 'snapshot_from_cache' };
  }

  try {
    const qCol = collection(db, 'quotations');
    const snapshot = await getDocs(qCol);
    // Double-check live snapshot emptiness and ensure not stale offline cache
    if (snapshot.metadata?.fromCache) {
      return { success: false, seeded: false, skippedReason: 'getDocs_from_cache' };
    }
    if (snapshot.empty && initialQuotes.length > 0) {
      console.log('Seeding initial quotations to Cloud Firestore...');
      const batch = writeBatch(db);
      initialQuotes.forEach(quote => {
        const cleanQuote = { ...quote };
        delete cleanQuote._pendingCloudSync;
        const docRef = doc(db, 'quotations', String(quote.id));
        batch.set(docRef, sanitizeData({
          ...cleanQuote,
          updatedAt: quote.updatedAt || new Date().toISOString()
        }));
      });
      await batch.commit();
      console.log('Initial quotations successfully seeded to Cloud Firestore!');
      return { success: true, seeded: true };
    }
    return { success: true, seeded: false };
  } catch (error) {
    // Explicit fail-safe: auth/network/permission failures NEVER trigger reseeding
    console.warn('Could not verify or seed Firestore quotations (no write performed):', error?.code || error?.message);
    return { success: false, seeded: false, error };
  }
};
