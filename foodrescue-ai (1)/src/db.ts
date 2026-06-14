import { initializeApp } from 'firebase/app';
import { getAuth, signInWithPopup, GoogleAuthProvider, User as AuthUser, onAuthStateChanged, signOut } from 'firebase/auth';
import { getFirestore, collection, doc, getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc, onSnapshot, query, where, Timestamp, getDocFromServer } from 'firebase/firestore';
import { FoodPackage, FoodOrder, UserProfile, FinanceTransaction, SupportMessage } from './types';
import firebaseConfig from '../firebase-applet-config.json';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

// Lazy initialization or dynamic setup of Firebase
let firebaseApp: any = null;
let firestoreDb: any = null;
let firebaseAuth: any = null;
let isFirebaseEnabled = false;

try {
  if (firebaseConfig && firebaseConfig.projectId) {
    firebaseApp = initializeApp(firebaseConfig);
    firestoreDb = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);
    firebaseAuth = getAuth(firebaseApp);
    isFirebaseEnabled = true;
    console.log("Firebase successfully initialized in db.ts with project ID:", firebaseConfig.projectId);
  }
} catch (e) {
  console.warn("Firebase config not loaded; falling back to local simulation.", e);
  isFirebaseEnabled = false;
}

export { firestoreDb, firebaseAuth, isFirebaseEnabled };

