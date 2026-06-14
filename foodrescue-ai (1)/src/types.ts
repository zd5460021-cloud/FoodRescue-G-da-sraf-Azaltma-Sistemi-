export interface UserProfile {
  id: string;
  name: string;
  email: string;
  level: number;
  xp: number;
  role: 'customer' | 'business';
}

export interface FoodPackage {
  id: string;
  name: string;
  description: string;
  price: number;
  oldPrice: number;
  discount: number;
  category: string;
  store: string;
  distance: number;
  time: string;
  stock: number;
  co2Saved: number;
  isFlash: boolean;
  flashTime: string;
  image?: string;
}

export interface FoodOrder {
  id: string;
  userId: string;
  packageId: string;
  packageName: string;
  store: string;
  price: number;
  co2Saved: number;
  pickupTime: string;
  status: 'active' | 'completed';
  qrCode: string;
  createdAt: string;
}

export interface FinanceTransaction {
  id: string;
  userId: string;
  type: 'sale' | 'payout';
  name: string;
  amount: number;
  createdAt: string;
}

export interface SupportMessage {
  id: string;
  userId: string;
  message: string;
  createdAt: string;
}

export type AppLanguage = 'tr' | 'en' | 'de' | 'fr';

export type AppView =
  | 'splash'
  | 'auth'
  | 'home'
  | 'detail'
  | 'checkout'
  | 'orders'
  | 'profile'
  | 'settings'
  | 'support'
  | 'add-package'
  | 'store'
  | 'business'
  | 'analytics'
  | 'finance';
