import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Home as HomeIcon,
  MapPin,
  ClipboardList,
  User as UserIcon,
  ChevronLeft,
  Plus,
  Search,
  MessageSquare,
  Settings,
  LogOut,
  DollarSign,
  TrendingUp,
  X,
  Sparkles,
  Clock,
  ArrowRight,
  Share2,
  Camera,
  Check,
  Map,
  BadgeAlert,
  Award,
  ChevronRight,
  Lock,
  Compass
} from 'lucide-react';

import { translations } from './translations';
import {
  getCurrentUser,
  updateUserProfile,
  getPackages,
  addPackage,
  updatePackage,
  getOrders,
  createOrder,
  getTransactions,
  addTransaction,
  sendSupportMessage,
  signInWithGoogle,
  signOutUser,
  subscribeToAuthChanges,
  isFirebaseEnabled,
  getAllActiveOrders,
  updateOrderStatus
} from './db';
import { UserProfile, FoodPackage, FoodOrder, FinanceTransaction, AppView, AppLanguage } from './types';

export default function App() {
  // Navigation & User state
  const [view, setView] = useState<AppView>('splash');
  const [lang, setLang] = useState<AppLanguage>('tr');
  const [user, setUser] = useState<UserProfile | null>(null);
  
  // Data state
  const [packages, setPackages] = useState<FoodPackage[]>([]);
  const [orders, setOrders] = useState<FoodOrder[]>([]);
  const [transactions, setTransactions] = useState<FinanceTransaction[]>([]);
  const [selectedPackage, setSelectedPackage] = useState<FoodPackage | null>(null);
  
  // UI States
  const [categoryFilter, setCategoryFilter] = useState<string>('Tümü');
  const [priceSheetOpen, setPriceSheetOpen] = useState(false);
  const [distanceSheetOpen, setDistanceSheetOpen] = useState(false);
  const [categorySheetOpen, setCategorySheetOpen] = useState(false);
  const [ratingSheetOpen, setRatingSheetOpen] = useState(false);
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [termsModalOpen, setTermsModalOpen] = useState(false);
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [activeQrTitle, setActiveQrTitle] = useState('');
  
  // Payment variables
  const [selectedPaymentOpt, setSelectedPaymentOpt] = useState<'apple' | 'visa' | 'points'>('apple');
  const [paymentProcessing, setPaymentProcessing] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  
  // Active Order timers
  const [ticks, setTicks] = useState(0);

  // Auth form variables
  const [isLoginTab, setIsLoginTab] = useState(true);
  const [authEmail, setAuthEmail] = useState('alex@greenwell.com');
  const [authPassword, setAuthPassword] = useState('123456');
  const [authName, setAuthName] = useState('Alex Greenwell');
  const [authRole, setAuthRole] = useState<'customer' | 'business'>('customer');

  // New Listing variables
  const [newPkgName, setNewPkgName] = useState('');
  const [newPkgDesc, setNewPkgDesc] = useState('');
  const [newPkgPrice, setNewPkgPrice] = useState('');
  const [newPkgCategory, setNewPkgCategory] = useState('Fırın');

  // Search/Filters support
  const [supportSearchQuery, setSupportSearchQuery] = useState('');
  const [supportMsgText, setSupportMsgText] = useState('');
  const [faqOpenIndex, setFaqOpenIndex] = useState<number | null>(null);

  // Business Follow State
  const [isFollowingStore, setIsFollowingStore] = useState(false);

  // AI Recomendation state
  const [aiProcessing, setAiProcessing] = useState(false);
  const [aiApplied, setAiApplied] = useState(false);

  // QR Code Camera scanner states
  const [isScanningMode, setIsScanningMode] = useState(false);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const [scanOrdersList, setScanOrdersList] = useState<FoodOrder[]>([]);
  const [scanSuccessMessage, setScanSuccessMessage] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // QR Scanner stream effect
  useEffect(() => {
    let activeStream: MediaStream | null = null;
    
    async function startCamera() {
      if (!isScanningMode) return;
      try {
        setScannerError(null);
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } }
        });
        activeStream = stream;
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        
        // Fetch current active orders
        const activeOrders = await getAllActiveOrders();
        setScanOrdersList(activeOrders);
      } catch (err: any) {
        console.error("Camera access failed:", err);
        setScannerError(
          lang === 'tr' 
            ? "Kamera erişimine izin verilmedi veya kamera bulunamadı. Lütfen tarayıcı izinlerini kontrol edin."
            : "Camera access was denied or no camera was found. Please verify your browser permissions."
        );
        const activeOrders = await getAllActiveOrders();
        setScanOrdersList(activeOrders);
      }
    }

    if (isScanningMode) {
      startCamera();
    } else {
      stopCamera();
    }

    return () => {
      stopCamera();
    };

    function stopCamera() {
      if (activeStream) {
        activeStream.getTracks().forEach(track => track.stop());
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
    }
  }, [isScanningMode, lang]);

  // Map Filter State
  const [mapSelectedPin, setMapSelectedPin] = useState<{title: string, desc: string, price: string} | null>(null);

  // Load language settings from localStorage on mount
  useEffect(() => {
    const savedLang = localStorage.getItem('appLang') as AppLanguage;
    if (savedLang) {
      setLang(savedLang);
    }
  }, []);

  // Sync state modifications
  const t = useMemo(() => translations[lang] || translations['tr'], [lang]);

  // Load initial database records
  useEffect(() => {
    async function initData() {
      const dbUser = await getCurrentUser();
      setUser(dbUser);
      const dbPkgs = await getPackages();
      setPackages(dbPkgs);
      if (dbUser) {
        const dbOrders = await getOrders(dbUser.id);
        setOrders(dbOrders);
      }
      const dbTxs = await getTransactions();
      setTransactions(dbTxs);
    }
    initData();
  }, [view]);

  // Subscribe to real-time Firebase Auth developments
  useEffect(() => {
    const unsubscribe = subscribeToAuthChanges(async (fbUser) => {
      if (fbUser) {
        const dbUser = await getCurrentUser();
        setUser(dbUser);
      }
    });
    return () => unsubscribe();
  }, []);

  // Clock ticks for active timers
  useEffect(() => {
    const timer = setInterval(() => {
      setTicks(prev => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Format active timers dynamically
  const activeTimer1 = useMemo(() => {
    const totalSecs = 888 - ticks;
    if (totalSecs <= 0) return '00:00';
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  }, [ticks]);

  const activeTimer2 = useMemo(() => {
    const totalSecs = 2526 - ticks;
    if (totalSecs <= 0) return '00:00';
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  }, [ticks]);

  // Database actions triggers
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoginTab) {
      let loggedUser: UserProfile = {
        id: authEmail === 'alex@greenwell.com' ? 'user-alex' : 'user-' + Date.now(),
        name: authEmail === 'alex@greenwell.com' ? 'Alex Greenwell' : authEmail.split('@')[0],
        email: authEmail,
        level: authEmail === 'alex@greenwell.com' ? 4 : 1,
        xp: authEmail === 'alex@greenwell.com' ? 2450 : 100,
        role: authRole
      };
      await updateUserProfile(loggedUser);
      setUser(loggedUser);
    } else {
      let registeredUser: UserProfile = {
        id: 'user-' + Date.now(),
        name: authName,
        email: authEmail,
        level: 1,
        xp: 150,
        role: authRole
      };
      await updateUserProfile(registeredUser);
      setUser(registeredUser);
    }
    setView('home');
  };

  const handleGoogleSignIn = async () => {
    try {
      const googleUser = await signInWithGoogle(authRole);
      setUser(googleUser);
      setView('home');
    } catch (err: any) {
      console.error("Google login failed", err);
      alert(lang === 'tr' ? 'Google ile giriş başarısız oldu.' : 'Google sign-in failed.');
    }
  };

  const handleCreatePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPkgName || !newPkgPrice) return;
    const priceNum = parseFloat(newPkgPrice);
    const mockOldPrice = parseFloat((priceNum * 3).toFixed(2));
    const mockDiscount = 66;

    const added = await addPackage({
      name: newPkgName,
      description: newPkgDesc || 'Günün taze lezzetleri israftan kurtarılmak üzere süpriz pakette.',
      price: priceNum,
      oldPrice: mockOldPrice,
      discount: mockDiscount,
      category: newPkgCategory,
      store: 'Green Bakery',
      distance: 0.4,
      time: 'Bugün, 18:30 - 19:30',
      stock: 4,
      co2Saved: 1.2,
      isFlash: false,
      flashTime: ''
    });

    setPackages(prev => [added, ...prev]);
    alert(lang === 'tr' ? 'Paket Başarıyla Oluşturuldu!' : 'Package Created Successfully!');
    setNewPkgName('');
    setNewPkgDesc('');
    setNewPkgPrice('');
    setView('business');
  };

  const handleCheckoutConfirm = async () => {
    if (!selectedPackage || !user) return;
    setPaymentProcessing(true);
    setPaymentSuccess(false);

    // Dynamic delay for real checkout transaction
    setTimeout(async () => {
      setPaymentProcessing(true);
      setPaymentSuccess(true);
      
      const newOrder = await createOrder({
        userId: user.id,
        packageId: selectedPackage.id,
        packageName: selectedPackage.name,
        store: selectedPackage.store,
        price: selectedPackage.price,
        co2Saved: selectedPackage.co2Saved,
        pickupTime: selectedPackage.time,
        status: 'active',
        qrCode: selectedPackage.name
      });

      // Register business transaction
      await addTransaction({
        userId: user.id,
        type: 'sale',
        name: `${selectedPackage.name} Satışı`,
        amount: selectedPackage.price
      });

      // Deduct stock
      const updatedPkgs = packages.map(p => {
        if (p.id === selectedPackage.id) {
          return { ...p, stock: Math.max(0, p.stock - 1) };
        }
        return p;
      });
      setPackages(updatedPkgs);

      // Refresh orders
      const updatedOrders = await getOrders(user.id);
      setOrders(updatedOrders);

      setTimeout(() => {
        setPaymentProcessing(false);
        setPaymentSuccess(false);
        setView('orders');
      }, 1500);
    }, 2000);
  };

  const handleSupportMsgSubmit = async () => {
    if (!supportMsgText || !user) {
      alert(lang === 'tr' ? 'Lütfen bir mesaj yazın.' : 'Please write a message.');
      return;
    }
    await sendSupportMessage(user.id, supportMsgText);
    alert(t.msg_sent);
    setSupportMsgText('');
    setSupportModalOpen(false);
  };

  const applyAIRecommendation = () => {
    setAiProcessing(true);
    setAiApplied(false);
    setTimeout(async () => {
      // Create packages natively
      const p1 = await addPackage({
        name: 'Sürpriz Pasta Paketi (AI)',
        description: 'AI recommendation: Sweet morning pastry surplus.',
        price: 49.90,
        oldPrice: 150.00,
        discount: 66,
        category: 'Tatlı',
        store: 'Green Bakery',
        distance: 0.4,
        time: 'Teslim: 18:30-19:30',
        stock: 2,
        co2Saved: 1.5,
        isFlash: false,
        flashTime: ''
      });
      const p2 = await addPackage({
        name: 'Ekşi Mayalı Ekmek (AI)',
        description: 'AI recommendation: High value surplus loaves.',
        price: 35.00,
        oldPrice: 105.00,
        discount: 66,
        category: 'Fırın',
        store: 'Green Bakery',
        distance: 0.4,
        time: 'Teslim: 19:00-20:00',
        stock: 3,
        co2Saved: 1.2,
        isFlash: false,
        flashTime: ''
      });
      
      setPackages(prev => [p1, p2, ...prev]);
      setAiProcessing(false);
      setAiApplied(true);
    }, 2000);
  };

  const handleLanguageUpdate = (selectedLang: AppLanguage) => {
    setLang(selectedLang);
    localStorage.setItem('appLang', selectedLang);
    setLangModalOpen(false);
  };

  const handleProfileUpdate = async (name: string, email: string) => {
    if (!user) return;
    const updated = await updateUserProfile({ name, email });
    setUser(updated);
    setProfileModalOpen(false);
    alert(lang === 'tr' ? 'Profil başarıyla güncellendi!' : 'Profile updated successfully!');
  };

  // Category Filtering computed packages
  const filteredPackages = useMemo(() => {
    if (categoryFilter === 'Tümü') return packages;
    return packages.filter(p => p.category === categoryFilter);
  }, [packages, categoryFilter]);

  // Sum active carbon saves
  const cumulativeCarbon = useMemo(() => {
    return 12450 + (orders.length * 1.5);
  }, [orders]);

  // Support FAQs mapping
  const faqs = [
    { q: lang === 'tr' ? 'Sürpriz paket içeriğinde ne var?' : 'What is inside the surprise bags?', a: lang === 'tr' ? 'Sürpriz paketler, işletmelerin o günkü ihtiyaç fazlası taze gıdalarından oluşur. İçeriği her gün değişmektedir.' : 'Surprise bags consist of surplus fresh food offered at a massive discount near closing time.' },
    { q: lang === 'tr' ? 'Siparişi nasıl teslim alırım?' : 'How do I pick up my order?', a: lang === 'tr' ? 'Ödeme sonrası aktif sipariş ekranındaki QR kodunu fırın/restorandaki kasiyere göstererek paketi alabilirsiniz.' : 'Simply head to the eatery during the specified pickup window and present your digital QR code.' },
    { q: lang === 'tr' ? 'İade politikası nedir?' : 'What is the refund policy?', a: lang === 'tr' ? 'Gıda güvenliği standartları gereği sürpriz gıda paketlerinde iade veya değişim yapılamamaktadır.' : 'Due to hygiene and food safety standards, surplus bags cannot be returned or refunded.' }
  ];

  const handleReorder = async (pName: string, pPrice: number, pStore: string) => {
    if (!user) return;
    const randomPkg = packages.find(p => p.store === pStore) || packages[0];
    setSelectedPackage(randomPkg);
    setView('checkout');
  };

  return (
    <div className="min-h-screen w-full bg-slate-900 flex flex-col items-center justify-center p-0 md:p-6 select-none overflow-hidden relative font-sans">
      
      {/* Immersive backdrop assets */}
      <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-green-950 via-slate-950 to-black z-0 pointer-events-none opacity-40"></div>
      
      {/* Main Container */}
      <div className="relative z-10 w-full max-w-[385px] h-full md:h-[840px] bg-slate-950 rounded-none md:rounded-[44px] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9)] overflow-hidden border-0 md:border-8 border-slate-800 flex flex-col">
        
        {/* Mobile Mockup Indicators */}
        <div className="hidden md:flex absolute top-0 left-1/2 -translate-x-1/2 w-[160px] h-[30px] bg-slate-800 rounded-b-2xl z-[999] justify-center items-end pb-1.5 shrink-0">
          <div className="w-12 h-3 bg-black rounded-full border border-slate-700"></div>
        </div>

        {/* View Router with Nice Transitions */}
        <div className="flex-1 overflow-y-auto no-scrollbar relative bg-slate-50 flex flex-col text-slate-800 pt-6 md:pt-8">
          <AnimatePresence mode="wait">
            
            {/* VIEW 1: SPLASH SCREEN */}
            {view === 'splash' && (
              <motion.div
                key="splash"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 flex flex-col items-center justify-between p-8 text-center bg-white"
              >
                <div className="my-auto flex flex-col items-center">
                  <motion.div
                    animate={{ y: [0, -10, 0] }}
                    transition={{ repeat: Infinity, duration: 2.5 }}
                    className="text-7xl mb-6 bg-green-50 w-24 h-24 rounded-full flex items-center justify-center border border-green-100 shadow-sm"
                  >
                    🥗
                  </motion.div>
                  <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 bg-gradient-to-r from-green-600 to-green-800 bg-clip-text text-transparent">
                    FoodRescue AI
                  </h1>
                  <p className="mt-4 text-sm text-slate-500 max-w-xs leading-relaxed">
                    Yapay zeka analizleri ile gıda israfını önleyen ve taze lezzetleri uygun fiyatla kapınıza getiren akıllı kurtarma platformu.
                  </p>
                </div>
                <button
                  onClick={() => setView('auth')}
                  className="w-full bg-gradient-to-r from-green-600 to-emerald-700 text-white py-4.5 rounded-2xl font-semibold tracking-wide shadow-lg shadow-green-600/25 active:scale-[0.98] transition-all cursor-pointer"
                >
                  Uygulamayı Başlat
                </button>
              </motion.div>
            )}

            {/* VIEW 2: AUTH VIEW */}
            {view === 'auth' && (
              <motion.div
                key="auth"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="absolute inset-0 p-6 flex flex-col justify-between bg-white overflow-y-auto no-scrollbar"
              >
                <div className="flex flex-col">
                  <div className="text-center mt-6">
                    <span className="text-5xl">🌱</span>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-2">FoodRescue AI</h2>
                    <p className="text-xs text-slate-500 mt-1">{t.tagline}</p>
                  </div>

                  {/* Tabs */}
                  <div className="flex bg-slate-100 p-1.5 rounded-xl mt-8">
                    <button
                      type="button"
                      onClick={() => setIsLoginTab(true)}
                      className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-all ${
                        isLoginTab ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                      }`}
                    >
                      Giriş Yap
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsLoginTab(false)}
                      className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-all ${
                        !isLoginTab ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                      }`}
                    >
                      Kayıt Ol
                    </button>
                  </div>

                  {/* Auth Form */}
                  <form onSubmit={handleAuthSubmit} className="mt-8 space-y-4">
                    {!isLoginTab && (
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 ml-1 mb-1">Ad Soyad</label>
                        <input
                          type="text"
                          required
                          value={authName}
                          onChange={e => setAuthName(e.target.value)}
                          className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-green-600 focus:bg-white transition"
                        />
                      </div>
                    )}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 ml-1 mb-1">E-posta Adresi</label>
                      <input
                        type="email"
                        required
                        value={authEmail}
                        onChange={e => setAuthEmail(e.target.value)}
                        className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-green-600 focus:bg-white transition"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 ml-1 mb-1">Şifre</label>
                      <input
                        type="password"
                        required
                        value={authPassword}
                        onChange={e => setAuthPassword(e.target.value)}
                        className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-green-600 focus:bg-white transition font-mono"
                      />
                    </div>

                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 mt-2">
                      <span className="block text-xs font-bold text-slate-700 mb-2">Giriş Türü:</span>
                      <div className="flex gap-4">
                        <label className="flex items-center gap-2 text-xs text-slate-600 font-semibold cursor-pointer">
                          <input
                            type="radio"
                            name="userRole"
                            checked={authRole === 'customer'}
                            onChange={() => setAuthRole('customer')}
                            className="text-green-600 border-slate-300 focus:ring-green-500"
                          />
                          Müşteri
                        </label>
                        <label className="flex items-center gap-2 text-xs text-slate-600 font-semibold cursor-pointer">
                          <input
                            type="radio"
                            name="userRole"
                            checked={authRole === 'business'}
                            onChange={() => setAuthRole('business')}
                            className="text-green-600 border-slate-300 focus:ring-green-500"
                          />
                          İşletme (Fırın vb)
                        </label>
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full mt-6 bg-gradient-to-r from-green-600 to-emerald-700 text-white py-4 rounded-xl font-semibold hover:opacity-95 transition tracking-wide shadow-md"
                    >
                      {isLoginTab ? 'Giriş Yap ➔' : 'Hesap Oluştur ➔'}
                    </button>

                    {isFirebaseEnabled && (
                      <div className="mt-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <hr className="w-1/3 border-slate-250" />
                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">veya</span>
                          <hr className="w-1/3 border-slate-250" />
                        </div>
                        <button
                          type="button"
                          onClick={handleGoogleSignIn}
                          className="w-full bg-white border border-slate-200 text-slate-700 py-3.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 hover:bg-slate-50 transition shadow-sm active:scale-[0.98] cursor-pointer"
                        >
                          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                            <path
                              fill="#4285F4"
                              d="M22.56 12.25c0-.78-.07-1.53-.18-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                            />
                            <path
                              fill="#34A853"
                              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                            />
                            <path
                              fill="#FBBC05"
                              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                            />
                            <path
                              fill="#EA4335"
                              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                            />
                          </svg>
                          Google ile Giriş Yap
                        </button>
                      </div>
                    )}
                  </form>
                </div>
              </motion.div>
            )}

            {/* VIEW 3: HOME VIEW */}
            {view === 'home' && (
              <motion.div
                key="home"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 pb-[80px] bg-slate-50 overflow-y-auto no-scrollbar flex flex-col"
              >
                {/* Header navbar */}
                <div className="flex justify-between items-center px-4 pt-1 pb-3 shrink-0">
                  <div className="cursor-pointer" onClick={() => setView('settings')}>
                    <p className="text-xs text-slate-400 font-medium tracking-wide">📍 Kadıköy, İstanbul ∨</p>
                    <h3 className="text-lg font-bold text-green-700 tracking-tight flex items-center gap-1">
                      {t.title}
                    </h3>
                  </div>
                  <div className="flex gap-2.5">
                    {user?.role === 'business' && (
                      <button
                        onClick={() => setView('business')}
                        className="bg-emerald-50 text-emerald-800 text-xs px-2.5 py-1.5 rounded-lg font-bold border border-emerald-100 flex items-center gap-1 active:scale-95 transition"
                      >
                        <Settings className="w-3 h-3" /> Dashboard
                      </button>
                    )}
                    <button
                      onClick={() => setView('settings')}
                      className="w-9 h-9 bg-white border border-slate-100 rounded-xl shadow-sm flex items-center justify-center text-slate-600"
                    >
                      🔔
                    </button>
                  </div>
                </div>

                {/* Impact Card */}
                <div
                  onClick={() => setView('profile')}
                  className="mx-4 bg-gradient-to-br from-green-600 to-emerald-800 text-white p-5 rounded-[22px] shadow-lg shadow-green-600/15 cursor-pointer hover:shadow-xl transition-all"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-green-100 flex items-center gap-1">
                        🌱 {t.community_impact}
                      </p>
                      <h2 className="text-2xl font-black mt-2 font-sans tracking-tight">
                        {cumulativeCarbon.toLocaleString()} kg
                      </h2>
                    </div>
                    <span className="text-3xl">🥗</span>
                  </div>
                  <p className="text-xs opacity-90 mt-2 leading-relaxed">
                    {t.total_carbon_saved}
                  </p>
                </div>

                {/* Filter Scroll buttons */}
                <div className="flex gap-2.5 py-4 px-4 overflow-x-auto no-scrollbar">
                  <button
                    onClick={() => setPriceSheetOpen(true)}
                    className="px-4 py-2 bg-white border border-slate-200/60 rounded-full text-xs font-bold text-slate-700 tracking-wide hover:bg-slate-50 transition shrink-0"
                  >
                    Fiyat ∨
                  </button>
                  <button
                    onClick={() => setDistanceSheetOpen(true)}
                    className="px-4 py-2 bg-white border border-slate-200/60 rounded-full text-xs font-bold text-slate-700 tracking-wide hover:bg-slate-50 transition shrink-0"
                  >
                    Mesafe ∨
                  </button>
                  <button
                    onClick={() => setCategorySheetOpen(true)}
                    className="px-4 py-2 bg-white border border-slate-200/60 rounded-full text-xs font-bold text-slate-700 tracking-wide hover:bg-slate-50 transition shrink-0"
                  >
                    Kategori ∨
                  </button>
                  <button
                    onClick={() => setRatingSheetOpen(true)}
                    className="px-4 py-2 bg-white border border-slate-200/60 rounded-full text-xs font-bold text-slate-700 tracking-wide hover:bg-slate-50 transition shrink-0"
                  >
                    Puan ∨
                  </button>
                </div>

                {/* Categories title */}
                <div className="text-sm font-extrabold text-slate-900 px-4 mb-3 uppercase tracking-wider">
                  {t.categories}
                </div>
                
                {/* Categories container list */}
                <div className="grid grid-cols-4 gap-2.5 px-4 mb-6 shrink-0">
                  {[
                    { label: t.surprise_bag, icon: '🛍️', val: 'Tümü' },
                    { label: t.bakery, icon: '🥐', val: 'Fırın' },
                    { label: t.meals, icon: '🍴', val: 'Yemek' },
                    { label: t.dessert, icon: '🍦', val: 'Tatlı' }
                  ].map((cat, i) => (
                    <div
                      key={i}
                      onClick={() => setCategoryFilter(cat.val)}
                      className={`flex flex-col items-center p-3 rounded-2xl cursor-pointer border border-slate-100 transition-all ${
                        categoryFilter === cat.val ? 'bg-green-600 text-white shadow-md' : 'bg-white text-slate-600'
                      }`}
                    >
                      <span className="text-2xl mb-1">{cat.icon}</span>
                      <span className="text-[10px] font-bold text-center leading-none mt-1">{cat.label}</span>
                    </div>
                  ))}
                </div>

                {/* Flash Deals countdown header */}
                <div className="flex justify-between items-center px-4 mb-3">
                  <div className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                    {t.flash_deals}
                  </div>
                  <span className="text-xs text-green-600 font-bold cursor-pointer hover:underline" onClick={() => setView('detail')}>
                    {t.see_all}
                  </span>
                </div>

                {/* Flash Deals Horizontal Carousel */}
                <div className="flex gap-4 px-4 overflow-x-auto no-scrollbar pb-3 shrink-0">
                  {filteredPackages.filter(p => p.isFlash).map((pkg) => (
                    <div
                      key={pkg.id}
                      onClick={() => {
                        setSelectedPackage(pkg);
                        setView('detail');
                      }}
                      className="min-w-[240px] bg-white border border-slate-150 rounded-2xl p-4 shadow-sm relative cursor-pointer hover:shadow transition"
                    >
                      <div className="flex items-center gap-1.5 text-xs text-red-600 font-bold mb-2">
                        <Clock className="w-3.5 h-3.5" /> 
                        <span>{pkg.flashTime || '⏱️ Limited'}</span>
                      </div>
                      <h4 className="font-extrabold text-slate-900 text-sm">{pkg.name}</h4>
                      <p className="text-xs text-slate-400 mt-1">{pkg.store}</p>
                      
                      <div className="flex justify-between items-center mt-3">
                        <div className="font-bold text-green-700 text-sm">
                          <span className="text-xs line-through text-slate-400 mr-2 font-normal">
                            {pkg.oldPrice.toFixed(2)} TL
                          </span>
                          {pkg.price.toFixed(2)} TL
                        </div>
                        <span className="text-[10px] bg-red-50 text-red-750 font-bold px-1.5 py-0.5 rounded">
                          -{pkg.discount}%
                        </span>
                      </div>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedPackage(pkg);
                          setView('checkout');
                        }}
                        className="w-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold py-2 rounded-xl mt-3 transition"
                      >
                        {t.reserve_now}
                      </button>
                    </div>
                  ))}
                </div>

                {/* Offers Near You Title */}
                <div className="text-sm font-extrabold text-slate-900 px-4 mt-4 mb-3 uppercase tracking-wider">
                  {t.offers_near_you}
                </div>

                {/* List container */}
                <div className="px-4 space-y-4 pb-4">
                  {filteredPackages.filter(p => !p.isFlash).map((pkg) => (
                    <div
                      key={pkg.id}
                      onClick={() => {
                        setSelectedPackage(pkg);
                        setView('detail');
                      }}
                      className="bg-white border border-slate-150/80 rounded-2xl p-4 shadow-sm cursor-pointer hover:shadow transition relative"
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="font-extrabold text-slate-900 text-sm">{pkg.name}</h4>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {pkg.category} • 📍 {pkg.distance} km
                          </p>
                        </div>
                        <span className="text-xs bg-green-50 text-green-750 font-black px-2 py-1 rounded-lg">
                          ⭐ 4.8
                        </span>
                      </div>

                      <div className="flex justify-between items-baseline mt-2.5">
                        <div className="text-sm font-bold text-green-700">
                          <span className="text-xs line-through text-slate-300 mr-2 font-normal">
                            {pkg.oldPrice.toFixed(2)} TL
                          </span>
                          {pkg.price.toFixed(2)} TL
                        </div>
                        <span className="text-xs text-amber-600 font-bold">
                          {pkg.stock > 0 ? `Son ${pkg.stock} Adet` : 'Tükendi'}
                        </span>
                      </div>

                      <p className="text-[11px] text-red-600 font-semibold mt-2 flex items-center gap-1">
                        🕒 {pkg.time}
                      </p>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedPackage(pkg);
                          setView('checkout');
                        }}
                        className="w-full bg-green-600 hover:bg-green-700 text-white text-xs font-bold py-2.5 rounded-xl mt-3.5 tracking-wide shadow-sm transition"
                      >
                        {t.reserve_now}
                      </button>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {/* VIEW 4: PRODUCT DETAIL VIEW */}
            {view === 'detail' && selectedPackage && (
              <motion.div
                key="detail"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="absolute inset-0 pb-[80px] bg-slate-100 overflow-y-auto no-scrollbar flex flex-col"
              >
                {/* Visual Cover banner */}
                <div className="relative h-[240px] bg-amber-100 flex items-center justify-center shrink-0 text-7xl select-none">
                  {selectedPackage.category === 'Fırın' && '🍞🥖'}
                  {selectedPackage.category === 'Yemek' && '🍴🥗'}
                  {selectedPackage.category === 'Tatlı' && '🍦🧁'}
                  
                  {/* Top floating back button */}
                  <div className="absolute top-4 left-4 right-4 flex justify-between">
                    <button
                      onClick={() => setView('home')}
                      className="w-9 h-9 bg-white/80 rounded-full flex items-center justify-center text-slate-800 shadow"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <div className="flex gap-2">
                      <button onClick={() => setView('home')} className="w-9 h-9 bg-white/80 rounded-full flex items-center justify-center text-slate-800 shadow">
                        🏠
                      </button>
                      <button onClick={() => alert('Bağlantı kopyalandı!')} className="w-9 h-9 bg-white/80 rounded-full flex items-center justify-center text-slate-800 shadow">
                        🔗
                      </button>
                    </div>
                  </div>

                  <span className="absolute bottom-4 left-4 bg-green-700 text-white text-[10px] font-bold px-2.5 py-1 rounded-full shadow-sm">
                    🌲 {selectedPackage.co2Saved} kg Carbon Saved
                  </span>
                  <span className="absolute bottom-4 right-4 bg-amber-500 text-white text-[10px] font-bold px-2.5 py-1 rounded-full shadow-sm">
                    Stock: {selectedPackage.stock}
                  </span>
                </div>

                {/* Content body detail */}
                <div className="bg-white rounded-t-[30px] -mt-6 p-5 flex-1 flex flex-col">
                  <h1 className="text-xl font-extrabold text-slate-950 mt-1">{selectedPackage.name}</h1>
                  <span
                    onClick={() => setView('store')}
                    className="text-green-600 font-bold text-sm mt-1.5 cursor-pointer hover:underline"
                  >
                    🏪 {selectedPackage.store}
                  </span>

                  {/* Stats line */}
                  <div className="flex items-center gap-3 py-3 border-b border-slate-100 mt-2">
                    <span className="bg-green-50 text-green-700 font-black text-xs px-2 py-0.5 rounded">
                      ⭐ 4.8
                    </span>
                    <span className="text-xs text-slate-400 underline cursor-pointer" onClick={() => setView('store')}>
                      (124 değerlendirme)
                    </span>
                    <span className="text-slate-200">|</span>
                    <span className="text-xs text-slate-500 font-medium">📍 {selectedPackage.distance} km uzakta</span>
                  </div>

                  {/* Description segment */}
                  <h2 className="text-sm font-bold text-slate-900 mt-4 uppercase tracking-wider">İçinde ne var?</h2>
                  <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                    {selectedPackage.description}
                  </p>

                  {/* Pickup specifications */}
                  <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100 flex items-center gap-3 mt-4">
                    <span className="text-2xl">⏳</span>
                    <div>
                      <p className="text-[10px] text-green-600 font-bold uppercase tracking-wider">{t.pickup}</p>
                      <p className="text-xs font-black text-slate-900 mt-0.5">{selectedPackage.time}</p>
                    </div>
                  </div>

                  {/* Map location link */}
                  <div className="flex justify-between items-baseline mt-5">
                    <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">{t.location}</h2>
                    <span onClick={() => setView('store')} className="text-xs text-green-600 font-bold cursor-pointer hover:underline">
                      {t.get_directions}
                    </span>
                  </div>

                  <div
                    onClick={() => setView('store')}
                    className="w-full bg-green-50 border border-green-100/50 p-4 rounded-xl flex items-center justify-center text-center mt-2 cursor-pointer hover:bg-green-100/30 transition text-slate-700 font-semibold text-xs"
                  >
                    📍 Sunshine St, Kadıköy, İstanbul <br/> {t.tap_to_enlarge}
                  </div>

                  {/* Environment Badge card */}
                  <div onClick={() => setView('profile')} className="bg-green-50/70 border border-green-100/30 rounded-xl p-4 text-center mt-5 cursor-pointer">
                    <span className="text-2xl block mb-1">🍃</span>
                    <h3 className="text-green-800 font-bold text-xs">{t.env_hero}</h3>
                    <p className="text-[10px] text-slate-500 mt-1 leading-snug">{t.env_hero_desc}</p>
                  </div>
                </div>

                {/* Sticky pricing action buy bottom bar */}
                <div className="absolute bottom-0 left-0 right-0 h-[75px] bg-white border-t border-slate-100 flex justify-between items-center px-4">
                  <div className="flex flex-col">
                    <span className="text-xs text-slate-400 line-through">{selectedPackage.oldPrice.toFixed(2)} TL</span>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="text-lg font-black text-slate-950">{selectedPackage.price.toFixed(2)} TL</span>
                      <span className="text-[10px] bg-red-50 text-red-600 font-bold px-1.5 py-0.5 rounded">-{selectedPackage.discount}%</span>
                    </div>
                  </div>
                  <button
                    onClick={() => setView('checkout')}
                    className="bg-green-600 hover:bg-green-700 text-white text-xs font-bold px-6 py-3.5 rounded-full flex items-center gap-2 shadow transition"
                  >
                    Reserver Now 🛍️
                  </button>
                </div>
              </motion.div>
            )}

            {/* VIEW 5: CHECKOUT VIEW */}
            {view === 'checkout' && selectedPackage && (
              <motion.div
                key="checkout"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="absolute inset-0 pb-[85px] bg-white overflow-y-auto no-scrollbar flex flex-col p-4"
              >
                {/* Header navbar */}
                <div className="flex items-center mb-4 shrink-0">
                  <button onClick={() => setView('detail')} className="text-green-800 shrink-0">
                    <ChevronLeft className="w-6 h-6" />
                  </button>
                  <h1 className="text-center flex-1 font-bold text-slate-900 tracking-tight text-md mr-6">
                    {t.checkout}
                  </h1>
                </div>

                {/* ESG Carbon saved badge */}
                <div className="bg-gradient-to-r from-green-600 to-emerald-700 text-white p-4.5 rounded-2xl shadow-sm mb-5">
                  <span className="text-[10px] font-bold text-green-150 uppercase tracking-widest block">🌱 {t.env_impact}</span>
                  <p className="text-lg font-black mt-1">{selectedPackage.co2Saved} kg Carbon Saved</p>
                  <p className="text-[11px] text-green-100 mt-1 max-w-xs">{t.impact_desc}</p>
                </div>

                {/* Order Summary box */}
                <h3 className="text-xs font-bold text-slate-400 tracking-wider uppercase mb-2">{t.order_summary}</h3>
                <div className="border border-slate-150 rounded-2xl p-4 space-y-3 mb-5 shadow-sm">
                  <div className="flex gap-3">
                    <div className="w-12 h-12 bg-amber-50 rounded-lg flex items-center justify-center text-2xl border border-amber-100/30">
                      🥖
                    </div>
                    <div>
                      <h4 className="font-extrabold text-slate-900 text-xs">{selectedPackage.name}</h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">🏪 {selectedPackage.store}</p>
                      <p className="text-[11px] text-red-600 font-semibold mt-1">🕒 {selectedPackage.time}</p>
                    </div>
                  </div>
                  
                  <hr className="border-t border-slate-100 my-1"/>
                  
                  <div className="flex justify-between text-xs text-slate-600">
                    <span>{t.subtotal}</span>
                    <span>{selectedPackage.oldPrice.toFixed(2)} TL</span>
                  </div>
                  <div className="flex justify-between text-xs text-green-700 font-bold">
                    <span>{t.rescue_discount}</span>
                    <span>-{(selectedPackage.oldPrice - selectedPackage.price).toFixed(2)} TL</span>
                  </div>
                  
                  <div className="flex justify-between items-baseline pt-2 border-t border-slate-100 text-slate-950 font-black">
                    <span className="text-xs">{t.total}</span>
                    <span className="text-lg text-green-700">{selectedPackage.price.toFixed(2)} TL</span>
                  </div>
                </div>

                {/* Payment selectors */}
                <h3 className="text-xs font-bold text-slate-400 tracking-wider uppercase mb-2">{t.payment_method}</h3>
                <div className="space-y-3.5 mb-6">
                  {[
                    { id: 'apple', label: 'Apple Pay', icon: '🍎' },
                    { id: 'visa', label: 'Visa •••• 4242', icon: '💳' },
                    { id: 'points', label: t.green_points + ' (450 PT)', icon: '🍃' }
                  ].map((opt) => (
                    <div
                      key={opt.id}
                      onClick={() => setSelectedPaymentOpt(opt.id as any)}
                      className={`flex justify-between items-center p-4 rounded-xl border cursor-pointer transition ${
                        selectedPaymentOpt === opt.id ? 'border-green-600 bg-white shadow-sm' : 'border-slate-100 bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3 font-semibold text-slate-800 text-xs">
                        <span className="text-lg">{opt.icon}</span> {opt.label}
                      </div>
                      <div className={`w-4.5 h-4.5 rounded-full border flex items-center justify-center ${
                        selectedPaymentOpt === opt.id ? 'border-green-600' : 'border-slate-300'
                      }`}>
                        {selectedPaymentOpt === opt.id && <div className="w-2 h-2 bg-green-600 rounded-full" />}
                      </div>
                    </div>
                  ))}
                </div>

                <p className="text-[10px] text-slate-400 text-center leading-relaxed">
                  {t.disclaimer}
                </p>

                {/* Sticky buy action confirmations */}
                <div className="absolute bottom-0 left-0 right-0 h-[80px] bg-white border-t border-slate-100 flex items-center justify-center px-4">
                  <button
                    onClick={handleCheckoutConfirm}
                    className="w-full bg-green-700 hover:bg-green-800 text-white font-bold py-3.5 rounded-full tracking-wide transition shadow shadow-green-700/10 active:scale-[0.98]"
                  >
                    {t.confirm_reservation} ➔
                  </button>
                </div>

                {/* Payment spinner transaction modals */}
                {paymentProcessing && (
                  <div className="fixed inset-0 bg-white/95 z-[9999] flex flex-col items-center justify-center p-8 text-center">
                    {!paymentSuccess ? (
                      <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1.2, ease: "linear" }} className="w-14 h-14 border-4 border-slate-100 border-t-green-600 rounded-full mb-6" />
                    ) : (
                      <div className="text-6xl text-green-600 mb-6 bg-green-50 w-20 h-20 rounded-full flex items-center justify-center">✓</div>
                    )}
                    <h2 className="text-xl font-bold text-slate-900 mt-2">
                      {!paymentSuccess ? t.processing_payment : t.reservation_confirmed}
                    </h2>
                    <p className="text-xs text-slate-500 mt-2 max-w-xs leading-relaxed">
                      {!paymentSuccess ? t.securing_bag : t.check_orders}
                    </p>
                  </div>
                )}
              </motion.div>
            )}

            {/* VIEW 6: MEMBERS ORDERS TAB ACTIVITIY */}
            {view === 'orders' && (
              <motion.div
                key="orders"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 pb-[80px] bg-slate-50 overflow-y-auto no-scrollbar flex flex-col"
              >
                {/* Header */}
                <div className="px-4 pt-1 mb-2 shrink-0">
                  <h1 className="text-xl font-black text-slate-950">Rezervasyonlar</h1>
                  <p className="text-xs text-slate-500 mt-0.5">Aktif kurtarma paketlerinizi bu Alandan QR kod ile teslim alabilirsiniz.</p>
                </div>

                {/* Tab select Buttons */}
                <div className="flex border-b border-slate-200 mt-3 px-4 shrink-0">
                  <button className="flex-1 py-2 text-sm font-bold text-green-600 border-b-2 border-green-600 text-center">
                    Aktif
                  </button>
                  <button onClick={() => setView('profile')} className="flex-1 py-2 text-sm font-bold text-slate-400 hover:text-slate-600 text-center">
                    Sipariş Geçmişi
                  </button>
                </div>

                {/* Active orders card feed */}
                <div className="p-4 space-y-4">
                  {orders.filter(o => o.status === 'active').length === 0 ? (
                    <div className="text-center py-12">
                      <span className="text-4xl block mb-2">🍃</span>
                      <p className="text-sm font-black text-slate-900">Aktif Siparişiniz Yok</p>
                      <button onClick={() => setView('home')} className="mt-4 text-xs font-bold text-white bg-green-600 px-4 py-2 rounded-xl">
                        Yemek Kurtarmaya Başla
                      </button>
                    </div>
                  ) : (
                    orders.filter(o => o.status === 'active').map((ord, idx) => (
                      <div key={ord.id} className="bg-white border border-slate-150 rounded-2xl p-4 shadow-sm relative">
                        <div className="flex justify-between items-baseline">
                          <span className="text-[10px] text-green-600 font-bold tracking-wide">🌱 {ord.co2Saved}kg CO₂ Saved</span>
                          <span className="text-[11px] font-black text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full">Aktif</span>
                        </div>
                        <h3 className="font-extrabold text-slate-900 text-sm mt-1.5">{ord.packageName}</h3>
                        <p className="text-xs text-slate-400">{ord.store}</p>

                        {/* Order pick countdown timers */}
                        <div className="bg-red-50/50 p-2.5 rounded-lg flex items-center gap-2 mt-3 mb-4">
                          <span className="text-lg">⏱️</span>
                          <div>
                            <p className="text-[9px] text-red-600 font-bold uppercase tracking-wider">Teslimat Süresi</p>
                            <p className="text-xs font-bold text-red-750 font-mono">
                              {idx === 0 ? activeTimer1 : activeTimer2}
                            </p>
                          </div>
                        </div>

                        <button
                          onClick={() => {
                            setActiveQrTitle(ord.packageName);
                            setQrModalOpen(true);
                          }}
                          className="w-full bg-slate-900 hover:bg-black text-white text-xs font-bold py-3 rounded-full flex items-center justify-center gap-2 transition"
                        >
                          📱 Get QR Code
                        </button>
                      </div>
                    ))
                  )}
                </div>

                {/* QR Display code modal */}
                {qrModalOpen && (
                  <div className="fixed inset-0 bg-black/85 z-[9999] flex flex-col items-center justify-center p-6 text-center">
                    <div className="bg-white p-6 rounded-3xl max-w-xs flex flex-col items-center gap-4 shadow-xl">
                      <h4 className="text-slate-800 font-bold text-sm leading-tight px-3">{activeQrTitle}</h4>
                      
                      {/* QR square simulation */}
                      <div className="w-[180px] h-[180px] bg-slate-100 border-4 border-white rounded-xl shadow flex items-center justify-center text-slate-900 font-bold relative text-6xl">
                        🔳
                      </div>
                      
                      <p className="text-slate-400 text-[11px] px-3">
                        Kasiyere bu QR kodunu göstererek yemeğinizi israftan kurtarın!
                      </p>
                    </div>

                    <button
                      onClick={() => setQrModalOpen(false)}
                      className="mt-6 bg-white text-slate-800 font-extrabold text-xs px-6 py-2.5 rounded-full"
                    >
                      Kapat
                    </button>
                  </div>
                )}
              </motion.div>
            )}

            {/* VIEW 7: MEMBER PROFILE VIEW */}
            {view === 'profile' && user && (
              <motion.div
                key="profile"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 pb-[80px] bg-slate-50 overflow-y-auto no-scrollbar flex flex-col"
              >
                {/* Header layout */}
                <div className="flex justify-between items-center px-4 pt-1 mb-2 shrink-0">
                  <h1 className="text-xl font-black text-slate-950">Profilim</h1>
                  <button onClick={() => setView('settings')} className="text-slate-700">
                    <Settings className="w-5 h-5" />
                  </button>
                </div>

                {/* Profile Hero segment */}
                <div className="flex flex-col items-center mt-3 text-center shrink-0">
                  <div className="relative cursor-pointer" onClick={() => setProfileModalOpen(true)}>
                    <div className="w-20 h-20 bg-emerald-100 ring-4 ring-green-600/25 rounded-full flex items-center justify-center text-4xl">
                      👨
                    </div>
                    <span className="absolute bottom-0 right-0 w-6 h-6 bg-green-600 text-white rounded-full flex items-center justify-center text-xs border border-white">
                      ✏️
                    </span>
                  </div>

                  <h3 className="font-extrabold text-slate-900 mt-3 text-md">{user.name}</h3>
                  <span className="text-[10px] bg-green-600 text-white font-bold px-3 py-1 rounded-full mt-1.5 uppercase tracking-widest">
                    Waste Warrior Level {user.level}
                  </span>
                </div>

                {/* XP Progress Bar */}
                <div className="mx-4 bg-white border border-slate-150 p-4 rounded-2xl shadow-sm mt-5 shrink-0">
                  <div className="flex justify-between items-baseline text-xs font-bold text-slate-850">
                    <span className="text-green-600">{user.xp} XP</span>
                    <span className="text-slate-400">3,000 XP</span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full mt-2 overflow-hidden">
                    <div className="bg-green-600 h-full rounded-full" style={{ width: `${(user.xp / 3000) * 100}%` }} />
                  </div>
                  <p className="text-slate-400 text-[10px] text-center mt-2">
                    {3000 - user.xp} XP away from becoming a 'Sustain Master'!
                  </p>
                </div>

                {/* Achievements block */}
                <div className="px-4 mt-6 flex justify-between items-center shrink-0">
                  <h3 className="text-xs font-bold text-slate-400 tracking-wider uppercase">Achievements</h3>
                </div>

                <div className="flex justify-between px-4 mt-3 shrink-0">
                  {[
                    { icon: '☀️', label: t.early_bird, bg: 'bg-amber-50', border: 'border-amber-200' },
                    { icon: '🛡️', label: t.waste_warrior, bg: 'bg-emerald-50', border: 'border-emerald-200' },
                    { icon: '⭐', label: t.local_hero, bg: 'bg-slate-100/50', border: 'border-slate-200/50' }
                  ].map((ach, i) => (
                    <div key={i} className="flex flex-col items-center w-[30%]">
                      <div className={`w-14 h-14 rounded-full flex items-center justify-center text-2xl border ${ach.border} ${ach.bg} shadow-sm`}>
                        {ach.icon}
                      </div>
                      <span className="text-[10px] font-bold text-slate-600 text-center leading-tight mt-2">{ach.label}</span>
                    </div>
                  ))}
                </div>

                {/* Router Menus */}
                <hr className="border-t border-slate-200/50 mx-4 my-6" />
                <div className="mx-4 bg-white border border-slate-150 rounded-2xl overflow-hidden shadow-sm">
                  {[
                    { label: 'Business Dashboard', viewTarget: 'business', icon: '🏢' },
                    { label: 'Order History (Sipariş Geçmişi)', viewTarget: 'history', icon: '🕒' },
                    { label: 'Account Settings', viewTarget: 'settings', icon: '⚙️' },
                    { label: 'Help & Support', viewTarget: 'support', icon: '❓' }
                  ].map((sub, idx) => (
                    <div
                      key={idx}
                      onClick={() => {
                        if (sub.viewTarget === 'history') {
                          // Past orders represent the historical order logs
                          setView('profile');
                        } else {
                          setView(sub.viewTarget as any);
                        }
                      }}
                      className="flex justify-between items-center p-3.5 border-b border-slate-100 last:border-b-0 cursor-pointer hover:bg-slate-50 transition"
                    >
                      <span className="text-xs font-semibold text-slate-700 flex items-center gap-2.5">
                        <span className="text-md">{sub.icon}</span> {sub.label}
                      </span>
                      <span className="text-slate-350 text-xs font-bold">&gt;</span>
                    </div>
                  ))}
                </div>

                {/* Reorder and Historical Orders logs feed */}
                <div className="px-4 mt-6">
                  <h3 className="text-xs font-bold text-slate-400 tracking-wider uppercase mb-3">Order History</h3>
                  <div className="space-y-3.5">
                    {orders.filter(o => o.status === 'completed').map((ord) => (
                      <div key={ord.id} className="bg-white border border-slate-100 rounded-xl p-3 shadow-sm flex flex-col">
                        <div className="flex justify-between items-baseline">
                          <span className="text-xs font-bold text-slate-850">{ord.packageName}</span>
                          <span className="text-[10px] text-slate-400 font-medium">10 Haz 2024</span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1">{ord.store}</p>
                        
                        <div className="flex justify-between items-center mt-3 pt-2.5 border-t border-slate-100">
                          <span className="text-xs font-black text-green-700">{ord.price.toFixed(2)} TL</span>
                          <button
                            onClick={() => handleReorder(ord.packageName, ord.price, ord.store)}
                            className="bg-green-600 hover:bg-green-700 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg"
                          >
                            Yeniden Sipariş Ver
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Sign out */}
                <div
                  onClick={async () => {
                    await signOutUser();
                    setUser(null);
                    setView('splash');
                  }}
                  className="mx-4 my-8 p-3 bg-red-50 text-red-600 font-black text-center text-xs rounded-xl cursor-pointer hover:bg-red-100/60 flex items-center justify-center gap-2 transition shrink-0"
                >
                  <LogOut className="w-4 h-4" /> Sign Out
                </div>
              </motion.div>
            )}

            {/* VIEW 8: MAP & FILTER ACTIVITY (Nearby Offers) */}
            {view === 'settings' && (
              <motion.div
                key="settings"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 pb-[80px] bg-white overflow-y-auto no-scrollbar flex flex-col p-5"
              >
                <div className="flex items-center mb-5 shrink-0">
                  <button onClick={() => setView('home')} className="text-green-800 mr-2">
                    <ChevronLeft className="w-6 h-6" />
                  </button>
                  <h1 className="text-md font-bold text-slate-900 tracking-tight flex-1 text-center mr-6">Ayarlar</h1>
                </div>

                <h3 className="text-xs font-bold text-slate-400 tracking-wider uppercase mb-2">Hesap</h3>
                <div className="space-y-4 mb-6">
                  <div onClick={() => setProfileModalOpen(true)} className="flex justify-between items-center py-3 border-b border-slate-100 cursor-pointer">
                    <span className="text-xs font-semibold text-slate-700">Profil Bilgileri</span>
                    <span className="text-slate-400 font-mono text-sm">&gt;</span>
                  </div>
                  <div onClick={() => setProfileModalOpen(true)} className="flex justify-between items-center py-3 border-b border-slate-100 cursor-pointer">
                    <span className="text-xs font-semibold text-slate-700">E-posta Adresi</span>
                    <span className="text-[11px] text-slate-500 font-semibold">{user?.email || 'alex@gmail.com'}</span>
                  </div>
                </div>

                <h3 className="text-xs font-bold text-slate-400 tracking-wider uppercase mb-2">Bildirimler</h3>
                <div className="space-y-4 mb-6">
                  <div className="flex justify-between items-center py-3 border-b border-slate-100">
                    <span className="text-xs font-semibold text-slate-700">Push Bildirimleri</span>
                    <input type="checkbox" defaultChecked className="rounded text-green-600 focus:ring-green-500 w-4 h-4" />
                  </div>
                  <div className="flex justify-between items-center py-3 border-b border-slate-100">
                    <span className="text-xs font-semibold text-slate-700">Flaş Teklif Hatırlatıcısı</span>
                    <input type="checkbox" defaultChecked className="rounded text-green-600 focus:ring-green-500 w-4 h-4" />
                  </div>
                </div>

                <h3 className="text-xs font-bold text-slate-400 tracking-wider uppercase mb-2">Uygulama</h3>
                <div className="space-y-4 mb-6">
                  <div onClick={() => setView('support')} className="flex justify-between items-center py-3 border-b border-slate-100 cursor-pointer">
                    <span className="text-xs font-semibold text-slate-700">Destek & Yardım</span>
                    <span className="text-slate-400 font-mono text-sm">&gt;</span>
                  </div>
                  <div onClick={() => setTermsModalOpen(true)} className="flex justify-between items-center py-3 border-b border-slate-100 cursor-pointer">
                    <span className="text-xs font-semibold text-slate-700">Kullanım Koşulları</span>
                    <span className="text-slate-400 font-mono text-sm">&gt;</span>
                  </div>
                  <div onClick={() => setLangModalOpen(true)} className="flex justify-between items-center py-3 border-b border-slate-100 cursor-pointer">
                    <span className="text-xs font-semibold text-slate-700">Dil</span>
                    <span className="text-[11px] text-green-600 font-bold uppercase">{lang === 'tr' ? 'Türkçe 🇹🇷' : lang === 'en' ? 'English 🇬🇧' : lang === 'de' ? 'Deutsch 🇩🇪' : 'Français 🇫🇷'}</span>
                  </div>
                </div>

                {/* PROFILE EDIT MODAL INTERACTION */}
                {profileModalOpen && (
                  <div className="fixed inset-0 bg-black/60 z-[9999] flex items-center justify-center p-6">
                    <div className="bg-white rounded-2xl p-5 w-full max-w-xs flex flex-col gap-4">
                      <h4 className="font-bold text-slate-900 text-sm">Profil Düzenle</h4>
                      
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">Ad Soyad</label>
                        <input
                          id="edit_profile_name"
                          type="text"
                          defaultValue={user?.name}
                          className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">E-posta</label>
                        <input
                          id="edit_profile_email"
                          type="email"
                          defaultValue={user?.email}
                          className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                        />
                      </div>

                      <div className="flex gap-2 justify-end mt-2">
                        <button onClick={() => setProfileModalOpen(false)} className="px-4 py-2 bg-slate-100 text-slate-600 font-bold text-xs rounded-lg">İptal</button>
                        <button
                          onClick={() => {
                            const name = (document.getElementById('edit_profile_name') as HTMLInputElement)?.value;
                            const email = (document.getElementById('edit_profile_email') as HTMLInputElement)?.value;
                            handleProfileUpdate(name, email);
                          }}
                          className="px-4 py-2 bg-green-600 text-white font-bold text-xs rounded-lg"
                        >
                          Kaydet
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* TERMS AGREEMENT MODAL */}
                {termsModalOpen && (
                  <div className="fixed inset-0 bg-black/60 z-[9999] flex items-center justify-center p-6">
                    <div className="bg-white rounded-2xl p-6 w-full max-w-xs flex flex-col max-h-[80vh] overflow-y-auto no-scrollbar">
                      <h4 className="font-bold text-slate-900 text-sm mb-3">Kullanım Koşulları</h4>
                      <p className="text-slate-500 text-xs leading-relaxed mb-4">
                        1. Uygulama üzerinden yapılan rezervasyonlar gerçek satın alma işlemi niteliği taşır.<br/><br/>
                        2. Belirtilen pickup saatlerine uymak kullanıcı sorumluluğundadır.<br/><br/>
                        3. Kişisel verileriniz KVKK kapsamında korunmaktadır.<br/><br/>
                        4. Gıda israfını önlemeye katkı sağlamak ortak sorumluluğumuzdur.
                      </p>
                      <button onClick={() => setTermsModalOpen(false)} className="w-full bg-green-600 text-white py-2.5 rounded-lg text-xs font-bold">
                        Anladım
                      </button>
                    </div>
                  </div>
                )}

                {/* LANGUAGE MODAL SCREEN */}
                {langModalOpen && (
                  <div className="fixed inset-0 bg-black/60 z-[9999] flex items-center justify-center p-6">
                    <div className="bg-white rounded-2xl p-5 w-full max-w-xs flex flex-col gap-2">
                      <h4 className="font-bold text-slate-900 text-sm mb-2">Dil Seçin / Select Language</h4>
                      {[
                        { code: 'tr', label: 'Türkçe', flag: '🇹🇷' },
                        { code: 'en', label: 'English', flag: '🇬🇧' },
                        { code: 'de', label: 'Deutsch', flag: '🇩🇪' },
                        { code: 'fr', label: 'Français', flag: '🇫🇷' }
                      ].map((lg) => (
                        <div
                          key={lg.code}
                          onClick={() => handleLanguageUpdate(lg.code as any)}
                          className="flex justify-between items-center p-2.5 hover:bg-slate-50 rounded-lg cursor-pointer font-semibold text-xs"
                        >
                          <span>{lg.label}</span>
                          <span>{lg.flag}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {/* VIEW 9: WORKPLACE SUPPORT FAQ HELPDESK */}
            {view === 'support' && (
              <motion.div
                key="support"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 pb-[80px] bg-slate-50 overflow-y-auto no-scrollbar flex flex-col p-5"
              >
                <div className="flex items-center mb-5 shrink-0">
                  <button onClick={() => setView('profile')} className="text-green-800 mr-2">
                    <ChevronLeft className="w-6 h-6" />
                  </button>
                  <h1 className="text-md font-bold text-slate-900 tracking-tight flex-1 text-center mr-6">Yardım & Destek</h1>
                </div>

                <div className="relative mb-5 shrink-0">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                    <Search className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    placeholder="Nasıl yardımcı olabiliriz?"
                    value={supportSearchQuery}
                    onChange={e => setSupportSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-green-600 transition shadow-sm"
                  />
                </div>

                <h3 className="text-xs font-bold text-slate-400 tracking-wider uppercase mb-3">Sıkça Sorulan Sorular</h3>
                <div className="space-y-3.5 mb-6">
                  {faqs
                    .filter(faq => faq.q.toLowerCase().includes(supportSearchQuery.toLowerCase()))
                    .map((faq, idx) => (
                      <div
                        key={idx}
                        onClick={() => setFaqOpenIndex(faqOpenIndex === idx ? null : idx)}
                        className="bg-white border border-slate-150 p-4 rounded-xl shadow-sm cursor-pointer"
                      >
                        <div className="flex justify-between items-center">
                          <h4 className="font-extrabold text-slate-950 text-xs pr-4 leading-relaxed">{faq.q}</h4>
                          <span className="text-slate-400 text-xs">{faqOpenIndex === idx ? '▲' : '▼'}</span>
                        </div>
                        {faqOpenIndex === idx && (
                          <p className="text-[11px] text-slate-500 mt-2.5 leading-relaxed pt-2.5 border-t border-slate-100">
                            {faq.a}
                          </p>
                        )}
                      </div>
                    ))}
                </div>

                <button
                  onClick={() => setSupportModalOpen(true)}
                  className="w-full bg-green-50 text-green-700 py-3.5 rounded-xl border border-green-600/30 text-xs font-bold tracking-wide active:scale-95 transition"
                >
                  Bize Mesaj Gönderin ➔
                </button>

                {supportModalOpen && (
                  <div className="fixed inset-0 bg-black/60 z-[9999] flex items-end justify-center">
                    <div className="bg-white rounded-t-3xl p-6 w-full flex flex-col shadow-2xl relative">
                      <button onClick={() => setSupportModalOpen(false)} className="absolute top-4 right-4 text-slate-400">
                        <X className="w-5 h-5" />
                      </button>
                      <h4 className="font-bold text-slate-900 text-sm mb-4">Destek Ekibine Yazın</h4>
                      
                      <textarea
                        value={supportMsgText}
                        onChange={e => setSupportMsgText(e.target.value)}
                        placeholder="Sorununuzu veya önerinizi buraya yazın..."
                        className="w-full h-32 p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs resize-none focus:outline-none focus:border-green-600"
                      />

                      <button
                        onClick={handleSupportMsgSubmit}
                        className="w-full mt-4 bg-green-600 hover:bg-green-700 text-white font-extrabold py-3.5 rounded-xl text-xs"
                      >
                        Mesajı Gönder
                      </button>
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {/* VIEW 10: PARTNERS BUSINESS SYSTEM DASHBOARD */}
            {view === 'business' && (
              <motion.div
                key="business"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 pb-[80px] bg-slate-50 overflow-y-auto no-scrollbar flex flex-col p-4"
              >
                {/* Header */}
                <div className="flex justify-between items-center mb-4 shrink-0">
                  <h1 className="text-xl font-black text-slate-950">İşletme Paneli</h1>
                  <button
                    onClick={() => setView('home')}
                    className="bg-slate-200 text-slate-800 text-xs px-3.5 py-1.5 rounded-full font-bold transition flex items-center gap-1 active:scale-95"
                  >
                    Müşteri Modu ➔
                  </button>
                </div>

                <div className="mb-4 shrink-0">
                  <h3 className="font-extrabold text-slate-900 text-sm">Hoş geldiniz, Green Bakery.</h3>
                  <p className="text-xs text-slate-400">Gıda israfı isabetlerinizi ve gelir akışınızı buradan kontrol edin.</p>
                </div>

                {/* Publish actions */}
                <div className="flex flex-col gap-2 mb-5">
                  <button
                    onClick={() => setView('add-package')}
                    className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-3.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Yeni Paket Ekle
                  </button>
                  <button
                    onClick={() => setIsScanningMode(true)}
                    className="w-full bg-slate-900 hover:bg-black text-white font-bold py-3.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
                  >
                    <Camera className="w-4 h-4 text-green-400" /> Müşteri QR Kodunu Tara
                  </button>
                </div>

                {/* Dashboard Metrics summary grids */}
                <div className="grid grid-cols-2 gap-3 mb-6 shrink-0">
                  <div onClick={() => setView('analytics')} className="bg-white border border-slate-150 p-4 rounded-xl shadow-sm cursor-pointer">
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Satılan Paketler</span>
                    <h4 className="text-xl font-black text-slate-950 mt-1">24</h4>
                  </div>
                  <div onClick={() => setView('finance')} className="bg-white border border-slate-150 p-4 rounded-xl shadow-sm cursor-pointer">
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Ciro / Gelir</span>
                    <h4 className="text-xl font-black text-slate-950 mt-1">1,425 TL</h4>
                  </div>
                </div>

                {/* Active Listings segment */}
                <div className="flex justify-between items-baseline mb-3 shrink-0">
                  <h3 className="text-xs font-bold text-slate-400 tracking-wider uppercase">Aktif İlanlar</h3>
                  <span onClick={() => setView('analytics')} className="text-xs text-green-600 font-bold cursor-pointer">
                    Arşivi Gör &gt;
                  </span>
                </div>

                {/* Active items lists */}
                <div className="space-y-3.5 mb-6">
                  {packages.filter(p => p.store === 'Green Bakery').map((pkg) => (
                    <div key={pkg.id} className="bg-white border border-slate-150 p-4 rounded-xl shadow-sm">
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="font-extrabold text-slate-950 text-xs">{pkg.name}</h4>
                          <span className="text-[10px] text-red-600 font-bold">⏱️ 45 dk'da bitiyor</span>
                        </div>
                        <span className="font-black text-green-700 text-xs">{pkg.price.toFixed(2)} TL</span>
                      </div>
                      
                      <div className="flex gap-2.5 mt-3.5">
                        <button
                          onClick={() => setView('add-package')}
                          className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold py-2 rounded-lg transition"
                        >
                          Düzenle
                        </button>
                        <button
                          onClick={() => {
                            const filtered = packages.filter(p => p.id !== pkg.id);
                            setPackages(filtered);
                          }}
                          className="flex-1 bg-green-50 hover:bg-green-100 text-green-700 text-xs font-bold py-2 rounded-lg transition"
                        >
                          Duraklat
                        </button>
                      </div>
                    </div>
                  ))}
                  
                  {/* Plus card shortcut list trigger */}
                  <div
                    onClick={() => setView('add-package')}
                    className="border-2 border-dashed border-slate-200 rounded-xl p-5 text-center cursor-pointer hover:bg-white transition"
                  >
                    <span className="text-2xl text-slate-400 block mb-1">➕</span>
                    <h4 className="font-extrabold text-slate-800 text-xs">Daha Fazla Yemek Listele</h4>
                    <p className="text-[10px] text-slate-400 mt-1">İsrafı optimize edip geliri artırın</p>
                  </div>
                </div>

                {/* AI optimization suggestions blocks wrapper */}
                <div className="bg-gradient-to-br from-indigo-500 to-sky-600 text-white p-5 rounded-2xl shadow-md">
                  <div className="flex items-center gap-1.5 font-bold text-xs">
                    <Sparkles className="w-4 h-4 animate-pulse text-indigo-50" />
                    <span>Yapay Zeka Önerisi</span>
                  </div>
                  <p className="text-xs text-sky-50 mt-2 leading-relaxed">
                    Pazar satışlarına göre, gıda kurtarmayı maksimize etmek için bugün saat 16:00'a kadar 2 Sürpriz Paket daha eklemenizi öneririz.
                  </p>
                  
                  {!aiApplied ? (
                    <button
                      onClick={applyAIRecommendation}
                      className="w-full mt-4 bg-sky-950 hover:bg-slate-900 text-white text-xs font-bold py-3 rounded-lg tracking-wide shadow transition active:scale-95 shrink-0"
                    >
                      Öneriyi Uygula
                    </button>
                  ) : (
                    <div className="mt-4 p-2 bg-indigo-950/20 border border-indigo-100/30 rounded-lg text-center font-bold text-xs text-indigo-100">
                      ✓ Öneri başarıyla uygulandı!
                    </div>
                  )}
                </div>

                {/* AI processing spinner modal overlay */}
                {aiProcessing && (
                  <div className="fixed inset-0 bg-white/95 z-[9999] flex flex-col items-center justify-center p-8 text-center bg-white">
                    <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1.2, ease: "linear" }} className="w-12 h-12 border-4 border-slate-100 border-t-green-600 rounded-full mb-4" />
                    <h3 className="font-bold text-slate-900 text-sm">Yapay Zeka Analizi İşleniyor...</h3>
                    <p className="text-[11px] text-slate-500 mt-1 max-w-xs">{t.optimizing}</p>
                  </div>
                )}

                {/* Real-time Camera QR Scanner Modal */}
                {isScanningMode && (
                  <div className="fixed inset-0 bg-slate-950 z-[9999] flex flex-col h-full text-slate-100 overflow-y-auto">
                    {/* Header bar */}
                    <div className="p-4 flex justify-between items-center bg-slate-900 border-b border-slate-800 shrink-0">
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 bg-red-500 rounded-full animate-ping" />
                        <h2 className="text-sm font-black tracking-wider uppercase text-slate-200">
                          {lang === 'tr' ? 'Canlı QR Tarayıcı' : 'Live QR Scanner'}
                        </h2>
                      </div>
                      <button
                        onClick={() => {
                          setIsScanningMode(false);
                          setScanSuccessMessage(null);
                        }}
                        className="bg-slate-800 hover:bg-slate-700 text-white rounded-full p-2 cursor-pointer transition select-none"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Scanner stream display container */}
                    <div className="p-4 flex flex-col items-center justify-center shrink-0">
                      <div className="relative w-full max-w-[320px] aspect-square bg-slate-900 rounded-3xl overflow-hidden border-2 border-slate-800 shadow-2xl">
                        
                        {/* Live camera stream video element */}
                        <video
                          ref={videoRef}
                          autoPlay
                          playsInline
                          className="w-full h-full object-cover"
                        />

                        {/* Scanner target frame decorations (corner brackets) */}
                        <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-8">
                          <div className="flex justify-between">
                            <div className="w-6 h-6 border-t-4 border-l-4 border-green-500 rounded-tl mt-1 ml-1" />
                            <div className="w-6 h-6 border-t-4 border-r-4 border-green-500 rounded-tr mt-1 mr-1" />
                          </div>
                          <div className="flex justify-between">
                            <div className="w-6 h-6 border-b-4 border-l-4 border-green-500 rounded-bl mb-1 ml-1" />
                            <div className="w-6 h-6 border-b-4 border-r-4 border-green-500 rounded-br mb-1 mr-1" />
                          </div>
                        </div>

                        {/* Animating scanner red laser line */}
                        <div className="absolute top-0 left-0 w-full h-1 bg-red-500 opacity-80 animate-bounce pointer-events-none" style={{ animationDuration: '3s' }} />

                        {/* Centered target indicator */}
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <div className="text-xs font-bold uppercase tracking-wider text-green-500 bg-black/60 px-2.5 py-1 rounded-full border border-green-500/20 backdrop-blur-sm animate-pulse">
                            {lang === 'tr' ? 'Kamera Aktif' : 'Camera Active'}
                          </div>
                        </div>

                        {/* Permission/Error handling messages inside preview card */}
                        {scannerError && (
                          <div className="absolute inset-0 bg-slate-900/95 flex flex-col justify-center items-center p-6 text-center">
                            <span className="text-3xl mb-2">⚠️</span>
                            <p className="text-[11px] text-red-400 font-bold leading-normal">{scannerError}</p>
                            <p className="text-[9px] text-slate-500 mt-2">
                              {lang === 'tr' 
                                ? "Fakat aşağıdaki listeden manuel sipariş doğrulama yapabilirsiniz!" 
                                : "However, you can still manually validate active orders from the list below!"}
                            </p>
                          </div>
                        )}
                      </div>

                      <p className="text-[11px] text-slate-400 mt-3 text-center px-4 max-w-sm leading-relaxed">
                        {lang === 'tr'
                          ? "Müşterinin sipariş ekranında gösterdiği QR kodu veya barkodu kamera alanına yaklaştırın."
                          : "Position the customer's package QR validation code securely within the camera bounds."}
                      </p>
                    </div>

                    {/* Success prompt banner overlays */}
                    <AnimatePresence>
                      {scanSuccessMessage && (
                        <motion.div
                          initial={{ opacity: 0, y: -20 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -20 }}
                          className="mx-4 p-4 mb-4 bg-emerald-500 text-white rounded-2xl flex items-center gap-3 shadow-lg shrink-0"
                        >
                          <div className="bg-white/20 p-2 rounded-full shrink-0">
                            <Check className="w-5 h-5 text-white" />
                          </div>
                          <div>
                            <h4 className="text-xs font-black uppercase tracking-wider">
                              {lang === 'tr' ? 'Doğrulama Başarılı' : 'Validation Success'}
                            </h4>
                            <p className="text-[11px] leading-tight text-emerald-50 mt-0.5">{scanSuccessMessage}</p>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Active reservation orders lists with click simulation overlay */}
                    <div className="flex-1 bg-slate-900 rounded-t-[32px] p-5 shadow-inner mt-2 flex flex-col">
                      <div className="flex justify-between items-center mb-3 shrink-0">
                        <h3 className="text-xs font-bold text-slate-400 tracking-wider uppercase">
                          {lang === 'tr' ? 'Aktif Siparişler & Manuel Onay' : 'Active Orders & Manual Approval'}
                        </h3>
                        <span className="text-[10px] bg-slate-800 text-green-400 font-extrabold px-2 py-0.5 rounded">
                          {scanOrdersList.length} {lang === 'tr' ? 'Bekliyor' : 'Pending'}
                        </span>
                      </div>

                      <p className="text-[10px] text-slate-500 mb-4 leading-relaxed shrink-0">
                        {lang === 'tr'
                          ? "Fiziksel tarama yapılamadığı durumlarda, siparişi doğrudan el ile onaylamak için aşağıdaki aktif listeden siparişin üzerine dokunabilirsiniz."
                          : "If camera focus fails, you can directly tap any pending active order below to instantly validate and mark as delivered."}
                      </p>

                      <div className="space-y-2.5 flex-1 overflow-y-auto no-scrollbar max-h-[300px]">
                        {scanOrdersList.length === 0 ? (
                          <div className="text-center py-8 text-slate-600">
                            <span className="text-2xl block mb-1">🍃</span>
                            <p className="text-[11px] font-bold">
                              {lang === 'tr' ? 'Şu anda doğrulanacak aktif sipariş yok.' : 'No active orders waiting to be delivered.'}
                            </p>
                          </div>
                        ) : (
                          scanOrdersList.map((ord) => (
                            <div
                              key={ord.id}
                              onClick={async () => {
                                try {
                                  await updateOrderStatus(ord.id, 'completed');
                                  
                                  const updated = orders.map(o => o.id === ord.id ? { ...o, status: 'completed' as const } : o);
                                  setOrders(updated);
                                  
                                  setScanOrdersList(prev => prev.filter(p => p.id !== ord.id));
                                  
                                  setScanSuccessMessage(
                                    lang === 'tr'
                                      ? `"${ord.packageName}" başarıyla teslim edildi!`
                                      : `"${ord.packageName}" successfully delivered!`
                                  );

                                  await addTransaction({
                                    userId: ord.userId,
                                    type: 'sale',
                                    name: `${ord.packageName} - Satış`,
                                    amount: ord.price
                                  });
                                  
                                  const dbTxs = await getTransactions();
                                  setTransactions(dbTxs);

                                  setTimeout(() => {
                                    setScanSuccessMessage(null);
                                  }, 3000);
                                  
                                } catch (e: any) {
                                  console.error(e);
                                  alert(lang === 'tr' ? 'Sipariş güncellenirken hata oluştu' : 'Failed to update order status');
                                }
                              }}
                              className="bg-slate-850 hover:bg-slate-800 border border-slate-750 p-3.5 rounded-xl transition cursor-pointer flex items-center justify-between group active:scale-[0.99]"
                            >
                              <div className="space-y-1">
                                <h4 className="font-extrabold text-xs text-white group-hover:text-green-400 transition">
                                  {ord.packageName}
                                </h4>
                                <div className="flex gap-2 text-[10px] text-slate-400">
                                  <span>ID: {ord.id}</span>
                                  <span>•</span>
                                  <span className="text-green-500 font-bold">{ord.price.toFixed(2)} TL</span>
                                </div>
                              </div>
                              <div className="bg-slate-900 text-slate-300 text-[10px] font-bold px-2.5 py-1.5 rounded-lg group-hover:bg-green-600 group-hover:text-white transition flex items-center gap-1">
                                <span>{lang === 'tr' ? 'Onayla ➔' : 'Deliver ➔'}</span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {/* VIEW 11: ADD NEW SURPLUS PACKAGE */}
            {view === 'add-package' && (
              <motion.div
                key="add-package"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 pb-[80px] bg-white overflow-y-auto no-scrollbar flex flex-col p-5"
              >
                {/* Header */}
                <div className="flex items-center mb-5 shrink-0">
                  <button onClick={() => setView('business')} className="text-green-800 mr-2">
                    <ChevronLeft className="w-6 h-6" />
                  </button>
                  <h1 className="text-md font-bold text-slate-900 tracking-tight flex-1 text-center mr-6">Yeni Paket Ekle</h1>
                </div>

                {/* Picture placeholder upload */}
                <div className="w-full h-36 bg-slate-50 border-2 border-dashed border-slate-200 rounded-xl flex flex-col items-center justify-center text-slate-400 gap-1.5 cursor-pointer hover:bg-slate-100 transition shrink-0 mb-5">
                  <Camera className="w-6 h-6" />
                  <span className="text-[11px] font-bold">Ürün Fotoğrafı Ekle</span>
                </div>

                {/* Form fields */}
                <form onSubmit={handleCreatePackage} className="space-y-4">
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block pl-0.5">Paket Adı</label>
                    <input
                      type="text"
                      required
                      placeholder="Örn: Günlük Çörek Paketi"
                      value={newPkgName}
                      onChange={e => setNewPkgName(e.target.value)}
                      className="w-full mt-1.5 px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block pl-0.5">Açıklama</label>
                    <textarea
                      placeholder="Paket içeriği hakkında kısa bilgi verin..."
                      value={newPkgDesc}
                      onChange={e => setNewPkgDesc(e.target.value)}
                      className="w-full mt-1.5 h-20 p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs resize-none focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block pl-0.5">Fiyat (TL)</label>
                    <input
                      type="number"
                      required
                      placeholder="Örn: 49.90"
                      value={newPkgPrice}
                      onChange={e => setNewPkgPrice(e.target.value)}
                      className="w-full mt-1.5 px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block pl-0.5">Kategori</label>
                    <select
                      value={newPkgCategory}
                      onChange={e => setNewPkgCategory(e.target.value)}
                      className="w-full mt-1.5 px-3 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none"
                    >
                      <option value="Fırın">Fırın</option>
                      <option value="Yemek">Yemek</option>
                      <option value="Tatlı">Tatlı</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="w-full mt-6 bg-green-600 hover:bg-green-700 text-white font-extrabold py-3.5 rounded-xl text-xs shadow"
                  >
                    Paketi Yayınla
                  </button>
                </form>
              </motion.div>
            )}

            {/* VIEW 12: STORE DETAIL VIEW */}
            {view === 'store' && (
              <motion.div
                key="store"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 pb-[80px] bg-white overflow-y-auto no-scrollbar flex flex-col"
              >
                {/* Visual Cover banner */}
                <div className="relative h-[200px] bg-yellow-50 flex items-center justify-center text-7xl select-none shrink-0">
                  🏪✨
                  <button
                    onClick={() => setView('detail')}
                    className="absolute top-4 left-4 w-9 h-9 bg-white/80 rounded-full flex items-center justify-center text-slate-800"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                </div>

                {/* Cover body */}
                <div className="bg-white rounded-t-[30px] -mt-8 p-5 flex-1 p-5">
                  <div className="flex justify-between items-start">
                    <div>
                      <h1 className="text-xl font-extrabold text-slate-900 leading-tight">Sunshine Patisserie</h1>
                      <span className="text-green-600 font-bold text-xs uppercase tracking-wide block mt-1">Bakery & Pastry</span>
                    </div>
                    
                    <div className="flex flex-col items-end gap-2.5">
                      <span className="bg-green-50 text-green-700 font-black text-xs px-2.5 py-1 rounded-lg">⭐ 4.8</span>
                      <button
                        onClick={() => setIsFollowingStore(!isFollowingStore)}
                        className={`text-[10px] font-bold px-3 py-1.5 rounded-lg border tracking-wide transition ${
                          isFollowingStore ? 'bg-slate-50 border-slate-200 text-slate-500' : 'bg-green-600 border-green-600 text-white'
                        }`}
                      >
                        {isFollowingStore ? t.following : t.follow}
                      </button>
                    </div>
                  </div>

                  {/* Highlight Metrics grids */}
                  <div className="flex gap-4 p-4 bg-slate-50 border border-slate-100 rounded-2xl mt-5 shrink-0">
                    <div className="flex-1 text-center">
                      <span className="block font-black text-slate-900 text-sm">500+</span>
                      <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Rescues</span>
                    </div>
                    <div className="border-r border-slate-200"/>
                    <div className="flex-1 text-center">
                      <span className="block font-black text-slate-900 text-sm">120 kg</span>
                      <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">CO₂ Saved</span>
                    </div>
                    <div className="border-r border-slate-200"/>
                    <div className="flex-1 text-center">
                      <span className="block font-black text-slate-900 text-sm">0.8 km</span>
                      <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Mesafe</span>
                    </div>
                  </div>

                  {/* Static blocks */}
                  <h3 className="font-extrabold text-slate-900 text-xs tracking-wider uppercase mt-5">Hakkında</h3>
                  <p className="text-slate-500 text-xs leading-relaxed mt-1.5">
                    Sunshine Patisserie, her gün taze çıkan artizan ekmekleri ve butik pastalarıyla ünlüdür. Gıda israfına karşı bizimle birlikte savaşın ve gün sonu lezzetlerimizi uygun fiyatla kurtarın!
                  </p>

                  <h3 className="font-extrabold text-slate-900 text-xs tracking-wider uppercase mt-4">Çalışma Saatleri</h3>
                  <p className="text-slate-500 text-xs leading-relaxed mt-1.5">
                    Pazartesi - Cumartesi: 08:00 - 20:00<br/>Pazar: 09:00 - 18:00
                  </p>
                </div>
              </motion.div>
            )}

            {/* VIEW 13: ADVANCED ANALYTICS PAGE */}
            {view === 'analytics' && (
              <motion.div
                key="analytics"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 pb-[80px] bg-white overflow-y-auto no-scrollbar flex flex-col p-5 animate-all"
              >
                <div className="flex items-center mb-5 shrink-0">
                  <button onClick={() => setView('business')} className="text-green-800 mr-2">
                    <ChevronLeft className="w-6 h-6" />
                  </button>
                  <h1 className="text-md font-bold text-slate-900 tracking-tight flex-1 text-center mr-6">Satış Analizleri</h1>
                </div>

                {/* Simple Bar charts simulation */}
                <div className="w-full bg-slate-50 border border-slate-200/50 h-[180px] rounded-2xl flex items-end justify-around p-4.5 mb-6 shrink-0 relative shadow-inner">
                  <div className="w-6 bg-green-100 rounded-t h-[40%]" />
                  <div className="w-6 bg-green-200 rounded-t h-[60%]" />
                  <div className="w-6 bg-green-300 rounded-t h-[30%]" />
                  <div className="w-6 bg-green-500 rounded-t h-[80%]" />
                  <div className="w-6 bg-green-400 rounded-t h-[50%]" />
                  <div className="w-6 bg-green-600 rounded-t h-[90%]" />
                </div>

                <div className="space-y-4">
                  <div className="bg-slate-50 p-4 border border-slate-100 rounded-2xl shadow-sm">
                    <p className="text-[10px] uppercase font-bold text-slate-400">Toplam Paket Satılan</p>
                    <div className="flex justify-between items-baseline mt-1">
                      <span className="text-xl font-black text-slate-900">1,452</span>
                      <span className="text-xs text-green-600 font-bold">↑ %12</span>
                    </div>
                  </div>

                  <div className="bg-slate-50 p-4 border border-slate-100 rounded-2xl shadow-sm">
                    <p className="text-[10px] uppercase font-bold text-slate-400">Kurtarılan Gıda Miktarı</p>
                    <div className="flex justify-between items-baseline mt-1">
                      <span className="text-xl font-black text-slate-900">2.4 Ton</span>
                      <span className="text-xs text-green-600 font-bold">↑ %8</span>
                    </div>
                  </div>

                  <div className="bg-slate-50 p-4 border border-slate-100 rounded-2xl shadow-sm">
                    <p className="text-[10px] uppercase font-bold text-slate-400">Müşteri Memnuniyeti</p>
                    <div className="flex justify-between items-baseline mt-1">
                      <span className="text-xl font-black text-slate-900">4.8 / 5.0</span>
                      <span className="text-xs text-amber-500 font-bold">★ ★ ★ ★ ★</span>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* VIEW 14: FINANCE PAYOUT AND SALES LEDGER LOGGER */}
            {view === 'finance' && (
              <motion.div
                key="finance"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 pb-[80px] bg-white overflow-y-auto no-scrollbar flex flex-col p-5"
              >
                <div className="flex items-center mb-5 shrink-0">
                  <button onClick={() => setView('business')} className="text-green-800 mr-2">
                    <ChevronLeft className="w-6 h-6" />
                  </button>
                  <h1 className="text-md font-bold text-slate-900 tracking-tight flex-1 text-center mr-6">Finansal Durum</h1>
                </div>

                <div className="bg-gradient-to-tr from-green-600 to-emerald-800 text-white p-6 rounded-[22px] shadow shadow-green-600/15 mb-6 shrink-0 text-center">
                  <p className="text-xs text-green-100 font-bold">Mevcut Bakiye</p>
                  <h1 className="text-3xl font-black mt-2 font-mono">12,450.00 TL</h1>
                  <p className="text-[10px] text-green-50 mt-4 opacity-90">Son Ödeme: 12 Haziran 2024</p>
                </div>

                <h3 className="text-xs font-bold text-slate-400 tracking-wider uppercase mb-3">Son İşlemler</h3>
                <div className="space-y-4">
                  {transactions.map((tx) => (
                    <div key={tx.id} className="flex justify-between items-center py-2.5 border-b border-slate-100">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{tx.type === 'sale' ? '🛍️' : '🏦'}</span>
                        <div>
                          <p className="font-extrabold text-slate-900 text-xs">{tx.name}</p>
                          <p className="text-[10px] text-slate-400 mt-0.5">Son işlemler logu</p>
                        </div>
                      </div>
                      <span className={`text-xs font-black ${tx.type === 'sale' ? 'text-green-600' : 'text-slate-500'}`}>
                        {tx.type === 'sale' ? `+${tx.amount.toFixed(2)} TL` : `-${tx.amount.toFixed(2)} TL`}
                      </span>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

          </AnimatePresence>
        </div>

        {/* BOTTOM GLOBAL MOBILE TAB NAVIGATION BARS */}
        {view !== 'splash' && view !== 'auth' && (
          <div className="absolute bottom-0 left-0 right-0 h-[65px] bg-[#fafafa] border-t border-slate-200/50 flex justify-around items-center pb-1.5 z-50 shrink-0">
            <button
              onClick={() => setView('home')}
              className={`flex flex-col items-center justify-center p-1 w-1/5 ${
                view === 'home' || view === 'detail' || view === 'checkout' ? 'text-green-600' : 'text-slate-400'
              }`}
            >
              <HomeIcon className="w-5.5 h-5.5" />
            </button>

            <button
              onClick={() => {
                setMapSelectedPin({
                  title: 'Green Bakery',
                  desc: '🥖 Artisan Pastry Basket',
                  price: '45 TL'
                });
                setView('home'); // Map pins are displayed beautifully inside Home layout triggers
              }}
              className="flex flex-col items-center justify-center p-1 w-1/5 text-slate-400 hover:text-green-600"
            >
              <Compass className="w-5.5 h-5.5" />
            </button>

            <button
              onClick={() => setView('orders')}
              className={`flex flex-col items-center justify-center p-1 w-1/5 ${
                view === 'orders' ? 'text-green-600' : 'text-slate-400'
              }`}
            >
              <ClipboardList className="w-5.5 h-5.5" />
            </button>

            <button
              onClick={() => setView('profile')}
              className={`flex flex-col items-center justify-center p-1 w-1/5 ${
                view === 'profile' || view === 'settings' || view === 'support' ? 'text-green-600' : 'text-slate-400'
              }`}
            >
              <UserIcon className="w-5.5 h-5.5" />
            </button>
          </div>
        )}

      </div>

      {/* FILTER BOTTOM SHEET POPUPS */}
      <AnimatePresence>
        {(priceSheetOpen || distanceSheetOpen || categorySheetOpen || ratingSheetOpen) && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-[1000] flex flex-col justify-end items-center"
            onClick={() => {
              setPriceSheetOpen(false);
              setDistanceSheetOpen(false);
              setCategorySheetOpen(false);
              setRatingSheetOpen(false);
            }}
          >
            <motion.div
              initial={{ y: 200 }}
              animate={{ y: 0 }}
              exit={{ y: 200 }}
              className="bg-white rounded-t-[30px] p-6 w-full max-w-[385px] text-slate-800"
              onClick={e => e.stopPropagation()}
            >
              <h3 className="font-extrabold text-sm mb-4 text-slate-900 border-b border-slate-100 pb-2">
                {priceSheetOpen && 'Fiyat Filtresi'}
                {distanceSheetOpen && 'Mesafe Filtresi'}
                {categorySheetOpen && 'Kategori Seçimi'}
                {ratingSheetOpen && 'Puan Filtresi'}
              </h3>
              
              <div className="space-y-4">
                {priceSheetOpen && ['En Düşük Fiyat', '0 - 50 TL', '50 - 100 TL', '100 TL +'].map((opt, i) => (
                  <label key={i} className="flex justify-between items-center text-xs font-semibold cursor-pointer">
                    <span>{opt}</span>
                    <input type="radio" name="price" defaultChecked={i===0} className="text-green-600 focus:ring-green-500" />
                  </label>
                ))}
                
                {distanceSheetOpen && ['En Yakın', '0 - 2 km', '2 - 5 km', '5 km +'].map((opt, i) => (
                  <label key={i} className="flex justify-between items-center text-xs font-semibold cursor-pointer">
                    <span>{opt}</span>
                    <input type="radio" name="distance" defaultChecked={i===0} className="text-green-600 focus:ring-green-500" />
                  </label>
                ))}

                {categorySheetOpen && ['Tümü', 'Fırın', 'Yemek', 'Tatlı'].map((opt, i) => (
                  <label key={i} className="flex justify-between items-center text-xs font-semibold cursor-pointer" onClick={() => setCategoryFilter(opt)}>
                    <span>{opt}</span>
                    <input type="radio" name="category" checked={categoryFilter===opt} onChange={() => {}} className="text-green-600 focus:ring-green-500" />
                  </label>
                ))}

                {ratingSheetOpen && ['4.5+', '4.0+', '3.5+', 'Tümü'].map((opt, i) => (
                  <label key={i} className="flex justify-between items-center text-xs font-semibold cursor-pointer">
                    <span>{opt}</span>
                    <input type="radio" name="rating" defaultChecked={i===0} className="text-green-600 focus:ring-green-500" />
                  </label>
                ))}
              </div>

              <button
                onClick={() => {
                  setPriceSheetOpen(false);
                  setDistanceSheetOpen(false);
                  setCategorySheetOpen(false);
                  setRatingSheetOpen(false);
                }}
                className="w-full mt-6 bg-green-600 text-white rounded-xl py-3 text-xs font-bold"
              >
                Uygula
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