export function handleFirestoreError(error: any, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: firebaseAuth?.currentUser?.uid,
      email: firebaseAuth?.currentUser?.email,
      emailVerified: firebaseAuth?.currentUser?.emailVerified,
      isAnonymous: firebaseAuth?.currentUser?.isAnonymous,
      tenantId: firebaseAuth?.currentUser?.tenantId,
      providerInfo: firebaseAuth?.currentUser?.providerData?.map((provider: any) => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// CRITICAL CONSTRAINT: When the application initially boots, test the connection using getDocFromServer
async function validateFirebaseConnection() {
  if (!isFirebaseEnabled || !firestoreDb) return;
  try {
    await getDocFromServer(doc(firestoreDb, 'test', 'connection'));
    console.log("Firebase Connection verification completed successfully.");
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error("Please check your Firebase configuration. Client appears to be offline.");
    }
  }
}
validateFirebaseConnection();

// Low-profile Local Mock Database Engine with full localStorage persistence to ensure zero errors and flawless UX
const MOCK_STORAGE_KEYS = {
  USER: 'foodrescue_user',
  PACKAGES: 'foodrescue_packages',
  ORDERS: 'foodrescue_orders',
  TRANSACTIONS: 'foodrescue_transactions',
  SUPPORT: 'foodrescue_support'
};

// Seed packages if not exists
const DEFAULT_PACKAGES: FoodPackage[] = [
  {
    id: 'pkg-1',
    name: 'Mixed Bakery Surprise Bag',
    description: 'A delicious mix of fresh pastries, artisanal breads, and gourmet cookies from today\'s selection. We cannot tell you exactly what is inside, but we promise it is fresh and high quality!',
    price: 49.90,
    oldPrice: 150.00,
    discount: 66,
    category: 'Fırın',
    store: 'Sunshine Patisserie',
    distance: 0.8,
    time: 'Bugün, 18:30 - 19:30',
    stock: 3,
    co2Saved: 1.5,
    isFlash: false,
    flashTime: ''
  },
  {
    id: 'pkg-2',
    name: 'Sweet Delights Sürpriz',
    description: 'Sweet treats, macroon sets, eclairs, and lovely cakes left over in our display cases. Perfect with an afternoon tea!',
    price: 35.00,
    oldPrice: 120.00,
    discount: 71,
    category: 'Tatlı',
    store: 'Sweet Delights Patisserie',
    distance: 0.5,
    time: 'Bugün, 19:00 - 20:00',
    stock: 2,
    co2Saved: 1.2,
    isFlash: true,
    flashTime: '12 dk kaldı'
  },
  {
    id: 'pkg-3',
    name: 'Kentsel Salata',
    description: 'Organic delicious salad bowls, vegan proteins, and delicious greens designed for a fresh healthy day. Rescued to save the planet!',
    price: 30.00,
    oldPrice: 85.00,
    discount: 65,
    category: 'Yemek',
    store: 'Kentsel Salata Co',
    distance: 1.1,
    time: 'Bugün, 15:00 - 16:00',
    stock: 5,
    co2Saved: 0.8,
    isFlash: true,
    flashTime: '8 dk kaldı'
  },
  {
    id: 'pkg-4',
    name: 'Green Bakery Sürpriz Paket',
    description: 'Taze fırın ekmekleri, simitler, poğaçalar ve tatlı kurabiyelerle israfı önleyin. Günün şans paketi!',
    price: 45.00,
    oldPrice: 150.00,
    discount: 70,
    category: 'Fırın',
    store: 'Green Bakery',
    distance: 0.4,
    time: 'Teslim: 19:00-20:00',
    stock: 5,
    co2Saved: 1.2,
    isFlash: false,
    flashTime: ''
  },
  {
    id: 'pkg-5',
    name: 'Sağlıklı Kase Öğle Fazlası',
    description: 'Mutfak Atölyesi tarafından hazırlanan sağlıklı kâseler, bulgurlu ve kinoalı taze porsiyonlar.',
    price: 60.00,
    oldPrice: 180.00,
    discount: 67,
    category: 'Yemek',
    store: 'Mutfak Atölyesi',
    distance: 1.2,
    time: 'Teslim: 20:30-21:30',
    stock: 2,
    co2Saved: 1.8,
    isFlash: false,
    flashTime: ''
  }
];

const DEFAULT_ORDERS: FoodOrder[] = [
  {
    id: 'ord-101',
    userId: 'user-alex',
    packageId: 'pkg-4',
    packageName: 'Green Bakery Sürpriz Paket',
    store: 'Green Bakery',
    price: 35.00,
    co2Saved: 1.2,
    pickupTime: '10 Haz 2024, 19:00-20:00',
    status: 'completed',
    qrCode: 'Mixed Bakery Bag',
    createdAt: '2024-06-10T19:00:00.000Z'
  },
  {
    id: 'ord-102',
    userId: 'user-alex',
    packageId: 'pkg-3',
    packageName: 'Urban Salad Bowl',
    store: 'Mutfak Atölyesi',
    price: 45.00,
    co2Saved: 0.8,
    pickupTime: '8 Haz 2024, 20:30-21:30',
    status: 'completed',
    qrCode: 'Organic Grocer Bundle',
    createdAt: '2024-06-08T20:30:00.000Z'
  }
];

const DEFAULT_TRANSACTIONS: FinanceTransaction[] = [
  {
    id: 'tx-201',
    userId: 'user-alex',
    type: 'sale',
    name: 'Sürpriz Paket Satışı',
    amount: 45.00,
    createdAt: '2024-06-12T14:20:00.000Z'
  },
  {
    id: 'tx-202',
    userId: 'user-alex',
    type: 'sale',
    name: 'Mutfak Atölyesi Satışı',
    amount: 60.00,
    createdAt: '2024-06-11T18:45:00.000Z'
  },
  {
    id: 'tx-203',
    userId: 'user-alex',
    type: 'payout',
    name: 'Banka Transferi',
    amount: 2500.00,
    createdAt: '2024-06-10T09:00:00.000Z'
  }
];

const DEFAULT_USER: UserProfile = {
  id: 'user-alex',
  name: 'Alex Greenwell',
  email: 'alex@greenwell.com',
  level: 4,
  xp: 2450,
  role: 'customer'
};

function getLocalData<T>(key: string, defaultValue: T): T {
  const data = localStorage.getItem(key);
  if (!data) {
    localStorage.setItem(key, JSON.stringify(defaultValue));
    return defaultValue;
  }
  return JSON.parse(data);
}

function setLocalData<T>(key: string, value: T) {
  localStorage.setItem(key, JSON.stringify(value));
}

// Check Firebase connection
export async function testFirebaseConnection() {
  if (!isFirebaseEnabled) return false;
  try {
    const testDoc = await getDoc(doc(firestoreDb, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error("Please check your Firebase configuration.");
    }
    return false;
  }
}

export function subscribeToAuthChanges(callback: (user: AuthUser | null) => void) {
  if (isFirebaseEnabled && firebaseAuth) {
    return onAuthStateChanged(firebaseAuth, callback);
  }
  return () => {};
}

export async function signInWithGoogle(role: 'customer' | 'business' = 'customer'): Promise<UserProfile> {
  if (!isFirebaseEnabled || !firebaseAuth) {
    throw new Error('Firebase is not enabled');
  }
  const provider = new GoogleAuthProvider();
  const path = 'auth/google';
  try {
    const result = await signInWithPopup(firebaseAuth, provider);
    const fbUser = result.user;
    
    // Check if user profile already exists in Firestore users collection
    const userDocRef = doc(firestoreDb, 'users', fbUser.uid);
    const userSnap = await getDoc(userDocRef);
    let profile: UserProfile;
    
    if (userSnap.exists()) {
      profile = userSnap.data() as UserProfile;
    } else {
      profile = {
        id: fbUser.uid,
        name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Google User',
        email: fbUser.email || '',
        level: 1,
        xp: 150,
        role: role
      };
      await setDoc(userDocRef, profile);
    }
    
    setLocalData(MOCK_STORAGE_KEYS.USER, profile);
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    throw error;
  }
}

export async function signOutUser() {
  if (isFirebaseEnabled && firebaseAuth) {
    await signOut(firebaseAuth);
  }
  localStorage.removeItem('foodrescue_user');
}

// ── USER PROFILE METHODS ───────────────────────────────────────
export async function getCurrentUser(): Promise<UserProfile> {
  if (isFirebaseEnabled && firebaseAuth?.currentUser) {
    const path = `users/${firebaseAuth.currentUser.uid}`;
    try {
      const userDocRef = doc(firestoreDb, 'users', firebaseAuth.currentUser.uid);
      const userSnap = await getDoc(userDocRef);
      if (userSnap.exists()) {
        return userSnap.data() as UserProfile;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }
  return getLocalData<UserProfile>(MOCK_STORAGE_KEYS.USER, DEFAULT_USER);
}

export async function updateUserProfile(profile: Partial<UserProfile>): Promise<UserProfile> {
  const current = await getCurrentUser();
  const updated = { ...current, ...profile };
  
  if (isFirebaseEnabled && firebaseAuth?.currentUser) {
    const path = `users/${firebaseAuth.currentUser.uid}`;
    try {
      const userDocRef = doc(firestoreDb, 'users', firebaseAuth.currentUser.uid);
      await setDoc(userDocRef, updated, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
  
  setLocalData(MOCK_STORAGE_KEYS.USER, updated);
  return updated;
}

// ── FOOD PACKAGES METHODS ──────────────────────────────────────
export async function getPackages(): Promise<FoodPackage[]> {
  if (isFirebaseEnabled && firebaseAuth?.currentUser) {
    const path = 'packages';
    try {
      const q = query(collection(firestoreDb, 'packages'));
      const querySnapshot = await getDocs(q);
      const list: FoodPackage[] = [];
      querySnapshot.forEach((doc) => {
        list.push({ id: doc.id, ...doc.data() } as FoodPackage);
      });
      if (list.length > 0) return list;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }
  return getLocalData<FoodPackage[]>(MOCK_STORAGE_KEYS.PACKAGES, DEFAULT_PACKAGES);
}

export async function addPackage(pkg: Omit<FoodPackage, 'id'>): Promise<FoodPackage> {
  const packages = await getPackages();
  const newId = 'pkg-' + Date.now();
  const newPkg: FoodPackage = { id: newId, ...pkg };
  
  if (isFirebaseEnabled) {
    const path = `packages/${newId}`;
    try {
      await setDoc(doc(firestoreDb, 'packages', newId), pkg);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
  
  packages.unshift(newPkg);
  setLocalData(MOCK_STORAGE_KEYS.PACKAGES, packages);
  return newPkg;
}

export async function updatePackage(packageId: string, updates: Partial<FoodPackage>): Promise<FoodPackage> {
  const packages = await getPackages();
  const idx = packages.findIndex(p => p.id === packageId);
  if (idx !== -1) {
    packages[idx] = { ...packages[idx], ...updates };
    setLocalData(MOCK_STORAGE_KEYS.PACKAGES, packages);
    if (isFirebaseEnabled) {
      const path = `packages/${packageId}`;
      try {
        await updateDoc(doc(firestoreDb, 'packages', packageId), updates);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    }
    return packages[idx];
  }
  throw new Error('Package not found');
}

// ── ORDERS METHODS ─────────────────────────────────────────────
export async function getOrders(userId: string): Promise<FoodOrder[]> {
  if (isFirebaseEnabled && firebaseAuth?.currentUser) {
    const path = 'orders';
    try {
      const q = query(collection(firestoreDb, 'orders'), where('userId', '==', userId));
      const querySnapshot = await getDocs(q);
      const list: FoodOrder[] = [];
      querySnapshot.forEach((doc) => {
        list.push({ id: doc.id, ...doc.data() } as FoodOrder);
      });
      return list;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }
  const allOrders = getLocalData<FoodOrder[]>(MOCK_STORAGE_KEYS.ORDERS, DEFAULT_ORDERS);
  return allOrders.filter(o => o.userId === userId);
}

export async function createOrder(order: Omit<FoodOrder, 'id' | 'createdAt'>): Promise<FoodOrder> {
  const userId = order.userId;
  const orders = getLocalData<FoodOrder[]>(MOCK_STORAGE_KEYS.ORDERS, DEFAULT_ORDERS);
  const newId = 'ord-' + Date.now();
  const newOrder: FoodOrder = {
    id: newId,
    ...order,
    createdAt: new Date().toISOString()
  };
  
  if (isFirebaseEnabled) {
    const path = `orders/${newId}`;
    try {
      await setDoc(doc(firestoreDb, 'orders', newId), {
        ...order,
        createdAt: Timestamp.now()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
  
  orders.unshift(newOrder);
  setLocalData(MOCK_STORAGE_KEYS.ORDERS, orders);

  // Increase user XP
  const user = await getCurrentUser();
  await updateUserProfile({ xp: user.xp + 150 });
  
  return newOrder;
}

export async function getAllActiveOrders(): Promise<FoodOrder[]> {
  if (isFirebaseEnabled && firebaseAuth?.currentUser) {
    const path = 'orders';
    try {
      const q = query(collection(firestoreDb, 'orders'), where('status', '==', 'active'));
      const querySnapshot = await getDocs(q);
      const list: FoodOrder[] = [];
      querySnapshot.forEach((doc) => {
        list.push({ id: doc.id, ...doc.data() } as FoodOrder);
      });
      return list;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }
  return getLocalData<FoodOrder[]>(MOCK_STORAGE_KEYS.ORDERS, DEFAULT_ORDERS).filter(o => o.status === 'active');
}

export async function updateOrderStatus(orderId: string, status: 'active' | 'completed'): Promise<void> {
  const orders = getLocalData<FoodOrder[]>(MOCK_STORAGE_KEYS.ORDERS, DEFAULT_ORDERS);
  const index = orders.findIndex(o => o.id === orderId);
  if (index !== -1) {
    orders[index].status = status;
    setLocalData(MOCK_STORAGE_KEYS.ORDERS, orders);
  }

  if (isFirebaseEnabled) {
    const path = `orders/${orderId}`;
    try {
      await updateDoc(doc(firestoreDb, 'orders', orderId), { status });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
}

// ── TRANSACTIONS METHODS ────────────────────────────────────────
export async function getTransactions(): Promise<FinanceTransaction[]> {
  if (isFirebaseEnabled && firebaseAuth?.currentUser) {
    const path = 'transactions';
    try {
      const q = query(collection(firestoreDb, 'transactions'));
      const querySnapshot = await getDocs(q);
      const list: FinanceTransaction[] = [];
      querySnapshot.forEach((doc) => {
        list.push({ id: doc.id, ...doc.data() } as FinanceTransaction);
      });
      if (list.length > 0) return list;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }
  return getLocalData<FinanceTransaction[]>(MOCK_STORAGE_KEYS.TRANSACTIONS, DEFAULT_TRANSACTIONS);
}

export async function addTransaction(tx: Omit<FinanceTransaction, 'id' | 'createdAt'>): Promise<FinanceTransaction> {
  const txs = await getTransactions();
  const newId = 'tx-' + Date.now();
  const newTx: FinanceTransaction = {
    id: newId,
    ...tx,
    createdAt: new Date().toISOString()
  };
  
  if (isFirebaseEnabled) {
    const path = `transactions/${newId}`;
    try {
      await setDoc(doc(firestoreDb, 'transactions', newId), {
        ...tx,
        createdAt: Timestamp.now()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
  
  txs.unshift(newTx);
  setLocalData(MOCK_STORAGE_KEYS.TRANSACTIONS, txs);
  return newTx;
}

// ── SUPPORT METHODS ────────────────────────────────────────────
export async function sendSupportMessage(userId: string, message: string): Promise<SupportMessage> {
  const supportMsgs = getLocalData<SupportMessage[]>(MOCK_STORAGE_KEYS.SUPPORT, []);
  const newId = 'msg-' + Date.now();
  const newMsg: SupportMessage = {
    id: newId,
    userId,
    message,
    createdAt: new Date().toISOString()
  };
  
  if (isFirebaseEnabled) {
    const path = `supportMessages/${newId}`;
    try {
      await setDoc(doc(firestoreDb, 'supportMessages', newId), {
        userId,
        message,
        createdAt: Timestamp.now()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
  
  supportMsgs.unshift(newMsg);
  setLocalData(MOCK_STORAGE_KEYS.SUPPORT, supportMsgs);
  return newMsg;
}
