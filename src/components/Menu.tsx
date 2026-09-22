import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, onSnapshot, addDoc, serverTimestamp, doc, query, orderBy } from 'firebase/firestore';
import { Product, Order, Settings, Category, CartItem, Side, ProductSize, ImageGallery } from '../types';
import { Plus, Minus, ShoppingBag, X, MessageCircle, MessageSquare, Check, Calendar, Building2, User, Phone, MapPin, RefreshCw, ChevronDown, Pencil, Clock, FileText, AlertCircle, ArrowLeft } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { toast } from 'sonner';

const translations = {
  pt: {
    cartTitle: 'Seu Carrinho',
    emptyCart: 'Seu carrinho está vazio',
    total: 'Total',
    next: 'Próximo: Seus Dados',
    back: 'Voltar',
    finish: 'Finalizar Pedido',
    fullName: 'Nome Completo',
    phone: 'Telefone',
    email: 'E-mail',
    birthday: 'Aniversário (Mês/Dia)',
    birthdayPlaceholder: 'MM/DD',
    street: 'Rua/Avenida',
    number: 'Nº/Apto',
    zipCode: 'CEP',
    city: 'Cidade',
    observation: 'Observação',
    orderDetails: 'Detalhes do seu Pedido',
    customCakeTitle: 'Opções de Personalização',
    chooseModel: 'Escolha o Modelo',
    chooseSize: 'Escolha o Tamanho',
    chooseDough: 'Escolha a Massa',
    chooseFillings: 'Escolha os Recheios',
    chooseFrosting: 'Escolha a Cobertura',
    chooseSides: 'Escolha os Acompanhamentos',
    excludeIngredients: 'Excluir Ingredientes',
    limitReached: 'Limite atingido',
    addToCart: 'Adicionar ao Carrinho',
    whatsappOrder: 'Pedido',
    whatsappData: 'Dados do Cliente',
    whatsappItems: 'Itens do Pedido',
    whatsappTotal: 'Total do Pedido',
    whatsappDate: 'Data',
    whatsappAt: 'às',
    pickupDate: 'Data de Entrega/Retirada',
    pickupDatePlaceholder: 'MM/DD/AAAA',
    consultMessage: 'Existem itens no pedido com valores a consultar. Aguarde a confirmação pelo WhatsApp.'
  },
  en: {
    cartTitle: 'Your Cart',
    emptyCart: 'Your cart is empty',
    total: 'Total',
    next: 'Next: Your Details',
    back: 'Back',
    finish: 'Finish Order',
    fullName: 'Full Name',
    phone: 'Phone',
    email: 'E-mail',
    birthday: 'Birthday (Month/Day)',
    birthdayPlaceholder: 'MM/DD',
    street: 'Street/Avenue',
    number: 'No./Apt',
    zipCode: 'Zip Code',
    city: 'City',
    observation: 'Observation',
    orderDetails: 'Order Details',
    customCakeTitle: 'Customize your Order',
    chooseModel: 'Choose Model',
    chooseSize: 'Choose Size',
    chooseDough: 'Choose Dough',
    chooseFillings: 'Choose Fillings',
    chooseFrosting: 'Choose Frosting',
    chooseSides: 'Choose Sides',
    excludeIngredients: 'Exclude Ingredients',
    limitReached: 'Limit reached',
    addToCart: 'Add to Cart',
    whatsappOrder: 'Order',
    whatsappData: 'Customer Data',
    whatsappItems: 'Order Items',
    whatsappTotal: 'Order Total',
    whatsappDate: 'Date',
    whatsappAt: 'at',
    pickupDate: 'Pickup/Delivery Date',
    pickupDatePlaceholder: 'MM/DD/YYYY',
    consultMessage: 'There are items with values to be consulted. Please wait for confirmation via WhatsApp.'
  }
};

export const getContrastText = (hexColor?: string): string => {
  if (!hexColor) return '#ffffff';
  let hex = hexColor.trim();
  if (hex.startsWith('#')) {
    hex = hex.slice(1);
  }
  if (hex.length === 3) {
    hex = hex.split('').map(char => char + char).join('');
  }
  if (hex.length !== 6) return '#ffffff';
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const hsp = Math.sqrt(
    0.299 * (r * r) +
    0.587 * (g * g) +
    0.114 * (b * b)
  );
  return hsp > 155 ? '#000000' : '#ffffff';
};

export const getColorWithLegibility = (hexColor?: string, defaultColor: string = '#865d39'): string => {
  if (!hexColor) return defaultColor;
  let hex = hexColor.trim();
  if (hex.startsWith('#')) {
    hex = hex.slice(1);
  }
  if (hex.length === 3) {
    hex = hex.split('').map(char => char + char).join('');
  }
  if (hex.length !== 6) return defaultColor;
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  if (luminance > 0.6) {
    return defaultColor;
  }
  return `#${hex}`;
};

export const parseScheduledTimeToMinutes = (timeStr: string): number => {
  if (!timeStr) return 9 * 60;
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return 9 * 60;
  const [_, hStr, mStr, period] = match;
  let h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (period.toUpperCase() === 'PM' && h !== 12) h += 12;
  if (period.toUpperCase() === 'AM' && h === 12) h = 0;
  return h * 60 + m;
};

export const clampScheduledTimeToHours = (timeStr: string, deliveryType: 'pickup' | 'delivery'): string => {
  const isPickup = deliveryType === 'pickup';
  const maxPmHour = isPickup ? 6 : 8; // 6 PM for pickup, 8 PM for delivery
  
  const current = (timeStr || '09:00 AM').trim();
  const parts = current.split(' ');
  const period = (parts[1] || 'AM').toUpperCase() === 'PM' ? 'PM' : 'AM';
  const [hStr = '09', mStr = '00'] = (parts[0] || '09:00').split(':');
  let h = parseInt(hStr, 10);
  let m = parseInt(mStr, 10);
  if (isNaN(h)) h = 9;
  if (isNaN(m)) m = 0;

  if (period === 'AM') {
    if (h < 9 || h > 11) h = 9;
  } else {
    // PM
    if (h !== 12 && (h < 1 || h > maxPmHour)) {
      h = maxPmHour;
      m = 0;
    }
    if (h === maxPmHour && m > 0) {
      m = 0;
    }
  }

  const formattedH = String(h).padStart(2, '0');
  const formattedM = String(m).padStart(2, '0');
  return `${formattedH}:${formattedM} ${period}`;
};

export default function Menu({ settings: initialSettings }: { settings: Settings }) {
  const settings = { ...initialSettings, language: 'en' };
  const t = translations['en'];
  const currencySymbol = settings.currency === 'USD' ? '$' : 'R$';

  const DEFAULT_CAKE_SIZES = [
    '7" - 15 to 20 Slices (Approx. 1.5kg)',
    '9" - 25 to 30 Slices (Approx. 2.5kg)',
    '12" - 40 to 50 Slices (Approx. 4.0kg)'
  ];

  const DEFAULT_CAKE_DOUGHS = [
    'Vanilla Dough',
    'Chocolate 50% Cocoa Dough',
    'Red Velvet Dough'
  ];

  const DEFAULT_CAKE_FILLINGS = [
    'Gourmet Brigadeiro (Belgian Chocolate)',
    'Traditional Coconut (Beijinho)',
    'Dulce de Leche (Caramel)',
    'Milk Cream with Red Berries'
  ];

  const DEFAULT_CAKE_TOPPINGS = [
    'Creamy Whipped Milk Nest (Chantininho)',
    'Belgian Chocolate Ganache',
    'Classic Buttercream'
  ];

  const DEFAULT_CAKE_TOPPERS = [
    'None',
    'Happy Birthday',
    'Congratulations'
  ];

  const cakeSizesList = (settings.cakeSizes && settings.cakeSizes.length > 0) ? settings.cakeSizes : DEFAULT_CAKE_SIZES;
  const cakeDoughsList = (settings.cakeDoughs && settings.cakeDoughs.length > 0) ? settings.cakeDoughs : DEFAULT_CAKE_DOUGHS;
  const cakeFillingsList = (settings.cakeFillings && settings.cakeFillings.length > 0) ? settings.cakeFillings : DEFAULT_CAKE_FILLINGS;
  const cakeToppingsList = (settings.cakeToppings && settings.cakeToppings.length > 0) ? settings.cakeToppings : DEFAULT_CAKE_TOPPINGS;
  const cakeToppersList = (settings.cakeToppers && settings.cakeToppers.length > 0) ? settings.cakeToppers : DEFAULT_CAKE_TOPPERS;

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [sides, setSides] = useState<Side[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCustomModalOpen, setIsCustomModalOpen] = useState(false);
  const [selectedProductForCustom, setSelectedProductForCustom] = useState<Product | null>(null);
  const [isDietsModalOpen, setIsDietsModalOpen] = useState(false);
  const [selectedSize, setSelectedSize] = useState<ProductSize | null>(null);
  const [mealSelections, setMealSelections] = useState<{
    removals: string[];
    sides: Side[];
  }>({
    removals: [],
    sides: []
  });
  const [sideQuantities, setSideQuantities] = useState<Record<string, number>>({});
  const [selectedCakeSize, setSelectedCakeSize] = useState<string>('');
  const [selectedDough, setSelectedDough] = useState<string>('');
  const [selectedFillings, setSelectedFillings] = useState<string[]>([]);
  const [selectedSandwichFillings, setSelectedSandwichFillings] = useState<string[]>([]);
  const [selectedTopping, setSelectedTopping] = useState<string>('');
  const [selectedToppings, setSelectedToppings] = useState<string[]>([]); // dummy if needed, but not used now
  const [selectedTopper, setSelectedTopper] = useState<string>('');
  const [b2bName, setB2bName] = useState(() => {
    try {
      const saved = localStorage.getItem('b2b_profile_save');
      return saved ? JSON.parse(saved).name || '' : '';
    } catch {
      return '';
    }
  });
  const [b2bResponsibleName, setB2bResponsibleName] = useState(() => {
    try {
      const saved = localStorage.getItem('b2b_profile_save');
      return saved ? JSON.parse(saved).manager || '' : '';
    } catch {
      return '';
    }
  });
  const [b2bPhone, setB2bPhone] = useState(() => {
    try {
      const saved = localStorage.getItem('b2b_profile_save');
      return saved ? JSON.parse(saved).phone || '' : '';
    } catch {
      return '';
    }
  });
  const [b2bAddress, setB2bAddress] = useState(() => {
    try {
      const saved = localStorage.getItem('b2b_profile_save');
      return saved ? JSON.parse(saved).address || '' : '';
    } catch {
      return '';
    }
  });
  const [b2bZipCode, setB2bZipCode] = useState(() => {
    try {
      const saved = localStorage.getItem('b2b_profile_save');
      return saved ? JSON.parse(saved).zipCode || '' : '';
    } catch {
      return '';
    }
  });
  const [b2bCity, setB2bCity] = useState(() => {
    try {
      const saved = localStorage.getItem('b2b_profile_save');
      return saved ? JSON.parse(saved).city || '' : '';
    } catch {
      return '';
    }
  });
  const [b2bFrequency, setB2bFrequency] = useState<'one-time' | 'weekly'>('one-time');
  const [isReturningB2b, setIsReturningB2b] = useState(() => {
    try {
      return localStorage.getItem('b2b_profile_save') ? true : false;
    } catch {
      return false;
    }
  });
  const [b2bSearchResults, setB2bSearchResults] = useState<any[]>([]);
  const [showB2bSearchDropdown, setShowB2bSearchDropdown] = useState(false);
  const [b2bProfiles, setB2bProfiles] = useState<any[]>([]);
  const [pqCoquetel, setPqCoquetel] = useState(0);
  const [pqMedio, setPqMedio] = useState(0);
  const [pqPremium, setPqPremium] = useState(0);
  const [b2bDate, setB2bDate] = useState('');
  const [b2bObservation, setB2bObservation] = useState('');
  const [checkoutStep, setCheckoutStep] = useState<'summary' | 'form' | 'channels' | 'b2b_channels'>('summary');
  const [selectedProductForDetails, setSelectedProductForDetails] = useState<Product | null>(null);
  const [b2bSuccessUrls, setB2bSuccessUrls] = useState<{ whatsapp: string } | null>(null);
  const [standardSuccessUrls, setStandardSuccessUrls] = useState<{ whatsapp: string } | null>(null);
  const [galleries, setGalleries] = useState<ImageGallery[]>([]);
  const [selectedStyleNumber, setSelectedStyleNumber] = useState<number | null>(null);
  const [customStyleDescription, setCustomStyleDescription] = useState<string>('');
  const [isCustomStyleSelected, setIsCustomStyleSelected] = useState<boolean>(false);
  const [formData, setFormData] = useState({
    nome: '',
    telefone: '',
    endereco: '',
    street: '',
    number: '',
    zipCode: '',
    city: '',
    aniversario: '',
    observacao: '',
    email: '',
    deliveryType: 'pickup',
    scheduledDate: '',
    scheduledTime: '09:00 AM'
  });

  const [activeScreen, setActiveScreen] = useState<'intro' | 'selector' | 'menu'>(() => {
    if (settings.introEnabled !== false) return 'intro';
    if (settings.selectorEnabled !== false) return 'selector';
    return 'menu';
  });
  const [selectedCatalog, setSelectedCatalog] = useState<'catalog1' | 'catalog2' | null>(null);

  useEffect(() => {
    if (settings) {
      if (settings.introEnabled === false && activeScreen === 'intro') {
        if (settings.selectorEnabled !== false) {
          setActiveScreen('selector');
        } else {
          setActiveScreen('menu');
        }
      } else if (settings.introEnabled === false && settings.selectorEnabled === false && activeScreen !== 'menu') {
        setActiveScreen('menu');
      }
    }
  }, [settings]);

  useEffect(() => {
    if (activeScreen === 'menu' && !selectedCatalog) {
      if (settings?.catalog1Active !== false) {
        setSelectedCatalog('catalog1');
      } else if (settings?.catalog2Active !== false) {
        setSelectedCatalog('catalog2');
      }
    }
  }, [activeScreen, selectedCatalog, settings]);

  useEffect(() => {
    if (selectedProductForDetails) {
      const product = selectedProductForDetails;
      if (product.sizes && product.sizes.length > 0) {
        setSelectedSize(product.sizes[0]);
      } else {
        setSelectedSize(null);
      }

      if (product.isCustomCake) {
        setSelectedCakeSize('');
        setSelectedDough('');
        setSelectedFillings([]);
        setSelectedTopping('');
        setSelectedTopper('');
        setSelectedStyleNumber(null);
        setCustomStyleDescription('');
        setIsCustomStyleSelected(false);
      }

      if (product.isCustomSandwich) {
        setSelectedSandwichFillings([]);
      }

      setMealSelections({
        removals: []
      });
      setSideQuantities({});
    }
  }, [selectedProductForDetails]);

  useEffect(() => {
    console.log('Menu: Inicilizando listeners...');
    setLoading(true);
    
    const unsubProducts = onSnapshot(query(collection(db, 'produtos'), orderBy('title')), (snapshot) => {
      const fetchedProducts = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product));
      console.log('Menu: Produtos carregados:', fetchedProducts.length);
      setProducts(fetchedProducts);
      setLoading(false);
    }, (error) => {
      console.error('Menu: Erro ao carregar produtos:', error);
      setLoading(false);
    });

    const unsubCategories = onSnapshot(query(collection(db, 'categorias'), orderBy('order', 'asc')), (snapshot) => {
      const fetchedCategories = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Category));
      console.log('Menu: Categorias carregadas:', fetchedCategories.length);
      setCategories(fetchedCategories);
    }, (error) => {
      console.error('Menu: Erro ao carregar categorias:', error);
    });

    const unsubSides = onSnapshot(collection(db, 'acompanhamentos'), (snapshot) => {
      const fetchedSides = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Side));
      setSides(fetchedSides);
    });

    const unsubGalleries = onSnapshot(collection(db, 'galerias'), (snapshot) => {
      setGalleries(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ImageGallery)));
    });

    const unsubB2bProfiles = onSnapshot(collection(db, 'pedidos'), (snapshot) => {
      const b2bOrders = snapshot.docs
        .map(doc => doc.data())
        .filter((o: any) => o.isB2B || o.isPJ);
      const profilesMap: Record<string, any> = {};
      b2bOrders.forEach((o: any) => {
        const name = o.b2bCompanyName || o.customerName;
        if (name && !profilesMap[name.toLowerCase()]) {
          profilesMap[name.toLowerCase()] = {
            name: name,
            manager: o.b2bManagerName || '',
            phone: o.phone || '',
            address: o.b2bAddress || o.address || ''
          };
        }
      });
      setB2bProfiles(Object.values(profilesMap));
    });

    return () => {
      unsubProducts();
      unsubCategories();
      unsubSides();
      unsubGalleries();
      unsubB2bProfiles();
    };
  }, []);

  // Load B2B Profiles for Autocomplete
  useEffect(() => {
    if (!db) return;
    try {
      const q = query(collection(db, 'pedidos'));
      const unsub = onSnapshot(q, (snapshot) => {
        const uniqueProfilesMap: Record<string, any> = {};
        snapshot.docs.forEach(docSnap => {
          const d = docSnap.data();
          if (d.isB2B || d.isPJ) {
            const companyName = d.b2bCompanyName || d.customerName || '';
            const key = companyName.toLowerCase().trim();
            if (key && !uniqueProfilesMap[key]) {
              uniqueProfilesMap[key] = {
                name: companyName,
                manager: d.b2bManagerName || '',
                phone: d.phone || '',
                address: d.b2bAddress || d.address || ''
              };
            }
          }
        });
        setB2bProfiles(Object.values(uniqueProfilesMap));
      });
      return () => unsub();
    } catch (e) {
      console.error("Error loading B2B profiles catalog:", e);
    }
  }, []);

  // Check localStorage for saved B2B profile
  useEffect(() => {
    const saved = localStorage.getItem('b2b_profile_save');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.name) setB2bName(parsed.name);
        if (parsed.manager) setB2bResponsibleName(parsed.manager);
        if (parsed.phone) setB2bPhone(parsed.phone);
        if (parsed.address) setB2bAddress(parsed.address);
        setIsReturningB2b(true);
      } catch (e) {}
    }
  }, []);

  const addToCart = (product: Product) => {
    const hasSizesOpt = !!(product.sizes && product.sizes.length > 0);
    const hasExclusionsOpt = !!(product.isMeal && product.ingredients && product.ingredients.split(',').map(i => i.trim()).filter(Boolean).length > 0);
    const hasSidesOpt = !!(product.isMeal && product.allowedSides && product.allowedSides.filter(id => sides.some(s => s.id === id)).length > 0);
    const isCustomCakeOpt = !!product.isCustomCake;
    const isCustomSandwichOpt = !!product.isCustomSandwich;
    
    // If it requires complex customization (exclusions, sides, cake, or sandwich selection)
    const requiresComplexCustomization = hasExclusionsOpt || hasSidesOpt || isCustomCakeOpt || isCustomSandwichOpt;

    // If we have selectedSize from details modal and NO complex customization is needed, add directly!
    if (hasSizesOpt && selectedSize && !requiresComplexCustomization) {
      setCart(prev => {
        const existing = prev.find(item => item.productId === product.id && !item.mealOptions && item.selectedSize?.id === selectedSize.id);
        if (existing) {
          return prev.map(item => item === existing ? { ...item, quantity: item.quantity + 1 } : item);
        }
        return [...prev, { id: Math.random().toString(36).substr(2, 9), productId: product.id, quantity: 1, selectedSize: selectedSize }];
      });
      return;
    }

    const requiresCustomization = hasSizesOpt || hasExclusionsOpt || hasSidesOpt || isCustomCakeOpt || isCustomSandwichOpt;

    if (requiresCustomization) {
      setSelectedProductForCustom(product);
      setMealSelections({
        removals: []
      });
      setSideQuantities({});
      
      // Preserve existing selectedSize if valid for this product, otherwise set first option
      if (product.sizes && product.sizes.length > 0) {
        const isAlreadySelectedSizeValid = selectedSize && product.sizes.some(s => s.id === selectedSize.id);
        if (!isAlreadySelectedSizeValid) {
          setSelectedSize(product.sizes[0]);
        }
      } else {
        setSelectedSize(null);
      }
      
      if (product.isCustomCake) {
        setSelectedCakeSize('');
        setSelectedDough('');
        setSelectedFillings([]);
        setSelectedTopping('');
        setSelectedTopper('');
        setSelectedStyleNumber(null);
        setCustomStyleDescription('');
        setIsCustomStyleSelected(false);
      }

      if (product.isCustomSandwich) {
        setSelectedSandwichFillings([]);
      }
      setIsCustomModalOpen(true);
      return;
    }

    setCart(prev => {
      const existing = prev.find(item => item.productId === product.id && !item.mealOptions && !item.selectedSize);
      if (existing) {
        return prev.map(item => item === existing ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...prev, { id: Math.random().toString(36).substr(2, 9), productId: product.id, quantity: 1 }];
    });
  };

  const incrementSizeQty = (product: Product, size: ProductSize) => {
    setCart(prev => {
      const existing = prev.find(item => item.productId === product.id && item.selectedSize?.id === size.id && !item.mealOptions && !item.cakeOptions);
      if (existing) {
        return prev.map(item => item === existing ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...prev, { id: Math.random().toString(36).substr(2, 9), productId: product.id, quantity: 1, selectedSize: size }];
    });
  };

  const decrementSizeQty = (product: Product, size: ProductSize) => {
    setCart(prev => {
      const existing = prev.find(item => item.productId === product.id && item.selectedSize?.id === size.id && !item.mealOptions && !item.cakeOptions);
      if (existing) {
        if (existing.quantity <= 1) {
          return prev.filter(item => item !== existing);
        }
        return prev.map(item => item === existing ? { ...item, quantity: item.quantity - 1 } : item);
      }
      return prev;
    });
  };

  const getMaxSandwichFillings = (sizeName: string): number => {
    const match = sizeName.match(/(\d+)/);
    if (match) {
      return parseInt(match[1], 10);
    }
    return 1;
  };

  const addMealToCart = () => {
    if (!selectedProductForCustom) return;

    if (selectedProductForCustom.isMeal) {
      if (selectedSize) {
        const sizeNameLower = selectedSize.name.toLowerCase();
        if (sizeNameLower.includes('recheio')) {
          const maxFillings = getMaxSandwichFillings(selectedSize.name);
          if (mealSelections.removals.length < maxFillings) {
            toast.error(
              settings.language === 'en'
                ? `Please select exactly ${maxFillings} ${maxFillings === 1 ? 'filling' : 'fillings'}!`
                : `Por favor, selecione exatamente ${maxFillings} ${maxFillings === 1 ? 'recheio' : 'recheios'}!`
            );
            return;
          }
          if (mealSelections.removals.length > maxFillings) {
            toast.error(
              settings.language === 'en'
                ? `You can choose a maximum of ${maxFillings} ${maxFillings === 1 ? 'filling' : 'fillings'}!`
                : `Você pode escolher no máximo ${maxFillings} ${maxFillings === 1 ? 'recheio' : 'recheios'}!`
            );
            return;
          }
        }
      }
    }

    if (selectedProductForCustom.isCustomSandwich) {
      const maxFillings = selectedSize ? getMaxSandwichFillings(selectedSize.name) : 1;
      if (selectedSandwichFillings.length === 0) {
        toast.error('Escolha pelo menos 1 recheio!');
        return;
      }
      if (selectedSandwichFillings.length > maxFillings) {
        toast.error(`Escolha no máximo ${maxFillings} ${maxFillings === 1 ? 'recheio' : 'recheios'}!`);
        return;
      }

      setCart(prev => {
        const newSandwichOptions = {
          fillings: selectedSandwichFillings
        };

        const existing = prev.find(item =>
          item.productId === selectedProductForCustom.id &&
          ((!item.selectedSize && !selectedSize) || (item.selectedSize?.id === selectedSize?.id)) &&
          item.sandwichOptions &&
          JSON.stringify([...(item.sandwichOptions.fillings || [])].sort()) === JSON.stringify([...newSandwichOptions.fillings].sort())
        );

        if (existing) {
          return prev.map(item => item.id === existing.id ? { ...item, quantity: item.quantity + 1 } : item);
        }

        return [
          ...prev,
          {
            id: Math.random().toString(36).substr(2, 9),
            productId: selectedProductForCustom.id,
            quantity: 1,
            sandwichOptions: newSandwichOptions,
            selectedSize: selectedSize || undefined
          }
        ];
      });

      setIsCustomModalOpen(false);
      setSelectedProductForCustom(null);
      setSelectedSize(null);
      return;
    }

    if (selectedProductForCustom.isCustomCake) {
      const maxFillings = settings.cakeFillingsMax || 2;
      if (selectedFillings.length > maxFillings) {
        toast.error(`Choose at most ${maxFillings} fillings!`);
        return;
      }
      
      setCart(prev => {
        const newCakeOptions = {
          size: selectedCakeSize,
          dough: selectedDough,
          fillings: selectedFillings,
          topping: selectedTopping,
          topper: selectedTopper,
          styleNumber: isCustomStyleSelected ? undefined : (selectedStyleNumber || undefined),
          customStyleDescription: isCustomStyleSelected && customStyleDescription.trim() ? customStyleDescription.trim() : undefined
        };
        
        const existing = prev.find(item => 
          item.productId === selectedProductForCustom.id && 
          item.cakeOptions &&
          item.cakeOptions.size === newCakeOptions.size &&
          item.cakeOptions.dough === newCakeOptions.dough &&
          item.cakeOptions.topping === newCakeOptions.topping &&
          item.cakeOptions.topper === newCakeOptions.topper &&
          item.cakeOptions.styleNumber === newCakeOptions.styleNumber &&
          item.cakeOptions.customStyleDescription === newCakeOptions.customStyleDescription &&
          JSON.stringify([...(item.cakeOptions.fillings || [])].sort()) === JSON.stringify([...newCakeOptions.fillings].sort())
        );

        if (existing) {
          return prev.map(item => item.id === existing.id ? { ...item, quantity: item.quantity + 1 } : item);
        }

        return [
          ...prev,
          {
            id: Math.random().toString(36).substr(2, 9),
            productId: selectedProductForCustom.id,
            quantity: 1,
            cakeOptions: newCakeOptions
          }
        ];
      });

      setIsCustomModalOpen(false);
      setSelectedProductForCustom(null);
      return;
    }
    
    const selectedSides: Side[] = [];
    Object.entries(sideQuantities).forEach(([id, qty]) => {
      const side = sides.find(s => s.id === id);
      if (side) {
        for (let i = 0; i < (qty as number); i++) {
          selectedSides.push(side);
        }
      }
    });

    const newMealOptions = selectedProductForCustom.isMeal ? {
      removals: mealSelections.removals,
      sides: selectedSides
    } : undefined;

    setCart(prev => {
      const existing = prev.find(item => 
        item.productId === selectedProductForCustom.id && 
        ((!item.selectedSize && !selectedSize) || (item.selectedSize?.id === selectedSize?.id)) &&
        (!newMealOptions || (
          JSON.stringify([...(item.mealOptions?.removals || [])].sort()) === JSON.stringify([...newMealOptions.removals].sort()) &&
          JSON.stringify([...(item.mealOptions?.sides || [])].map(s => s.id).sort()) === JSON.stringify([...newMealOptions.sides].map(s => s.id).sort())
        ))
      );

      if (existing) {
        return prev.map(item => item.id === existing.id ? { ...item, quantity: item.quantity + 1 } : item);
      }

      return [
        ...prev, 
        { 
          id: Math.random().toString(36).substr(2, 9), 
          productId: selectedProductForCustom.id, 
          quantity: 1,
          mealOptions: newMealOptions,
          selectedSize: selectedSize || undefined
        }
      ];
    });

    setIsCustomModalOpen(false);
    setSelectedProductForCustom(null);
    setSelectedSize(null);
  };

  const addDetailedProductToCart = (product: Product) => {
    if (product.isMeal) {
      if (selectedSize) {
        const sizeNameLower = selectedSize.name.toLowerCase();
        if (sizeNameLower.includes('recheio')) {
          const maxFillings = getMaxSandwichFillings(selectedSize.name);
          if (mealSelections.removals.length < maxFillings) {
            toast.error(
              settings.language === 'en'
                ? `Please select exactly ${maxFillings} ${maxFillings === 1 ? 'filling' : 'fillings'}!`
                : `Por favor, selecione exatamente ${maxFillings} ${maxFillings === 1 ? 'recheio' : 'recheios'}!`
            );
            return;
          }
          if (mealSelections.removals.length > maxFillings) {
            toast.error(
              settings.language === 'en'
                ? `You can choose a maximum of ${maxFillings} ${maxFillings === 1 ? 'filling' : 'fillings'}!`
                : `Você pode escolher no máximo ${maxFillings} ${maxFillings === 1 ? 'recheio' : 'recheios'}!`
            );
            return;
          }
        }
      }
    }

    if (product.isCustomSandwich) {
      const maxFillings = selectedSize ? getMaxSandwichFillings(selectedSize.name) : 1;
      if (selectedSandwichFillings.length === 0) {
        toast.error(settings.language === 'en' ? 'Choose at least 1 filling!' : 'Escolha pelo menos 1 recheio!');
        return;
      }
      if (selectedSandwichFillings.length > maxFillings) {
        toast.error(
          settings.language === 'en' 
            ? `Choose at most ${maxFillings} fillings!` 
            : `Escolha no máximo ${maxFillings} recheios!`
        );
        return;
      }

      setCart(prev => {
        const newSandwichOptions = {
          fillings: selectedSandwichFillings
        };

        const existing = prev.find(item =>
          item.productId === product.id &&
          ((!item.selectedSize && !selectedSize) || (item.selectedSize?.id === selectedSize?.id)) &&
          item.sandwichOptions &&
          JSON.stringify([...(item.sandwichOptions.fillings || [])].sort()) === JSON.stringify([...newSandwichOptions.fillings].sort())
        );

        if (existing) {
          return prev.map(item => item.id === existing.id ? { ...item, quantity: item.quantity + 1 } : item);
        }

        return [
          ...prev,
          {
            id: Math.random().toString(36).substr(2, 9),
            productId: product.id,
            quantity: 1,
            sandwichOptions: newSandwichOptions,
            selectedSize: selectedSize || undefined
          }
        ];
      });

      setSelectedProductForDetails(null);
      setSelectedSize(null);
      setSelectedSandwichFillings([]);
      toast.success(settings.language === 'en' ? 'Successfully added to request list!' : 'Adicionado com sucesso ao pedido!');
      return;
    }

    if (product.isCustomCake) {
      const maxFillings = settings.cakeFillingsMax || 2;
      if (selectedFillings.length > maxFillings) {
        toast.error(`Choose at most ${maxFillings} fillings!`);
        return;
      }
      
      setCart(prev => {
        const newCakeOptions = {
          size: selectedCakeSize,
          dough: selectedDough,
          fillings: selectedFillings,
          topping: selectedTopping,
          topper: selectedTopper,
          styleNumber: isCustomStyleSelected ? undefined : (selectedStyleNumber || undefined),
          customStyleDescription: isCustomStyleSelected && customStyleDescription.trim() ? customStyleDescription.trim() : undefined
        };
        
        const existing = prev.find(item => 
          item.productId === product.id && 
          item.cakeOptions &&
          item.cakeOptions.size === newCakeOptions.size &&
          item.cakeOptions.dough === newCakeOptions.dough &&
          item.cakeOptions.topping === newCakeOptions.topping &&
          item.cakeOptions.topper === newCakeOptions.topper &&
          item.cakeOptions.styleNumber === newCakeOptions.styleNumber &&
          item.cakeOptions.customStyleDescription === newCakeOptions.customStyleDescription &&
          JSON.stringify([...(item.cakeOptions.fillings || [])].sort()) === JSON.stringify([...newCakeOptions.fillings].sort())
        );

        if (existing) {
          return prev.map(item => item.id === existing.id ? { ...item, quantity: item.quantity + 1 } : item);
        }

        return [
          ...prev,
          {
            id: Math.random().toString(36).substr(2, 9),
            productId: product.id,
            quantity: 1,
            cakeOptions: newCakeOptions
          }
        ];
      });

      setSelectedProductForDetails(null);
      toast.success(settings.language === 'en' ? 'Successfully added to request list!' : 'Adicionado com sucesso ao pedido!');
      return;
    }
    
    const selectedSides: Side[] = [];
    Object.entries(sideQuantities).forEach(([id, qty]) => {
      const side = sides.find(s => s.id === id);
      if (side) {
        for (let i = 0; i < (qty as number); i++) {
          selectedSides.push(side);
        }
      }
    });

    const newMealOptions = product.isMeal ? {
      removals: mealSelections.removals,
      sides: selectedSides
    } : undefined;

    setCart(prev => {
      const existing = prev.find(item => 
        item.productId === product.id && 
        ((!item.selectedSize && !selectedSize) || (item.selectedSize?.id === selectedSize?.id)) &&
        (!newMealOptions || (
          JSON.stringify([...(item.mealOptions?.removals || [])].sort()) === JSON.stringify([...newMealOptions.removals].sort()) &&
          JSON.stringify([...(item.mealOptions?.sides || [])].map(s => s.id).sort()) === JSON.stringify([...newMealOptions.sides].map(s => s.id).sort())
        ))
      );

      if (existing) {
        return prev.map(item => item.id === existing.id ? { ...item, quantity: item.quantity + 1 } : item);
      }

      return [
        ...prev, 
        { 
          id: Math.random().toString(36).substr(2, 9), 
          productId: product.id, 
          quantity: 1,
          mealOptions: newMealOptions,
          selectedSize: selectedSize || undefined
        }
      ];
    });

    setSelectedProductForDetails(null);
    setSelectedSize(null);
    toast.success(settings.language === 'en' ? 'Successfully added to request list!' : 'Adicionado com sucesso ao pedido!');
  };

  const removeFromCart = (cartItemId: string) => {
    setCart(prev => {
      const existing = prev.find(item => item.id === cartItemId);
      if (existing && existing.quantity > 1) {
        return prev.map(item => item.id === cartItemId ? { ...item, quantity: item.quantity - 1 } : item);
      }
      return prev.filter(item => item.id !== cartItemId);
    });
  };

  const cartItemsCount = cart.reduce((total, item) => total + item.quantity, 0);
  const cartTotal = cart.reduce((total, item) => {
    const product = products.find(p => p.id === item.productId);
    const basePrice = item.selectedSize ? item.selectedSize.price : ((product?.price && product.price > 0) ? product.price : (product?.oldPrice || 0));
    let itemPrice = basePrice;
    if (item.mealOptions?.sides) {
      itemPrice += item.mealOptions.sides.reduce((sum, s) => sum + s.price, 0);
    }
    return total + itemPrice * item.quantity;
  }, 0);

  const checkMarmitifyLimit = () => {
    // Only count items currently in the cart that belong specifically to Catalog 2 categories
    const totalCatalog2Items = cart.reduce((sum, item) => {
      const product = products.find(p => p.id === item.productId);
      if (!product) return sum;
      const category = categories.find(c => c.id === product.categoryId);
      // Item belongs to Catalog 2 only if its assigned category explicitly has catalog === 'catalog2'
      const isCatalog2 = category?.catalog === 'catalog2';
      return sum + (isCatalog2 ? item.quantity : 0);
    }, 0);

    if (totalCatalog2Items > 0 && totalCatalog2Items < 10) {
      toast.error(settings.language === 'en' 
        ? `Catalog 2 (Marmitas) orders require a minimum of 10 items! Your cart only has ${totalCatalog2Items} items from this catalog.` 
        : `Os pedidos de Marmitas (Catálogo 2) exigem um mínimo de 10 itens! Seu carrinho possui apenas ${totalCatalog2Items} itens deste catálogo.`
      );
      return false;
    }
    return true;
  };

  const handleFinalizar = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!checkMarmitifyLimit()) {
      return;
    }

    // Minimum Order Validation for Delivery ($50.00)
    if (formData.deliveryType === 'delivery' && cartTotal < 50) {
      toast.error(
        `Minimum order for delivery is ${currencySymbol}50.00. Your current order is ${currencySymbol}${cartTotal.toFixed(2)}. Please add ${currencySymbol}${(50 - cartTotal).toFixed(2)} more to your cart or choose Store Pickup.`
      );
      return;
    }

    if (!formData.scheduledDate) {
      toast.error(
        settings.language === 'en'
          ? 'Please select a scheduled date for your order.'
          : 'Por favor, selecione a data agendada para o seu pedido.'
      );
      return;
    }

    const [y, m, d] = formData.scheduledDate.split('-').map(Number);
    if (y && m && d) {
      const testDate = new Date(y, m - 1, d);
      if (testDate.getDay() === 0) {
        toast.error(
          settings.language === 'en'
            ? 'Closed on Sundays! No orders can be scheduled on Sundays. Please choose Monday through Saturday.'
            : 'Fechado aos Domingos! Não é permitido agendar pedidos aos domingos. Selecione de segunda a sábado.'
        );
        return;
      }
    }

    // Operating hours validation (Pickup: 9am-6pm, Delivery: 9am-8pm)
    const timeMinutes = parseScheduledTimeToMinutes(formData.scheduledTime);
    const isPickup = formData.deliveryType === 'pickup';
    const minMinutes = 9 * 60; // 9:00 AM (540)
    const maxMinutes = isPickup ? 18 * 60 : 20 * 60; // 6:00 PM (1080) for pickup, 8:00 PM (1200) for delivery

    if (timeMinutes < minMinutes || timeMinutes > maxMinutes) {
      toast.error(
        isPickup
          ? (settings.language === 'en' 
              ? 'Store Pickup is only available between 9:00 AM and 6:00 PM.' 
              : 'A retirada só está disponível entre 09:00 e 18:00.')
          : (settings.language === 'en' 
              ? 'Delivery is only available between 9:00 AM and 8:00 PM.' 
              : 'A entrega só está disponível entre 09:00 e 20:00.')
      );
      return;
    }
    
    const hasConsultItems = cart.some(item => {
      const p = products.find(prod => prod.id === item.productId);
      return p?.priceType === 'consult' || p?.isCustomCake === true;
    });
    
    const orderItems = cart.map(item => {
      const product = products.find(p => p.id === item.productId)!;
      const basePrice = item.selectedSize ? item.selectedSize.price : ((product.price && product.price > 0) ? product.price : (product.oldPrice || 0));
      let itemPrice = basePrice;
      if (item.mealOptions?.sides) {
        itemPrice += item.mealOptions.sides.reduce((sum, s) => sum + s.price, 0);
      }

      const cleanedMealOptions = item.mealOptions ? {
        removals: item.mealOptions.removals || [],
        sides: (item.mealOptions.sides || []).map(side => ({
          id: side.id,
          name: side.name,
          price: side.price,
          type: side.type || 'side'
        }))
      } : null;

      return {
        title: item.selectedSize ? `${product.title} (${item.selectedSize.name})` : product.title,
        quantity: item.quantity,
        price: itemPrice,
        priceType: product.priceType || 'fixed',
        mealOptions: cleanedMealOptions,
        selectedSize: item.selectedSize || null,
        cakeOptions: item.cakeOptions || null,
        sandwichOptions: item.sandwichOptions || null
      };
    });

    const calculatedTax = cartTotal * 0.0825;
    const finalTotalWithTax = cartTotal + calculatedTax;

    const formattedPickupDate = `${formData.scheduledDate} @ ${formData.scheduledTime} (${formData.deliveryType === 'pickup' ? 'PICK UP' : 'DELIVERY'})`;

    const orderData: Omit<Order, 'id'> = {
      customerName: formData.nome,
      phone: formData.telefone,
      address: `${formData.street}, ${formData.number || 'S/N'} - ${formData.city} (${formData.zipCode})`,
      street: formData.street,
      number: formData.number || '',
      zipCode: formData.zipCode,
      city: formData.city,
      birthday: formData.aniversario || '',
      observation: formData.observacao || '',
      email: formData.email || '',
      deliveryType: formData.deliveryType as any,
      scheduledDate: formData.scheduledDate,
      scheduledTime: formData.scheduledTime,
      pickupDate: formattedPickupDate,
      paymentStatus: 'unpaid',
      isValidatedForProduction: false,
      items: orderItems,
      total: finalTotalWithTax,
      subtotal: cartTotal,
      taxRate: 8.25,
      taxAmount: calculatedTax,
      createdAt: serverTimestamp(),
      orderLanguage: settings.language || 'pt'
    };

    try {
      console.log('Finalizando pedido...', orderData);
      await addDoc(collection(db, 'pedidos'), orderData);
      
      const now = new Date();
      const locale = settings.language === 'en' ? 'en-US' : 'pt-BR';
      const timeStr = now.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
      const dateStr = now.toLocaleDateString(locale);

      let message = `*${t.whatsappOrder} - ${settings.brandName || settings.slug}*\n`;
      message += `*${t.whatsappDate}:* ${dateStr} ${t.whatsappAt} ${timeStr}\n\n`;
      
      message += `*--- ${t.whatsappData} ---*\n`;
      message += `*${t.fullName}:* ${formData.nome}\n`;
      message += `*${t.phone}:* ${formData.telefone}\n`;
      message += `*${t.email}:* ${formData.email}\n`;
      message += `*${t.birthday}:* ${formData.aniversario}\n`;
      message += `*Forma de Entrega/Retirada:* ${formData.deliveryType === 'pickup' ? '🛍️ PICK UP (Retirada)' : '🚚 DELIVERY (Entrega)'}\n`;
      message += `*Data Agendada:* ${formData.scheduledDate}\n`;
      message += `*Horário Agendado:* ${formData.scheduledTime}\n`;
      message += `*Full Address:* ${formData.street}\n`;
      if (formData.number) {
        message += `*Suite / Apt / No.:* ${formData.number}\n`;
      }
      message += `*City:* ${formData.city}\n`;
      message += `*Zip Code:* ${formData.zipCode}\n`;
      message += `*${t.observation}:* ${formData.observacao || '-'}\n\n`;

      message += `*--- ${t.whatsappItems} ---*\n`;
      orderItems.forEach((item, idx) => {
        const originalItem = cart[idx];
        if (item.priceType === 'consult') {
          message += `• ${item.quantity}x ${item.title} - (Value to Consult)\n`;
        } else {
          message += `• ${item.quantity}x ${item.title} - ${currencySymbol}${(item.price * item.quantity).toFixed(2)}\n`;
        }
        if (item.mealOptions) {
          if (item.mealOptions.removals.length > 0) {
            message += `  (Excluding: ${item.mealOptions.removals.join(', ')})\n`;
          }
          if (item.mealOptions.sides.length > 0) {
            const normalSidesArr = item.mealOptions.sides.filter(s => s.type !== 'swap');
            const swapSidesArr = item.mealOptions.sides.filter(s => s.type === 'swap');
            
            if (normalSidesArr.length > 0) {
              const grouped = normalSidesArr.reduce((acc: Record<string, number>, s) => { acc[s.name] = (acc[s.name] || 0) + 1; return acc; }, {});
              const str = Object.entries(grouped).map(([name, qty]) => `${name}${Number(qty) > 1 ? ` (${qty}x)` : ''}`).join(', ');
              message += `  (Sides: ${str})\n`;
            }
            if (swapSidesArr.length > 0) {
              const grouped = swapSidesArr.reduce((acc: Record<string, number>, s) => { acc[s.name] = (acc[s.name] || 0) + 1; return acc; }, {});
              const str = Object.entries(grouped).map(([name, qty]) => `${name}${Number(qty) > 1 ? ` (${qty}x)` : ''}`).join(', ');
              message += `  (Swaps: ${str})\n`;
            }
          }
        }
        if (originalItem && originalItem.cakeOptions) {
          const opts = originalItem.cakeOptions;
          if (opts.size) message += `  (Size: ${opts.size})\n`;
          if (opts.dough) message += `  (Dough: ${opts.dough})\n`;
          if (opts.fillings && opts.fillings.length > 0) message += `  (Fillings: ${opts.fillings.join(' + ')})\n`;
          if (opts.topping) message += `  (Topping: ${opts.topping})\n`;
          if (opts.topper) message += `  (Topper: ${opts.topper})\n`;
          if (opts.styleNumber) message += `  (Style Reference: Photo No. ${opts.styleNumber})\n`;
          if (opts.customStyleDescription) message += `  (Custom Design Description: ${opts.customStyleDescription})\n`;
        }
        if (originalItem && originalItem.sandwichOptions) {
          const opts = originalItem.sandwichOptions;
          if (opts.fillings && opts.fillings.length > 0) message += `  (Recheios: ${opts.fillings.join(' + ')})\n`;
        }
      });

      const calculatedTax = cartTotal * 0.0825;
      const finalTotalWithTax = cartTotal + calculatedTax;

      message += `\n*Subtotal:* ${currencySymbol}${cartTotal.toFixed(2)}`;
      message += `\n*Sales Tax (8.25%):* ${currencySymbol}${calculatedTax.toFixed(2)}`;
      message += `\n*${t.whatsappTotal}:* ${currencySymbol}${finalTotalWithTax.toFixed(2)}\n`;
      
      if (hasConsultItems) {
        message += `\n⚠️ *${t.consultMessage}*\n`;
      }
      
      message += `\n${settings.whatsappClosingMessage || (settings.language === 'en' ? 'Thank you for your order, we will contact you shortly for confirmation!' : 'Obrigada pelo pedido, aguarde que entraremos em contato para confirmação!')}`;

      message += `\n\n*Please note:* The total amount shown above already includes an 8.25% sales tax. ${formData.deliveryType === 'delivery' ? 'Delivery fees apply. ' : ''}We will contact you soon to confirm your order and delivery details. Once confirmed, please use the Zelle details provided above to submit your full payment.`;

      const encodedMessage = encodeURIComponent(message);
      const countryCode = settings.whatsappCountryCode?.replace(/\D/g, '') || '55';
      let whatsappNumber = settings.whatsappNumber?.replace(/\D/g, '') || '';
      
      // Remove country code from number if it's already there to avoid doubling (e.g. 5555...)
      if (whatsappNumber.startsWith(countryCode)) {
        whatsappNumber = whatsappNumber.slice(countryCode.length);
      }
      
      if (!whatsappNumber) {
        toast.error(settings.language === 'en' 
          ? 'Error: Representative contact number is not properly configured in the administration panel.' 
          : 'Erro: Número para contato não configurado corretamente no painel administrativo.'
        );
        return;
      }

      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      const whatsappUrl = isIOS 
        ? `https://api.whatsapp.com/send?phone=${countryCode}${whatsappNumber}&text=${encodedMessage}`
        : `https://wa.me/${countryCode}${whatsappNumber}?text=${encodedMessage}`;

      setStandardSuccessUrls({ whatsapp: whatsappUrl });
      setCheckoutStep('channels');
      toast.success(settings.language === 'en' ? 'Order saved! Select your dispatch method below.' : 'Pedido salvo! Selecione a forma de envio abaixo.');
    } catch (error) {
      console.error("Erro ao salvar pedido:", error);
      toast.error(settings.language === 'en' ? 'Error finalizing order. Please try again.' : 'Erro ao finalizar pedido. Por favor, tente novamente.');
    }
  };

  const handleCompleteStandardOrder = (url: string) => {
    setCart([]);
    setIsModalOpen(false);
    setCheckoutStep('summary');
    setStandardSuccessUrls(null);
    setFormData({ 
      nome: '', 
      telefone: '', 
      endereco: '', 
      street: '',
      number: '',
      zipCode: '',
      city: '',
      aniversario: '', 
      observacao: '', 
      email: '' 
    });
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (isIOS) {
      window.location.href = url;
    } else {
      try {
        const win = window.open(url, '_blank');
        if (!win || win.closed || typeof win.closed === 'undefined') {
          window.location.href = url;
        }
      } catch (e) {
        window.location.href = url;
      }
    }
  };

  const handleCompleteB2bOrder = (url: string) => {
    setCart([]);
    setIsModalOpen(false);
    setCheckoutStep('summary');
    setB2bSuccessUrls(null);
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (isIOS) {
      window.location.href = url;
    } else {
      try {
        const win = window.open(url, '_blank');
        if (!win || win.closed || typeof win.closed === 'undefined') {
          window.location.href = url;
        }
      } catch (e) {
        window.location.href = url;
      }
    }
  };

  const handleFinalizarB2b = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!b2bName.trim() || !b2bResponsibleName.trim() || !b2bPhone.trim() || !b2bAddress.trim() || !b2bZipCode.trim() || !b2bCity.trim() || !b2bDate) {
      toast.error('Please fill in all required fields!');
      return;
    }

    const orderItems = cart.map(item => {
      const product = products.find(p => p.id === item.productId)!;
      let titleStr = item.selectedSize ? `${product.title} (${item.selectedSize.name})` : product.title;
      if (item.cakeOptions) {
        const parts = [];
        if (item.cakeOptions.size) parts.push(`Size: ${item.cakeOptions.size}`);
        if (item.cakeOptions.dough) parts.push(`Dough: ${item.cakeOptions.dough}`);
        if (item.cakeOptions.fillings && item.cakeOptions.fillings.length > 0) parts.push(`Fillings: ${item.cakeOptions.fillings.join(' + ')}`);
        if (item.cakeOptions.topping) parts.push(`Topping: ${item.cakeOptions.topping}`);
        if (item.cakeOptions.topper) parts.push(`Topper: ${item.cakeOptions.topper}`);
        if (item.cakeOptions.styleNumber) parts.push(`Estilo nº ${item.cakeOptions.styleNumber}`);
        if (item.cakeOptions.customStyleDescription) parts.push(`Estilo Personalizado: ${item.cakeOptions.customStyleDescription}`);
        titleStr += ` [${parts.join(', ')}]`;
      }
      if (item.sandwichOptions) {
        const parts = [];
        if (item.sandwichOptions.fillings && item.sandwichOptions.fillings.length > 0) parts.push(`Recheios: ${item.sandwichOptions.fillings.join(' + ')}`);
        titleStr += ` [${parts.join(', ')}]`;
      }
      return {
        title: titleStr,
        quantity: item.quantity,
        price: 0,
        priceType: 'consult'
      };
    });

    const b2bOrderObj = {
      customerName: b2bName,
      phone: b2bPhone,
      address: b2bAddress,
      zipCode: b2bZipCode,
      city: b2bCity,
      pickupDate: b2bDate ? (() => {
        const [year, month, day] = b2bDate.split('-');
        return `${month}/${day}/${year}`;
      })() : '',
      birthday: '',
      observation: b2bObservation,
      email: '',
      items: orderItems,
      total: 0,
      createdAt: serverTimestamp(),
      orderLanguage: 'en',
      isB2B: true,
      isPJ: true,
      b2bManagerName: b2bResponsibleName,
      b2bFrequency: b2bFrequency,
      b2bCompanyName: b2bName,
      b2bAddress: b2bAddress,
      b2bZipCode: b2bZipCode,
      b2bCity: b2bCity
    };

    try {
      console.log('Sending corporate B2B order request...', b2bOrderObj);
      await addDoc(collection(db, 'pedidos'), b2bOrderObj);
      
      // Persist client details in localStorage so it autofills on subsequent visits!
      localStorage.setItem('b2b_profile_save', JSON.stringify({
        name: b2bName,
        manager: b2bResponsibleName,
        phone: b2bPhone,
        address: b2bAddress,
        zipCode: b2bZipCode,
        city: b2bCity
      }));
      setIsReturningB2b(true);

      const now = new Date();
      const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
      const dateStr = now.toLocaleDateString('en-US');

      let message = `*Corporate Order Request - ${settings.brandName || settings.slug}*\n`;
      message += `*Date:* ${dateStr} at ${timeStr}\n\n`;
      message += `*--- COMPANY DETAILS ---*\n`;
      message += `*Company Name:* ${b2bName}\n`;
      message += `*Contact Manager:* ${b2bResponsibleName}\n`;
      message += `*Phone:* ${b2bPhone}\n`;
      message += `*Delivery Address:* ${b2bAddress}\n`;
      message += `*Zip Code:* ${b2bZipCode}\n`;
      message += `*City:* ${b2bCity}\n`;
      message += `*Frequency:* ${b2bFrequency === 'weekly' ? 'Weekly Contract (Recurring)' : 'One-Time Order (Spot)'}\n`;
      message += `*Target Start Date:* ${b2bOrderObj.pickupDate}\n`;
      if (b2bObservation) {
        message += `*Notes:* ${b2bObservation}\n`;
      }
      message += `\n*--- ORDERED ITEMS ---*\n`;
      orderItems.forEach(item => {
        message += `• ${item.quantity}x ${item.title}\n`;
      });
      message += `\n*Please note:* We’ve received your request and will contact you shortly to confirm pricing and delivery details. After confirmation, we will send you a secure payment link including any applicable delivery fee.\n`;
      
      const encodedMessage = encodeURIComponent(message);
      const countryCode = settings.whatsappCountryCode?.replace(/\D/g, '') || '55';
      let whatsappNumber = settings.whatsappNumber?.replace(/\D/g, '') || '';
      if (whatsappNumber.startsWith(countryCode)) {
        whatsappNumber = whatsappNumber.slice(countryCode.length);
      }

      if (!whatsappNumber) {
        toast.error('Representative contact number is not fully configured in the Admin panel.');
        return;
      }

      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      const whatsappUrl = isIOS 
        ? `https://api.whatsapp.com/send?phone=${countryCode}${whatsappNumber}&text=${encodedMessage}`
        : `https://wa.me/${countryCode}${whatsappNumber}?text=${encodedMessage}`;

      // Save URLs and go to success channels page
      setB2bSuccessUrls({ whatsapp: whatsappUrl });
      setCheckoutStep('b2b_channels');
      toast.success('Corporate order saved! Choose how you would like to submit below.');
    } catch (error) {
      console.error('Error saving B2B corporate order details:', error);
      toast.error('Failed to submit corporate request. Please verify and try again.');
    }
  };

  if (activeScreen === 'intro') {
    return (
      <div className="flex-grow flex flex-col items-center justify-center min-h-screen p-4 select-none">
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="glass max-w-md w-full rounded-3xl p-8 border border-white/20 shadow-2xl flex flex-col items-center text-center space-y-8"
        >
          {/* Logo Frame */}
          <div className="relative mt-4">
            <div 
              className="w-32 h-32 rounded-full p-1 flex items-center justify-center overflow-hidden border-2"
              style={{ borderColor: settings.primaryColor }}
            >
              <img 
                src={settings.logo} 
                alt="Logo" 
                className="w-full h-full object-cover rounded-full"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>

          {/* Texts Section */}
          <div className="space-y-4">
            <h1 className="text-3xl font-serif text-black font-extrabold italic tracking-tight">
              {settings.introTitle || 'Dendê Foods'}
            </h1>
            
            <div className="flex items-center justify-center gap-4 py-2">
              <div className="h-[1px] w-12 bg-black/20" />
              <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: settings.primaryColor }} />
              <div className="h-[1px] w-12 bg-black/20" />
            </div>

            <p className="text-xl font-serif italic text-black/80 font-medium">
              {settings.introSubtitle || 'From sacred nature to your plate'}
            </p>
            
            <p className="text-sm font-medium opacity-70 italic max-w-xs mx-auto">
              {settings.introDescription || 'Nourish your body, mind, and soul.'}
            </p>
          </div>

          {/* CTA Button */}
          <div className="w-full pt-4 space-y-4">
            <button
              onClick={() => {
                if (settings.selectorEnabled !== false) {
                  setActiveScreen('selector');
                } else {
                  setActiveScreen('menu');
                }
              }}
              className="w-full py-4 px-6 rounded-full font-bold text-sm tracking-widest uppercase shadow-xl hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer"
              style={{ backgroundColor: settings.primaryColor, color: getContrastText(settings.primaryColor) }}
            >
              {settings.introButtonText || 'INICIAR MINHA JORNADA'}
            </button>
            
            <p className="text-[10px] font-mono font-bold tracking-widest opacity-60 uppercase text-black pt-2">
              {settings.introBottomText || '100% ARTESANAL & AFRO-BRASILEIRO'}
            </p>
          </div>
        </motion.div>
      </div>
    );
  }

  if (activeScreen === 'selector') {
    return (
      <div className="flex-grow flex flex-col items-center justify-center min-h-screen p-4 select-none">
        <motion.div 
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -15 }}
          className="w-full max-w-[605px] flex flex-col items-center space-y-4 sm:space-y-6 py-2 sm:py-6"
        >
          {/* Circular Header Logo */}
          <div 
            className="w-32 h-32 sm:w-44 sm:h-44 rounded-full bg-white p-1.5 shadow-lg border-2 flex items-center justify-center overflow-hidden flex-shrink-0"
            style={{ borderColor: settings.primaryColor || '#000000' }}
          >
            <img 
              src={settings.logo} 
              alt="Logo" 
              className="w-full h-full object-cover rounded-full"
              referrerPolicy="no-referrer"
            />
          </div>

          <div className="text-center space-y-1">
            <h2 className="text-4xl font-serif font-bold tracking-tight text-center" style={{ color: settings.textColor || '#000000' }}>
              {settings.selectorTitle || settings.brandName || 'Dendê Foods'}
            </h2>
            <p className="text-xs font-bold tracking-wide uppercase opacity-60" style={{ color: settings.textColor || '#333333' }}>
              {settings.selectorSubtitle || 'Escolha sua experiência'}
            </p>
          </div>

          {/* Cards Grid - Lado a Lado na vertical e horizontal */}
          <div className="grid grid-cols-2 gap-3.5 w-full mt-4 sm:mt-6">
            {/* Card 1 */}
            {settings.catalog1Active !== false && (
              <motion.div
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  setSelectedCatalog('catalog1');
                  setActiveScreen('menu');
                }}
                className="glass rounded-2xl p-2.5 flex flex-col items-center cursor-pointer text-center group border border-white/20 shadow-md justify-between"
              >
                <div 
                  className="w-full rounded-xl overflow-hidden bg-white/50 shadow-inner"
                  style={{ aspectRatio: '1 / 1.17' }}
                >
                  <img 
                    src={settings.catalog1Image || 'https://i.ibb.co/X0vYy7L/cakes.png'} 
                    alt="Catalog 1" 
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="mt-2.5 space-y-1 w-full flex-grow flex flex-col justify-start">
                  <h3 className="text-xs sm:text-sm font-serif font-black uppercase tracking-wide text-black transition-colors leading-tight">
                    {settings.catalog1Title || 'Acarajé & Pratos'}
                  </h3>
                  {settings.catalog1Desc && (
                    <p className="text-[10px] text-black/75 font-semibold leading-tight px-1 block line-clamp-2">
                      {settings.catalog1Desc}
                    </p>
                  )}
                </div>
              </motion.div>
            )}

            {/* Card 2 */}
            {settings.catalog2Active !== false && (
              <motion.div
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  setSelectedCatalog('catalog2');
                  setActiveScreen('menu');
                }}
                className="glass rounded-2xl p-2.5 flex flex-col items-center cursor-pointer text-center group border border-white/20 shadow-md justify-between"
              >
                <div 
                  className="w-full rounded-xl overflow-hidden bg-white/50 shadow-inner"
                  style={{ aspectRatio: '1 / 1.17' }}
                >
                  <img 
                    src={settings.catalog2Image || 'https://i.ibb.co/X0vYy7L/cakes.png'} 
                    alt="Catalog 2" 
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="mt-2.5 space-y-1 w-full flex-grow flex flex-col justify-start">
                  <h3 className="text-xs sm:text-sm font-serif font-black uppercase tracking-wide text-black transition-colors leading-tight">
                    {settings.catalog2Title || 'Bebidas & Sobremesas'}
                  </h3>
                  {settings.catalog2Desc && (
                    <p className="text-[10px] text-black/75 font-semibold leading-tight px-1 block line-clamp-2">
                       {settings.catalog2Desc}
                    </p>
                  )}
                </div>
              </motion.div>
            )}
          </div>

        </motion.div>
        {renderDietsModal()}
      </div>
    );
  }

  if (loading && activeScreen === 'menu') {
    return (
      <div className="flex-grow flex flex-col items-center justify-center min-h-[50vh] p-4 text-center select-none">
        <div 
          className="w-12 h-12 border-4 border-t-transparent rounded-full animate-spin" 
          style={{ borderColor: settings.primaryColor }}
        />
        <p className="mt-4 font-sans font-semibold text-sm text-black/60">
          {settings.language === 'en' ? 'Loading catalog...' : 'Carregando catálogo...'}
        </p>
      </div>
    );
  }

  const filteredCategories = categories.filter(category => {
    const cat = category.catalog || 'catalog1';
    
    // If a category belongs specifically to b2b/corporate, hide it from normal catalogs
    if (cat === 'catalog_b2b' || cat === 'b2b') {
      return false;
    }
    
    if (selectedCatalog) {
      return cat === 'both' || cat === selectedCatalog;
    }
    
    return true;
  });

  return (
    <div className="flex-grow flex flex-col items-center p-4 pb-32">
      {settings.selectorEnabled !== false && (
        <button
          onClick={() => {
            setSelectedCatalog(null);
            setActiveScreen('selector');
          }}
          className="mt-4 mb-2 px-4 py-2 bg-white/50 backdrop-blur-md hover:bg-white/80 text-black text-xs font-bold rounded-full transition-transform active:scale-95 flex items-center gap-1 shadow-sm border border-white/20 cursor-pointer"
        >
          ← Back to Catalogs
        </button>
      )}

       <div className="mt-8 mb-4 relative">
        <div 
          className="w-40 h-40 rounded-full bg-white p-1 shadow-2xl overflow-hidden flex items-center justify-center border-2"
          style={{ borderColor: settings.primaryColor || '#000000' }}
        >
          <img 
            src={
              selectedCatalog === 'catalog1'
                ? (settings.catalog1Image || 'https://i.ibb.co/X0vYy7L/cakes.png')
                : selectedCatalog === 'catalog2'
                  ? (settings.catalog2Image || 'https://i.ibb.co/68XwD57/meals.png')
                  : (settings.logo || 'https://i.ibb.co/1t0DZbPG/patitour-2026-06-05-T085539-099.png')
            } 
            alt="Logo" 
            className="w-full h-full object-cover rounded-full"
            referrerPolicy="no-referrer"
          />
        </div>
      </div>

      <h1 className="text-4xl font-serif font-bold mb-2 text-center tracking-tight" style={{ color: settings.primaryColor }}>
        {settings.brandName || 'Easy Plate Menu'}
      </h1>

      {(() => {
        const text = selectedCatalog === 'catalog1'
          ? (settings.catalog1Slogan || settings.catalog1Desc || settings.slogan || '')
          : selectedCatalog === 'catalog2'
            ? (settings.catalog2Slogan || settings.catalog2Desc || settings.slogan || '')
            : (settings.slogan || 'O sabor que você merece, a um clique de distância.');

        if (selectedCatalog) {
          const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
          if (lines.length > 0) {
            return (
              <div className="flex flex-col items-center mb-12 max-w-sm mx-auto bg-white/40 backdrop-blur-md p-5 rounded-[2rem] border border-white/20 shadow-md">
                <ul className="text-left space-y-2.5 text-xs text-black/80 font-sans font-semibold">
                  {lines.map((line, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="shrink-0 select-none mt-0.5" style={{ color: settings.primaryColor || '#865d39' }}>✦</span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          }
        }

        return (
          <p className="font-medium mb-12 text-center whitespace-pre-wrap max-w-md mx-auto" style={{ color: settings.textColor || '#3f2b1b' }}>
            {text}
          </p>
        );
      })()}



      <div className="w-full max-w-2xl space-y-12">
        {filteredCategories.length > 0 ? (
          filteredCategories.map((category) => {
            const categoryProducts = products.filter(p => p.categoryId === category.id && p.isActive !== false);
            if (categoryProducts.length === 0) return null;

            return (
              <div key={category.id} className="space-y-6">
                <div className="border-b border-white/20 pb-2">
                  <h2 className="text-2xl font-serif font-bold italic" style={{ color: settings.primaryColor }}>
                    {category.title}
                  </h2>
                </div>
                <div className="space-y-4">
                  {categoryProducts.map((product) => (
                    <motion.div 
                      key={product.id}
                      initial={{ opacity: 0, y: 20 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      onClick={(e) => {
                        // If user click is inside the cart button container, don't trigger card action
                        if ((e.target as HTMLElement).closest('.cart-button-area')) {
                          return;
                        }
                        
                        setSelectedProductForDetails(product);
                        if (product.sizes && product.sizes.length > 0) {
                          setSelectedSize(product.sizes[0]);
                        } else {
                          setSelectedSize(null);
                        }
                      }}
                      className="glass rounded-2xl p-3.5 sm:p-5 flex gap-3.5 sm:gap-5 items-center cursor-pointer hover:shadow-md transition-all duration-300 w-full min-h-[110px] sm:min-h-[140px]"
                    >
                      <div className="w-20 h-20 sm:w-28 sm:h-28 rounded-xl overflow-hidden flex-shrink-0 bg-white/50 shadow-sm border border-black/5">
                        <img src={product.image} alt={product.title} className="w-full h-full object-cover" />
                      </div>
                      <div className="flex-grow flex-shrink min-w-0 text-black flex flex-col items-start gap-1 pr-0.5">
                        <h3 className="text-sm sm:text-base md:text-lg font-serif font-bold text-black leading-tight break-words w-full">{product.title}</h3>
                        {product.description && (
                          <p className="text-[10px] sm:text-xs text-black/75 leading-tight break-words w-full">
                            {product.description}
                          </p>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedProductForDetails(product);
                            if (product.sizes && product.sizes.length > 0) {
                              setSelectedSize(product.sizes[0]);
                            } else {
                              setSelectedSize(null);
                            }
                          }}
                          className="text-[10px] uppercase tracking-wider font-extrabold underline block transition-all focus:outline-none cursor-pointer hover:opacity-80 py-0.5 text-left"
                          style={{ color: settings.primaryColor }}
                        >
                          {settings.language === 'en' ? 'View Details' : 'Ver Detalhes'}
                        </button>
                        <div className="flex flex-col items-start mt-0.5">
                          {(product.isCustomCake || product.priceType === 'consult') ? (
                            <span className="text-[9px] sm:text-[10px] uppercase font-serif font-black tracking-wider px-2 py-0.5 rounded-lg bg-amber-500/10 text-amber-950 border border-amber-500/20">
                              {settings.language === 'en' ? 'On Request' : 'A Consultar'}
                            </span>
                          ) : product.sizes && product.sizes.length > 0 ? (
                            <>
                              <p className="text-xs sm:text-base font-bold" style={{ color: settings.primaryColor }}>
                                From {currencySymbol}{Math.min(...product.sizes.map(s => s.price)).toFixed(2)}
                              </p>
                            </>
                          ) : ((product.price && product.price > 0) || (product.oldPrice && product.oldPrice > 0)) ? (
                            <>
                              {product.price && product.price > 0 && product.oldPrice && product.oldPrice > 0 ? (
                                <>
                                  <span className="text-[9px] sm:text-xs line-through opacity-40">
                                    {currencySymbol}{product.oldPrice.toFixed(2)}
                                  </span>
                                  <p className="text-xs sm:text-base font-bold" style={{ color: settings.primaryColor }}>
                                    {currencySymbol}{product.price.toFixed(2)}
                                  </p>
                                </>
                              ) : (
                                <p className="text-xs sm:text-base font-bold" style={{ color: settings.primaryColor }}>
                                  {currencySymbol}{(product.price && product.price > 0 ? product.price : product.oldPrice).toFixed(2)}
                                </p>
                              )}
                            </>
                          ) : (
                            <span className="text-[9px] sm:text-[10px] uppercase font-serif font-black tracking-wider px-2 py-0.5 rounded-lg bg-amber-500/10 text-amber-950 border border-amber-500/20">
                              {settings.language === 'en' ? 'On Request' : 'A Consultar'}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex-shrink-0 flex items-center justify-center cart-button-area pl-1 z-10">
                        {(() => {
                          const requiresCustomization = !!((product.sizes && product.sizes.length > 0) || product.isCustomCake || product.isMeal);
                          const totalQty = cart.filter(item => item.productId === product.id).reduce((sum, item) => sum + item.quantity, 0);

                          if (requiresCustomization) {
                            if (totalQty > 0) {
                              return (
                                <div className="flex items-center gap-1 bg-white/75 backdrop-blur-sm p-1 rounded-full border border-black/10 shadow-md">
                                  <button 
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const productCartItems = cart.filter(item => item.productId === product.id);
                                      if (productCartItems.length > 0) {
                                        const lastItem = productCartItems[productCartItems.length - 1];
                                        removeFromCart(lastItem.id);
                                      }
                                    }}
                                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white hover:bg-gray-100 flex items-center justify-center shadow-sm border border-gray-200 cursor-pointer active:scale-95 transition-all text-black focus:outline-none"
                                  >
                                    <Minus size={12} />
                                  </button>
                                  <span className="font-bold text-xs sm:text-sm min-w-[14px] sm:min-w-[20px] text-center text-black">
                                    {totalQty}
                                  </span>
                                  <button 
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedProductForDetails(product);
                                      if (product.sizes && product.sizes.length > 0) {
                                        setSelectedSize(product.sizes[0]);
                                      } else {
                                        setSelectedSize(null);
                                      }
                                    }}
                                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center shadow-md cursor-pointer active:scale-95 transition-all focus:outline-none"
                                    style={{ backgroundColor: settings.primaryColor, color: getContrastText(settings.primaryColor) }}
                                  >
                                    <Plus size={12} />
                                  </button>
                                </div>
                              );
                            } else {
                              return (
                                <button 
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedProductForDetails(product);
                                    if (product.sizes && product.sizes.length > 0) {
                                      setSelectedSize(product.sizes[0]);
                                    } else {
                                      setSelectedSize(null);
                                    }
                                  }}
                                  className="w-8 h-8 sm:w-10 sm:h-10 rounded-full shadow-lg font-bold hover:scale-105 active:scale-95 transition-all cursor-pointer flex items-center justify-center focus:outline-none"
                                  style={{ backgroundColor: settings.primaryColor, color: getContrastText(settings.primaryColor) }}
                                >
                                  <Plus size={16} />
                                </button>
                              );
                            }
                          } else {
                            if (totalQty > 0) {
                              return (
                                <div className="flex items-center gap-1 bg-white/75 backdrop-blur-sm p-1 rounded-full border border-black/10 shadow-md">
                                  <button 
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const item = cart.find(i => i.productId === product.id);
                                      if (item) removeFromCart(item.id);
                                    }}
                                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white hover:bg-gray-100 flex items-center justify-center shadow-sm border border-gray-200 cursor-pointer active:scale-95 transition-all text-black focus:outline-none"
                                  >
                                    <Minus size={12} />
                                  </button>
                                  <span className="font-bold text-xs sm:text-sm min-w-[14px] sm:min-w-[20px] text-center text-black">
                                    {totalQty}
                                  </span>
                                  <button 
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      addToCart(product);
                                    }}
                                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center shadow-md cursor-pointer active:scale-95 transition-all focus:outline-none"
                                    style={{ backgroundColor: settings.primaryColor, color: getContrastText(settings.primaryColor) }}
                                  >
                                    <Plus size={12} />
                                  </button>
                                </div>
                              );
                            } else {
                              return (
                                <button 
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    addToCart(product);
                                  }}
                                  className="w-8 h-8 sm:w-10 sm:h-10 rounded-full shadow-lg font-bold hover:scale-105 active:scale-95 transition-all cursor-pointer flex items-center justify-center focus:outline-none"
                                  style={{ backgroundColor: settings.primaryColor, color: getContrastText(settings.primaryColor) }}
                                >
                                  <Plus size={16} />
                                </button>
                              );
                            }
                          }
                        })()}
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            );
          })
        ) : (
          <div className="text-center p-12 opacity-60 glass rounded-2xl">
            Nenhum produto encontrado.
          </div>
        )}
      </div>

      <AnimatePresence>
        {cartItemsCount > 0 && (
          <motion.div 
            initial={{ y: 100 }}
            animate={{ y: 0 }}
            exit={{ y: 100 }}
            className="fixed bottom-6 left-4 right-4 max-w-2xl mx-auto z-40"
          >
            <button 
              onClick={() => setIsModalOpen(true)}
              className="w-full h-16 rounded-2xl shadow-2xl flex items-center justify-between px-6 font-bold text-lg transition-transform active:scale-95 cursor-pointer"
              style={{ backgroundColor: settings.primaryColor, color: getContrastText(settings.primaryColor) }}
            >
              <div className="flex items-center gap-3 font-serif">
                <ShoppingBag size={24} />
                <span>View Order</span>
              </div>
              <div className="flex items-center gap-2 font-serif text-sm">
                <span className="bg-white/20 px-2.5 py-1 rounded-full">{cartItemsCount} {cartItemsCount === 1 ? 'item' : 'itens'}</span>
                <span>{currencySymbol}{cartTotal.toFixed(2)}</span>
              </div>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                setIsModalOpen(false);
                setCheckoutStep('summary');
              }}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative w-full max-w-lg bg-[#ece6db] rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] force-dark-headings"
            >
              <div className="p-6 border-b border-gray-200 flex items-center justify-between">
                <h2 className="text-2xl font-serif font-bold" style={{ color: '#000000' }}>
                  {checkoutStep === 'summary' ? t.cartTitle : t.finish}
                </h2>
                <button 
                  onClick={() => {
                    setIsModalOpen(false);
                    setCheckoutStep('summary');
                  }} 
                  className="p-2 hover:bg-gray-100 rounded-full"
                  style={{ color: '#000000' }}
                >
                  <X size={24} />
                </button>
              </div>
              
              <div className="p-6 overflow-y-auto">
                {checkoutStep === 'summary' ? (
                  <div className="space-y-6">
                    <div className="space-y-4">
                      {cart.map((item) => {
                        const product = products.find(p => p.id === item.productId);
                        if (!product) return null;
                        return (
                          <div key={item.id} className="flex items-center gap-3 bg-white/40 p-3 rounded-2xl border border-white/20 w-full justify-between">
                            <div className="flex items-center gap-3 min-w-0 flex-grow">
                              <img src={product.image} alt={product.title} className="w-12 h-12 rounded-xl object-cover flex-shrink-0 bg-white/50" />
                              <div className="flex-grow min-w-0">
                                <h4 className="font-bold text-sm text-black leading-tight break-words w-full">{product.title}</h4>
                                
                                 {item.selectedSize && (
                                  <span className="inline-block bg-[#ffedd5] text-[#7c2d12] text-[10px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded-md leading-none mt-1 border border-[#fed7aa] whitespace-normal break-words max-w-full">
                                    {(settings.language === 'en' ? 'Size' : 'Tamanho')}: {item.selectedSize.name}
                                  </span>
                                )}

                                {item.mealOptions && (
                                  <div className="text-[10px] leading-tight mt-1 text-black/60 break-words w-full">
                                    {item.mealOptions.removals.length > 0 && `Exclude: ${item.mealOptions.removals.join(', ')}`}
                                    {item.mealOptions.removals.length > 0 && item.mealOptions.sides.length > 0 && ' • '}
                                    {item.mealOptions.sides.length > 0 && (() => {
                                      const normalSidesArr = item.mealOptions.sides.filter(s => s.type !== 'swap');
                                      const swapSidesArr = item.mealOptions.sides.filter(s => s.type === 'swap');
                                      
                                      const formatter = (arr: any[]) => Object.entries(arr.reduce((acc: Record<string, number>, s) => { 
                                        acc[s.name] = (acc[s.name] || 0) + 1; 
                                        return acc; 
                                      }, {})).map(([name, qty]) => `${name}${Number(qty) > 1 ? ` (${qty}x)` : ''}`).join(', ');

                                      const listParts = [];
                                      if (normalSidesArr.length > 0) {
                                        listParts.push(`Sides: ${formatter(normalSidesArr)}`);
                                      }
                                      if (swapSidesArr.length > 0) {
                                        listParts.push(`Swaps: ${formatter(swapSidesArr)}`);
                                      }
                                      return listParts.join(' • ');
                                    })()}
                                  </div>
                                )}

                                {item.cakeOptions && (
                                  <div className="text-[10px] leading-tight mt-1.5 space-y-0.5 text-black/60 break-words w-full">
                                    {item.cakeOptions.size && (
                                      <div>Size: <span className="font-bold text-black">{item.cakeOptions.size}</span></div>
                                    )}
                                    {item.cakeOptions.dough && (
                                      <div>Dough: <span className="font-bold text-black">{item.cakeOptions.dough}</span></div>
                                    )}
                                    {item.cakeOptions.fillings && item.cakeOptions.fillings.length > 0 && (
                                      <div>Filling: <span className="font-bold text-black">{item.cakeOptions.fillings.join(' + ')}</span></div>
                                    )}
                                    {item.cakeOptions.topping && (
                                      <div>Topping: <span className="font-bold text-black">{item.cakeOptions.topping}</span></div>
                                    )}
                                    {item.cakeOptions.topper && (
                                      <div>Topper: <span className="font-bold text-black">{item.cakeOptions.topper}</span></div>
                                    )}
                                    {item.cakeOptions.styleNumber && (
                                      <div>Cake Reference: <span className="font-bold text-black">Photo No. {item.cakeOptions.styleNumber}</span></div>
                                    )}
                                    {item.cakeOptions.customStyleDescription && (
                                      <div>Custom Cake Design: <span className="font-bold text-black">{item.cakeOptions.customStyleDescription}</span></div>
                                    )}
                                  </div>
                                )}
                                {item.sandwichOptions && (
                                  <div className="text-[10px] leading-tight mt-1.5 space-y-0.5 text-black/60 break-words w-full">
                                    {item.sandwichOptions.fillings && item.sandwichOptions.fillings.length > 0 && (
                                      <div>Recheios: <span className="font-bold text-black">{item.sandwichOptions.fillings.join(' + ')}</span></div>
                                    )}
                                  </div>
                                )}
                                <div className="flex flex-col items-start mt-1.5">
                                  {(product.isCustomCake || product.priceType === 'consult') ? (
                                    <span className="text-[10px] uppercase font-serif font-black tracking-wider px-2.5 py-1 rounded-xl bg-amber-500/10 text-amber-950 border border-amber-500/20">
                                      {settings.language === 'en' ? 'On Request' : 'A Consultar'}
                                    </span>
                                  ) : item.selectedSize ? (
                                    <>
                                      {item.selectedSize.oldPrice && item.selectedSize.oldPrice > 0 && (
                                        <span className="text-[10px] line-through opacity-40">
                                          {currencySymbol}{item.selectedSize.oldPrice.toFixed(2)}
                                        </span>
                                      )}
                                      <p className="text-xs font-bold text-black">
                                        {currencySymbol}{((item.selectedSize.price + (item.mealOptions?.sides.reduce((sum, s) => sum + s.price, 0) || 0)) * item.quantity).toFixed(2)}
                                      </p>
                                    </>
                                  ) : ((product.price && product.price > 0) || (product.oldPrice && product.oldPrice > 0)) ? (
                                    <>
                                      {product.price && product.price > 0 && product.oldPrice && product.oldPrice > 0 ? (
                                        <>
                                          <span className="text-[10px] line-through opacity-40">
                                            {currencySymbol}{product.oldPrice.toFixed(2)}
                                          </span>
                                          <p className="text-xs font-bold text-black">
                                            {currencySymbol}{((product.price + (item.mealOptions?.sides.reduce((sum, s) => sum + s.price, 0) || 0)) * item.quantity).toFixed(2)}
                                          </p>
                                        </>
                                      ) : (
                                        <p className="text-xs font-bold text-black">
                                          {currencySymbol}{(((product.price && product.price > 0 ? product.price : product.oldPrice) + (item.mealOptions?.sides.reduce((sum, s) => sum + s.price, 0) || 0)) * item.quantity).toFixed(2)}
                                        </p>
                                      )}
                                    </>
                                  ) : (
                                    <span className="text-[10px] uppercase font-serif font-black tracking-wider px-2.5 py-1 rounded-xl bg-amber-500/10 text-amber-950 border border-amber-500/20">
                                      {settings.language === 'en' ? 'On Request' : 'A Consultar'}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2.5 flex-shrink-0 pl-2">
                              <button 
                                onClick={() => removeFromCart(item.id)}
                                className="w-8 h-8 rounded-full bg-white flex items-center justify-center opacity-80 shadow-sm border border-gray-100 active:scale-95 transition-all select-none focus:outline-none"
                              >
                                <Minus size={16} style={{ color: '#000000' }} />
                              </button>
                              <span className="font-bold text-sm text-black min-w-[14px] text-center">{item.quantity}</span>
                              <button 
                                onClick={() => {
                                  setCart(prev => prev.map(i => i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i));
                                }}
                                className="w-8 h-8 rounded-full flex items-center justify-center shadow-sm font-bold active:scale-95 transition-all select-none focus:outline-none"
                                style={{ backgroundColor: settings.primaryColor, color: getContrastText(settings.primaryColor) }}
                              >
                                <Plus size={16} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    
                    <div className="pt-4 border-t border-gray-200 flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <span className="text-lg font-bold" style={{ color: '#000000' }}>{t.total}</span>
                        <span className="text-2xl font-bold" style={{ color: '#000000' }}>
                          {currencySymbol}{cartTotal.toFixed(2)}
                        </span>
                      </div>
                      <div className="p-3 rounded-xl bg-yellow-50 border border-yellow-100 text-[10px] text-amber-900 font-bold flex items-start gap-1.5 leading-relaxed">
                        <span>⚠️</span>
                        <span>An 8.25% sales tax will be added to the final total before payment.</span>
                      </div>
                      <div className="flex items-center justify-between text-xs font-semibold text-gray-700 px-3 py-2 bg-white/70 rounded-xl border border-gray-200">
                        <span className="flex items-center gap-1.5">
                          <span>🚚</span>
                          <span>Delivery Min: <strong>{currencySymbol}50.00</strong></span>
                        </span>
                        <span className="flex items-center gap-1.5">
                          <span>🛍️</span>
                          <span>Store Pickup: <strong>No Minimum</strong></span>
                        </span>
                      </div>
                      {cart.some(item => {
                        const p = products.find(prod => prod.id === item.productId);
                        return p?.priceType === 'consult' || p?.isCustomCake === true;
                      }) && (
                        <div className="p-3 rounded-xl bg-yellow-50 border border-yellow-100 text-[10px] text-yellow-800 font-medium">
                          {t.consultMessage}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <button 
                        onClick={() => {
                          if (checkMarmitifyLimit()) {
                            setCheckoutStep('form');
                          }
                        }}
                        className="w-full py-4 rounded-xl font-bold text-lg shadow-xl transition-transform active:scale-95 cursor-pointer"
                        style={{ backgroundColor: settings.primaryColor, color: getContrastText(settings.primaryColor) }}
                      >
                        {t.next}
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsModalOpen(false)}
                        className="w-full py-2.5 text-xs font-bold text-gray-600 hover:text-black uppercase tracking-wider text-center cursor-pointer transition-colors block"
                      >
                        ← Back to Menu (Add More Items)
                      </button>
                    </div>
                  </div>
                ) : checkoutStep === 'channels' ? (
                  <div className="space-y-6 text-center py-4 font-sans text-black animate-fade-in">
                    <div className="mx-auto w-14 h-14 bg-green-500/10 text-green-600 rounded-full flex items-center justify-center mb-1">
                      <Check size={32} />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-xl font-serif font-black uppercase tracking-wide text-black">
                        {settings.language === 'en' ? 'Order Saved!' : 'Pedido Salvo!'}
                      </h3>
                      <p className="text-xs font-semibold text-black/60 max-w-sm mx-auto">
                        {settings.language === 'en' 
                          ? 'Your order details have been successfully recorded.' 
                          : 'Os detalhes do seu pedido foram registrados com sucesso.'}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-amber-500/5 border border-amber-500/20 text-amber-950 font-medium text-xs font-sans text-left leading-relaxed">
                      {settings.language === 'en' 
                        ? 'To complete and submit your order, please select the delivery messaging channel below to send the details directly to our representative:'
                        : 'Para finalizar e enviar seu pedido, selecione o botão de envio por mensagem abaixo para entrar em contato diretamente com o nosso representante:'}
                    </div>

                    <div className="grid grid-cols-1 gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => handleCompleteStandardOrder(standardSuccessUrls?.whatsapp || '')}
                        className="flex items-center justify-center gap-3 w-full py-4 px-4 bg-green-600 hover:bg-green-700 text-white rounded-xl font-bold font-sans text-sm shadow-md transition-all active:scale-95 cursor-pointer border-0"
                      >
                        <MessageCircle size={18} />
                        <span>{settings.language === 'en' ? 'Send Order via WhatsApp' : 'Enviar Pedido por WhatsApp'}</span>
                      </button>
                    </div>

                    <button 
                      type="button"
                      onClick={() => {
                        setCheckoutStep('form');
                        setStandardSuccessUrls(null);
                      }}
                      className="text-xs font-bold text-gray-500 hover:text-black hover:underline mt-4 uppercase tracking-wider block mx-auto cursor-pointer"
                    >
                      {settings.language === 'en' ? 'Back to Edit Details' : 'Voltar para os Detalhes'}
                    </button>
                  </div>
                ) : checkoutStep === 'b2b_channels' ? (
                  <div className="space-y-6 text-center py-4 font-sans text-black animate-fade-in">
                    <div className="mx-auto w-14 h-14 bg-green-500/10 text-green-600 rounded-full flex items-center justify-center mb-1">
                      <Check size={32} />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-xl font-serif font-black uppercase tracking-wide text-black">
                        Corporate Order Received!
                      </h3>
                      <p className="text-xs font-semibold text-black/60 max-w-sm mx-auto">
                        Your company details and order have been recorded.
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-amber-500/5 border border-amber-500/20 text-amber-950 font-medium text-xs font-sans text-left leading-relaxed">
                      To finalize your order, please send your details to your account manager using the option below:
                    </div>

                    <div className="grid grid-cols-1 gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => handleCompleteB2bOrder(b2bSuccessUrls?.whatsapp || '')}
                        className="flex items-center justify-center gap-3 w-full py-4 px-4 bg-green-600 hover:bg-green-700 text-white rounded-xl font-bold font-sans text-sm shadow-md transition-all active:scale-95 cursor-pointer border-0"
                      >
                        <MessageCircle size={18} />
                        <span>Send Order via WhatsApp</span>
                      </button>
                    </div>

                    <button 
                      type="button"
                      onClick={() => {
                        setCheckoutStep('form');
                        setB2bSuccessUrls(null);
                      }}
                      className="text-xs font-bold text-gray-500 hover:text-black hover:underline mt-4 uppercase tracking-wider block mx-auto cursor-pointer"
                    >
                      Back to Edit Details
                    </button>
                  </div>
                ) : false ? (
                  <div className="space-y-6">
                    <div className="text-center space-y-1">
                      <h3 className="text-xl font-serif font-black uppercase tracking-wide" style={{ color: settings.primaryColor }}>
                        Corporate Order Details
                      </h3>
                      <p className="text-xs font-semibold text-black/60 font-sans max-w-sm mx-auto">
                        Enter your company details to apply your agreed pricing and send your order.
                      </p>
                    </div>

                    {isReturningB2b && (
                      <div className="p-3.5 rounded-2xl bg-teal-500/10 border border-teal-500/20 text-teal-950 flex flex-col gap-1.5 font-sans">
                        <p className="text-xs font-bold flex items-center gap-1.5 text-teal-800">
                          <span className="flex h-2.5 w-2.5 rounded-full bg-teal-500 animate-pulse" />
                          Corporate Account Saved
                        </p>
                        <p className="text-[10px] opacity-90 leading-tight font-medium">
                          Your details are saved on this device. Review them below or clear to enter new information.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            localStorage.removeItem('b2b_profile_save');
                            setB2bName('');
                            setB2bResponsibleName('');
                            setB2bPhone('');
                            setB2bAddress('');
                            setIsReturningB2b(false);
                            toast.success('Fields cleared successfully!');
                          }}
                          className="self-start text-[9px] uppercase tracking-wider font-extrabold text-red-700 hover:underline mt-1 bg-white border border-red-200 px-2 py-1 rounded-lg border-0 cursor-pointer"
                        >
                          Clear Saved Profile
                        </button>
                      </div>
                    )}

                    <form onSubmit={handleFinalizarB2b} className="space-y-4">
                      {/* Company Name */}
                      <div className="space-y-1 relative">
                        <label className="text-xs font-bold uppercase text-black">Company / Authorized Entity Name *</label>
                        <input 
                          required
                          type="text" 
                          className="w-full p-3 rounded-xl border border-gray-300 focus:ring-2 outline-none text-black font-sans font-semibold"
                          style={{ '--tw-ring-color': settings.primaryColor } as any}
                          value={b2bName}
                          onChange={e => {
                            const val = e.target.value;
                            setB2bName(val);
                            if (val.trim().length > 1) {
                              const matched = b2bProfiles.filter(p => 
                                p.name.toLowerCase().includes(val.toLowerCase())
                              );
                              setB2bSearchResults(matched);
                              setShowB2bSearchDropdown(matched.length > 0);
                            } else {
                              setShowB2bSearchDropdown(false);
                            }
                          }}
                        />
                        {showB2bSearchDropdown && b2bSearchResults.length > 0 && (
                          <div className="absolute z-50 left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg max-h-40 overflow-y-auto">
                            {b2bSearchResults.map((profile, i) => (
                              <button
                                key={i}
                                type="button"
                                className="w-full text-left px-4 py-2 hover:bg-gray-100 text-xs font-semibold text-gray-800 border-b border-gray-50 last:border-b-0 border-0 cursor-pointer"
                                onClick={() => {
                                  setB2bName(profile.name);
                                  setB2bResponsibleName(profile.manager || '');
                                  setB2bPhone(profile.phone || '');
                                  setB2bAddress(profile.address || '');
                                  setShowB2bSearchDropdown(false);
                                }}
                              >
                                {profile.name} (Responsible: {profile.manager})
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Responsible names */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-xs font-bold uppercase text-black">Authorized Contact Manager *</label>
                          <input 
                            required
                            type="text" 
                            className="w-full p-3 rounded-xl border border-gray-300 focus:ring-2 outline-none text-black font-sans font-semibold"
                            style={{ '--tw-ring-color': settings.primaryColor } as any}
                            value={b2bResponsibleName}
                            onChange={e => setB2bResponsibleName(e.target.value)}
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-xs font-bold uppercase text-black">Corporate/Business Phone *</label>
                          <input 
                            required
                            type="tel" 
                            className="w-full p-3 rounded-xl border border-gray-300 focus:ring-2 outline-none text-black font-sans font-semibold"
                            style={{ '--tw-ring-color': settings.primaryColor } as any}
                            value={b2bPhone}
                            onChange={e => {
                              let val = e.target.value.replace(/\D/g, '');
                              const countryCode = settings.whatsappCountryCode || '+55';
                              if (countryCode === '+1') {
                                if (val.length > 10) val = val.slice(0, 10);
                                if (val.length > 6) val = `(${val.slice(0, 3)}) ${val.slice(3, 6)}-${val.slice(6)}`;
                                else if (val.length > 3) val = `(${val.slice(0, 3)}) ${val.slice(3)}`;
                              } else {
                                if (val.length > 11) val = val.slice(0, 11);
                                if (val.length > 7) val = `(${val.slice(0, 2)}) ${val.slice(2, 7)}-${val.slice(7)}`;
                                else if (val.length > 2) val = `(${val.slice(0, 2)}) ${val.slice(2)}`;
                              }
                              setB2bPhone(val);
                            }}
                            placeholder={settings.whatsappCountryCode === '+1' ? '(999) 999-9999' : '(99) 99999-9999'}
                          />
                        </div>
                      </div>

                      {/* Commercial Address */}
                      <div className="space-y-1">
                        <label className="text-xs font-bold uppercase text-black">Company Receiving Address *</label>
                        <input 
                          required
                          type="text" 
                          placeholder="Street, Number, Suite, Postal Code..."
                          className="w-full p-3 rounded-xl border border-gray-300 focus:ring-2 outline-none text-black font-sans font-semibold"
                          style={{ '--tw-ring-color': settings.primaryColor } as any}
                          value={b2bAddress}
                          onChange={e => setB2bAddress(e.target.value)}
                        />
                      </div>

                      {/* Zip Code and City */}
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-xs font-bold uppercase text-black">Zip Code *</label>
                          <input 
                            required
                            type="text" 
                            placeholder="Zip Code"
                            className="w-full p-3 rounded-xl border border-gray-300 focus:ring-2 outline-none text-black font-sans font-semibold"
                            style={{ '--tw-ring-color': settings.primaryColor } as any}
                            value={b2bZipCode}
                            onChange={e => setB2bZipCode(e.target.value)}
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-bold uppercase text-black">City *</label>
                          <input 
                            required
                            type="text" 
                            placeholder="City"
                            className="w-full p-3 rounded-xl border border-gray-300 focus:ring-2 outline-none text-black font-sans font-semibold"
                            style={{ '--tw-ring-color': settings.primaryColor } as any}
                            value={b2bCity}
                            onChange={e => setB2bCity(e.target.value)}
                          />
                        </div>
                      </div>

                      {/* Plan and Date */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold uppercase text-black block">Preferred Order Interval *</label>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => setB2bFrequency('one-time')}
                              className={cn(
                                "py-2.5 px-3 rounded-xl font-bold font-sans text-xs border text-center transition-all cursor-pointer",
                                b2bFrequency === 'one-time'
                                  ? "bg-black text-white border-black"
                                  : "bg-white text-black border-gray-300 hover:bg-gray-50"
                              )}
                            >
                              One-Time Order (Spot)
                            </button>
                            <button
                              type="button"
                              onClick={() => setB2bFrequency('weekly')}
                              className={cn(
                                "py-2.5 px-3 rounded-xl font-bold font-sans text-xs border text-center transition-all cursor-pointer",
                                b2bFrequency === 'weekly'
                                  ? "bg-black text-white border-black"
                                  : "bg-white text-black border-gray-300 hover:bg-gray-50"
                              )}
                            >
                              Weekly Plan (Recurring)
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="text-xs font-bold uppercase text-black">Target Deliver Date *</label>
                          <input 
                            required
                            type="date" 
                            className="w-full p-3 rounded-xl border border-gray-300 focus:ring-2 outline-none text-black font-sans font-semibold"
                            style={{ '--tw-ring-color': settings.primaryColor } as any}
                            value={b2bDate}
                            onChange={e => setB2bDate(e.target.value)}
                          />
                        </div>
                      </div>

                      {/* Observations */}
                      <div className="space-y-1">
                        <label className="text-xs font-bold uppercase text-black">Additional Handling Instructions / Notes</label>
                        <textarea 
                          rows={2}
                          placeholder="EX: Prefer receiving hours, special billing details or building receiving dock specs..."
                          className="w-full p-2.5 rounded-xl border border-gray-300 focus:ring-2 outline-none text-black text-xs font-semibold"
                          style={{ '--tw-ring-color': settings.primaryColor } as any}
                          value={b2bObservation}
                          onChange={e => setB2bObservation(e.target.value)}
                        />
                      </div>

                      <div className="flex gap-3 pt-4">
                        <button 
                          type="button"
                          onClick={() => setCheckoutStep('summary')}
                          className="px-6 py-4 rounded-xl bg-white border border-gray-200 text-black font-bold cursor-pointer font-serif border-0 hover:bg-gray-50 transition-colors"
                        >
                          {t.back}
                        </button>
                        <button 
                          type="submit"
                          className="flex-grow py-4 rounded-xl font-bold text-lg shadow-xl transition-transform active:scale-95 cursor-pointer font-serif border-0"
                          style={{ backgroundColor: settings.primaryColor || '#865d39', color: getContrastText(settings.primaryColor || '#865d39') }}
                        >
                          Submit Corporate Order
                        </button>
                      </div>
                    </form>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="text-center space-y-1">
                      <h3 className="text-xl font-serif font-bold" style={{ color: '#000000' }}>{t.orderDetails}</h3>
                      {settings.checkoutTitle && (
                        <p className="text-sm font-medium italic leading-relaxed px-4" style={{ color: '#000000' }}>
                          {settings.checkoutTitle}
                        </p>
                      )}
                    </div>

                    {(settings.infoBlock1Title || settings.infoBlock1Text || settings.infoBlock2Title || settings.infoBlock2Text) && (
                      <div className="grid grid-cols-1 gap-3">
                        {settings.infoBlock1Title && (
                          <div className="bg-white/50 p-4 rounded-2xl border border-white/20 shadow-sm">
                            <h4 className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: '#000000' }}>{settings.infoBlock1Title}</h4>
                            <p className="text-[10px] leading-relaxed" style={{ color: '#000000' }}>{settings.infoBlock1Text}</p>
                          </div>
                        )}
                        {settings.infoBlock2Title && (
                          <div className="bg-white/50 p-4 rounded-2xl border border-white/20 shadow-sm">
                            <h4 className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: '#000000' }}>{settings.infoBlock2Title}</h4>
                            <p className="text-[10px] leading-relaxed" style={{ color: '#000000' }}>{settings.infoBlock2Text}</p>
                          </div>
                        )}
                      </div>
                    )}

                    <form onSubmit={handleFinalizar} className="space-y-4">
                      <div className="space-y-1">
                        <label className="text-xs font-bold uppercase text-black">{t.fullName}</label>
                        <input 
                          required
                          type="text" 
                          className="w-full p-3 rounded-xl border border-gray-300 focus:ring-2 outline-none text-black"
                          style={{ '--tw-ring-color': settings.primaryColor } as any}
                          value={formData.nome}
                          onChange={e => setFormData({...formData, nome: e.target.value})}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-xs font-bold uppercase text-black">{t.phone}</label>
                          <input 
                            required
                            type="tel" 
                            className="w-full p-3 rounded-xl border border-gray-300 focus:ring-2 outline-none text-black"
                            style={{ '--tw-ring-color': settings.primaryColor } as any}
                            value={formData.telefone}
                            onChange={e => {
                              let val = e.target.value.replace(/\D/g, '');
                              const countryCode = settings.whatsappCountryCode || '+55';
                              if (countryCode === '+1') {
                                if (val.length > 10) val = val.slice(0, 10);
                                if (val.length > 6) val = `(${val.slice(0, 3)}) ${val.slice(3, 6)}-${val.slice(6)}`;
                                else if (val.length > 3) val = `(${val.slice(0, 3)}) ${val.slice(3)}`;
                              } else {
                                if (val.length > 11) val = val.slice(0, 11);
                                if (val.length > 7) val = `(${val.slice(0, 2)}) ${val.slice(2, 7)}-${val.slice(7)}`;
                                else if (val.length > 2) val = `(${val.slice(0, 2)}) ${val.slice(2)}`;
                              }
                              setFormData({...formData, telefone: val});
                            }}
                            placeholder={settings.whatsappCountryCode === '+1' ? '(999) 999-9999' : '(99) 99999-9999'}
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-bold uppercase text-black">
                            {settings.whatsappCountryCode === '+55' ? 'Aniversário (Mês/Dia)' : t.birthday}
                          </label>
                          <input 
                            required
                            type="text" 
                            placeholder="MM/DD"
                            className="w-full p-3 rounded-xl border border-gray-300 focus:ring-2 outline-none text-black"
                            style={{ '--tw-ring-color': settings.primaryColor } as any}
                            value={formData.aniversario}
                            onChange={e => {
                              let val = e.target.value.replace(/\D/g, '');
                              if (val.length > 4) val = val.slice(0, 4);
                              if (val.length > 2) val = val.slice(0, 2) + '/' + val.slice(2);
                              setFormData({...formData, aniversario: val});
                            }}
                          />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold uppercase text-black">{t.email}</label>
                        <input 
                          required
                          type="email" 
                          className="w-full p-3 rounded-xl border border-gray-300 focus:ring-2 outline-none text-black"
                          style={{ '--tw-ring-color': settings.primaryColor } as any}
                          value={formData.email}
                          onChange={e => setFormData({...formData, email: e.target.value})}
                        />
                      </div>
                      
                      {/* Address Fields (English) */}
                      <div className="space-y-1">
                        <label className="text-xs font-bold uppercase text-black">Full Address</label>
                        <input 
                          required
                          type="text" 
                          placeholder="Street name and number"
                          className="w-full p-3 rounded-xl border border-gray-300 focus:ring-2 outline-none text-black"
                          style={{ '--tw-ring-color': settings.primaryColor } as any}
                          value={formData.street}
                          onChange={e => setFormData({...formData, street: e.target.value})}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-xs font-bold uppercase text-black">Suite / Apt / No. (Optional)</label>
                          <input 
                            type="text" 
                            placeholder="Apt, Suite, Unit, etc."
                            className="w-full p-3 rounded-xl border border-gray-300 focus:ring-2 outline-none text-black"
                            style={{ '--tw-ring-color': settings.primaryColor } as any}
                            value={formData.number}
                            onChange={e => setFormData({...formData, number: e.target.value})}
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-bold uppercase text-black">Zip Code</label>
                          <input 
                            required
                            type="text" 
                            placeholder="Zip Code"
                            className="w-full p-3 rounded-xl border border-gray-300 focus:ring-2 outline-none text-black"
                            style={{ '--tw-ring-color': settings.primaryColor } as any}
                            value={formData.zipCode}
                            onChange={e => setFormData({...formData, zipCode: e.target.value})}
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-bold uppercase text-black">City</label>
                        <input 
                          required
                          type="text" 
                          placeholder="City"
                          className="w-full p-3 rounded-xl border border-gray-300 focus:ring-2 outline-none text-black"
                          style={{ '--tw-ring-color': settings.primaryColor } as any}
                          value={formData.city}
                          onChange={e => setFormData({...formData, city: e.target.value})}
                        />
                      </div>
                      
                      {/* Pick Up or Delivery Selection (English) */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold uppercase text-black">Delivery Type</label>
                          <span className="text-[11px] font-semibold text-gray-500">
                            {formData.deliveryType === 'delivery' ? 'Delivery fees apply' : 'No minimum for pickup'}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              const adjustedTime = clampScheduledTimeToHours(formData.scheduledTime, 'pickup');
                              setFormData({ ...formData, deliveryType: 'pickup', scheduledTime: adjustedTime });
                            }}
                            className={cn(
                              "py-3 px-2 rounded-xl border-2 font-bold flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer",
                              formData.deliveryType === 'pickup'
                                ? "border-black bg-black text-white shadow-md"
                                : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
                            )}
                            style={formData.deliveryType === 'pickup' ? {
                              backgroundColor: settings.primaryColor,
                              borderColor: settings.primaryColor,
                              color: getContrastText(settings.primaryColor)
                            } : {}}
                          >
                            <span className="text-sm font-extrabold tracking-wide">PICK UP</span>
                            <span className="text-[10px] font-medium opacity-80">Store Pickup • No min.</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const adjustedTime = clampScheduledTimeToHours(formData.scheduledTime, 'delivery');
                              setFormData({ ...formData, deliveryType: 'delivery', scheduledTime: adjustedTime });
                            }}
                            className={cn(
                              "py-3 px-2 rounded-xl border-2 font-bold flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer relative",
                              formData.deliveryType === 'delivery'
                                ? "border-black bg-black text-white shadow-md"
                                : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
                            )}
                            style={formData.deliveryType === 'delivery' ? {
                              backgroundColor: settings.primaryColor,
                              borderColor: settings.primaryColor,
                              color: getContrastText(settings.primaryColor)
                            } : {}}
                          >
                            <span className="text-sm font-extrabold tracking-wide">DELIVERY</span>
                            <span className="text-[10px] font-medium opacity-80">Direct Delivery • Min. {currencySymbol}50</span>
                          </button>
                        </div>

                        {/* Discreet Delivery Policy Note */}
                        {formData.deliveryType === 'delivery' && (
                          <p className="text-[11px] text-gray-600 font-medium px-1 flex items-center gap-1.5 pt-0.5">
                            <span className="opacity-70">📦</span>
                            <span>Minimum order of $50 for delivery; delivery fees apply.</span>
                          </p>
                        )}
                      </div>

                      {/* Minimum Delivery Requirement Alert & Actions */}
                      {formData.deliveryType === 'delivery' && (
                        cartTotal < 50 ? (
                          <motion.div 
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-950 space-y-3 shadow-sm"
                          >
                            <div className="flex items-start gap-2.5">
                              <AlertCircle size={20} className="text-amber-700 shrink-0 mt-0.5" />
                              <div className="space-y-1">
                                <p className="font-extrabold text-sm text-amber-950">
                                  Minimum order of {currencySymbol}50 for delivery; delivery fees apply.
                                </p>
                                <p className="text-xs text-amber-900 leading-relaxed font-medium">
                                  Your current order subtotal is <span className="font-bold text-black">{currencySymbol}{cartTotal.toFixed(2)}</span>. Please add <span className="font-extrabold text-amber-950 underline decoration-2">{currencySymbol}{(50 - cartTotal).toFixed(2)}</span> more to your cart to qualify for delivery.
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-col sm:flex-row gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setIsModalOpen(false);
                                  setCheckoutStep('summary');
                                }}
                                className="flex-1 py-2.5 px-3 bg-amber-700 hover:bg-amber-800 active:scale-95 text-white font-bold text-xs rounded-xl shadow transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <ArrowLeft size={14} />
                                <span>Back to Menu & Add More Items</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  const adjustedTime = clampScheduledTimeToHours(formData.scheduledTime, 'pickup');
                                  setFormData({ ...formData, deliveryType: 'pickup', scheduledTime: adjustedTime });
                                }}
                                className="py-2.5 px-3 bg-white border border-amber-300 hover:bg-amber-100 text-amber-950 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <span>Switch to Pick Up (No Min.)</span>
                              </button>
                            </div>
                          </motion.div>
                        ) : (
                          <motion.div 
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-semibold flex items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2">
                              <Check size={16} className="text-emerald-700 shrink-0" />
                              <span>Delivery requirement met! ({currencySymbol}{cartTotal.toFixed(2)} / Min. {currencySymbol}50.00)</span>
                            </div>
                            <span className="text-[11px] font-medium text-emerald-800 opacity-90 hidden sm:inline">• Delivery fees apply</span>
                          </motion.div>
                        )
                      )}

                      {/* Scheduled Date & Time */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <label className="text-xs font-bold uppercase text-black">Scheduled Date</label>
                            <span className="text-[10px] font-black text-red-600 uppercase bg-red-50 border border-red-200 px-2 py-0.5 rounded-md">
                              Closed Sundays
                            </span>
                          </div>
                          <input 
                            required
                            type="date" 
                            min={(() => {
                              const d = new Date();
                              return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                            })()}
                            className="w-full p-3 rounded-xl border border-gray-300 focus:ring-2 outline-none text-black cursor-pointer bg-white"
                            style={{ '--tw-ring-color': settings.primaryColor } as any}
                            value={formData.scheduledDate}
                            onChange={e => {
                              const val = e.target.value;
                              if (val) {
                                const [y, m, d] = val.split('-').map(Number);
                                if (y && m && d) {
                                  const selectedDay = new Date(y, m - 1, d);
                                  if (selectedDay.getDay() === 0) {
                                    toast.error(
                                      settings.language === 'en'
                                        ? 'Closed Sundays! No orders can be scheduled on Sundays. Please choose Monday through Saturday.'
                                        : 'Fechado aos Domingos! Não é permitido agendar pedidos aos domingos. Selecione de segunda a sábado.'
                                    );
                                    setFormData({ ...formData, scheduledDate: '' });
                                    return;
                                  }
                                }
                              }
                              setFormData({ ...formData, scheduledDate: val });
                            }}
                          />
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <label className="text-xs font-bold uppercase text-black">Scheduled Time</label>
                            <span className="text-[10px] font-bold text-gray-500 uppercase">
                              {formData.deliveryType === 'pickup' ? '9am – 6pm' : '9am – 8pm'}
                            </span>
                          </div>
                          {(() => {
                            const isPickup = formData.deliveryType === 'pickup';
                            const maxPmHour = isPickup ? 6 : 8;
                            const current = formData.scheduledTime || '09:00 AM';
                            const parts = current.split(' ');
                            const currentPeriod = (parts[1] || 'AM').toUpperCase() === 'PM' ? 'PM' : 'AM';
                            const [currentHour = '09', currentMin = '00'] = (parts[0] || '09:00').split(':');

                            const allowedHours = currentPeriod === 'AM' 
                              ? ['09', '10', '11']
                              : isPickup
                                ? ['12', '01', '02', '03', '04', '05', '06']
                                : ['12', '01', '02', '03', '04', '05', '06', '07', '08'];

                            const isMaxHour = currentPeriod === 'PM' && parseInt(currentHour, 10) === maxPmHour;
                            const allowedMinutes = isMaxHour 
                              ? ['00']
                              : ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

                            const effectiveHour = allowedHours.includes(currentHour) ? currentHour : allowedHours[0];
                            const effectiveMin = allowedMinutes.includes(currentMin) ? currentMin : '00';

                            return (
                              <div className="flex gap-1 items-center">
                                <select
                                  required
                                  className="w-full p-3 rounded-xl border border-gray-300 focus:ring-2 outline-none text-black cursor-pointer bg-white text-sm font-semibold"
                                  style={{ '--tw-ring-color': settings.primaryColor } as any}
                                  value={effectiveHour}
                                  onChange={e => {
                                    const newH = e.target.value;
                                    let newM = currentMin;
                                    if (currentPeriod === 'PM' && parseInt(newH, 10) === maxPmHour) {
                                      newM = '00';
                                    }
                                    setFormData({
                                      ...formData,
                                      scheduledTime: `${newH}:${newM} ${currentPeriod}`
                                    });
                                  }}
                                >
                                  {allowedHours.map(h => (
                                    <option key={h} value={h}>{h}</option>
                                  ))}
                                </select>
                                
                                <span className="text-black font-extrabold px-0.5">:</span>

                                <select
                                  required
                                  className="w-full p-3 rounded-xl border border-gray-300 focus:ring-2 outline-none text-black cursor-pointer bg-white text-sm font-semibold"
                                  style={{ '--tw-ring-color': settings.primaryColor } as any}
                                  value={effectiveMin}
                                  onChange={e => {
                                    setFormData({
                                      ...formData,
                                      scheduledTime: `${effectiveHour}:${e.target.value} ${currentPeriod}`
                                    });
                                  }}
                                >
                                  {allowedMinutes.map(m => (
                                    <option key={m} value={m}>{m}</option>
                                  ))}
                                </select>

                                <select
                                  required
                                  className="w-full p-3 rounded-xl border border-gray-300 focus:ring-2 outline-none text-black cursor-pointer bg-white text-sm font-semibold"
                                  style={{ '--tw-ring-color': settings.primaryColor } as any}
                                  value={currentPeriod}
                                  onChange={e => {
                                    const newPeriod = e.target.value as 'AM' | 'PM';
                                    let newH = currentHour;
                                    let newM = currentMin;
                                    if (newPeriod === 'AM') {
                                      if (!['09', '10', '11'].includes(newH)) {
                                        newH = '09';
                                      }
                                    } else {
                                      const pmAllowed = isPickup 
                                        ? ['12', '01', '02', '03', '04', '05', '06']
                                        : ['12', '01', '02', '03', '04', '05', '06', '07', '08'];
                                      if (!pmAllowed.includes(newH)) {
                                        newH = '12';
                                      }
                                      if (parseInt(newH, 10) === maxPmHour) {
                                        newM = '00';
                                      }
                                    }
                                    setFormData({
                                      ...formData,
                                      scheduledTime: `${newH}:${newM} ${newPeriod}`
                                    });
                                  }}
                                >
                                  <option value="AM">AM</option>
                                  <option value="PM">PM</option>
                                </select>
                              </div>
                            );
                          })()}
                        </div>
                      </div>

                      {/* Store Hours & Policy Notice */}
                      <div className={cn(
                        "p-3 rounded-xl border text-xs leading-relaxed flex items-start gap-2.5",
                        formData.deliveryType === 'pickup' 
                          ? "bg-amber-50 border-amber-200 text-amber-950" 
                          : "bg-blue-50 border-blue-200 text-blue-950"
                      )}>
                        <Clock size={16} className={formData.deliveryType === 'pickup' ? "text-amber-700 shrink-0 mt-0.5" : "text-blue-700 shrink-0 mt-0.5"} />
                        <div>
                          <div className="font-bold">
                            {formData.deliveryType === 'pickup'
                              ? (settings.language === 'en' ? 'Store Pickup Hours:' : 'Horário de Retirada:')
                              : (settings.language === 'en' ? 'Delivery Hours:' : 'Horário de Entrega:')
                            }
                            <span className="font-black ml-1.5 underline decoration-2">
                              {formData.deliveryType === 'pickup' ? '9:00 AM – 6:00 PM' : '9:00 AM – 8:00 PM'}
                            </span>
                          </div>
                          <div className="text-[11px] opacity-80 font-medium mt-0.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                            <span>
                              {settings.language === 'en' 
                                ? 'Operating Monday through Saturday • Strictly Closed on Sundays' 
                                : 'Atendimento de Segunda a Sábado • Fechado aos Domingos'}
                            </span>
                            {formData.deliveryType === 'delivery' && (
                              <span className="font-bold text-blue-900">
                                • Delivery fees apply
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-bold uppercase text-black">Observation</label>
                        <textarea 
                          rows={2}
                          placeholder="Special instructions or notes..."
                          className="w-full p-3 rounded-xl border border-gray-300 focus:ring-2 outline-none text-black"
                          style={{ '--tw-ring-color': settings.primaryColor } as any}
                          value={formData.observacao}
                          onChange={e => setFormData({...formData, observacao: e.target.value})}
                        />
                      </div>

                      <div className="flex flex-col gap-2.5 pt-4">
                        {formData.deliveryType === 'delivery' && cartTotal < 50 && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsModalOpen(false);
                              setCheckoutStep('summary');
                            }}
                            className="w-full py-3 px-4 bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 font-bold text-sm rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                          >
                            <ArrowLeft size={16} />
                            <span>Return to Menu to Add More Items</span>
                          </button>
                        )}

                        <div className="flex gap-3">
                          <button 
                            type="button"
                            onClick={() => setCheckoutStep('summary')}
                            className="px-6 py-4 rounded-xl bg-white border border-gray-200 font-bold cursor-pointer hover:bg-gray-50"
                            style={{ color: '#000000' }}
                          >
                            {t.back}
                          </button>
                          <button 
                            type="submit"
                            disabled={formData.deliveryType === 'delivery' && cartTotal < 50}
                            className={cn(
                              "flex-grow py-4 rounded-xl font-bold text-lg shadow-xl transition-transform active:scale-95 cursor-pointer",
                              formData.deliveryType === 'delivery' && cartTotal < 50 && "opacity-60 cursor-not-allowed shadow-none"
                            )}
                            style={{ backgroundColor: settings.primaryColor || '#865d39', color: getContrastText(settings.primaryColor || '#865d39') }}
                          >
                            {formData.deliveryType === 'delivery' && cartTotal < 50
                              ? `Min. ${currencySymbol}50.00 for Delivery`
                              : t.finish}
                          </button>
                        </div>
                      </div>
                    </form>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedProductForDetails && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedProductForDetails(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-md"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-lg bg-[#ece6db] rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh] text-black font-sans force-dark-headings"
              style={{ '--text-color': '#000000' } as any}
            >
              {/* Close button top right overlay */}
              <button
                onClick={() => setSelectedProductForDetails(null)}
                className="absolute top-4 right-4 z-10 p-2 bg-black/35 hover:bg-black/50 text-white backdrop-blur-sm rounded-full transition-all border-0 focus:outline-none cursor-pointer"
              >
                <X size={18} />
              </button>

              {/* Scrollable Container */}
              <div className="overflow-y-auto w-full flex-grow">
                {/* Hero Product Image */}
                <div className="w-full aspect-[4/3] bg-white flex items-center justify-center overflow-hidden">
                  <img 
                    src={selectedProductForDetails.image} 
                    alt={selectedProductForDetails.title} 
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>

                <div className="p-6 md:p-8 space-y-6">
                  {/* Title & Stats */}
                  <div className="space-y-1">
                    <h2 className="text-2xl md:text-3xl font-serif font-black tracking-tight text-black leading-tight">
                      {selectedProductForDetails.title}
                    </h2>
                    {selectedProductForDetails.categoryTitle && (
                      <span className="inline-block px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider bg-orange-100 text-orange-950 rounded-lg">
                        {selectedProductForDetails.categoryTitle}
                      </span>
                    )}
                  </div>

                  {/* Complete Product Description from Admin Panel - Never Truncated */}
                  {selectedProductForDetails.description && selectedProductForDetails.description.trim() !== '' && (
                    <div className="p-4 bg-white/80 backdrop-blur-sm rounded-2xl border border-black/10 text-black shadow-xs space-y-1.5 animate-in fade-in duration-150">
                      <div className="flex items-center gap-1.5 text-black/60">
                        <FileText size={14} className="text-amber-800" />
                        <span className="text-[11px] font-black uppercase tracking-wider text-black/70">
                          {settings.language === 'en' ? 'Product Description & Details' : 'Descrição e Detalhes do Produto'}
                        </span>
                      </div>
                      <p className="text-sm leading-relaxed text-black/90 font-medium whitespace-pre-wrap break-words">
                        {selectedProductForDetails.description}
                      </p>
                    </div>
                  )}

                  {/* Pricing Display */}
                  <div className="p-4 rounded-2xl bg-white/50 border border-white/20">
                    <label className="text-[10px] font-black uppercase text-black/50 block tracking-wider mb-1">
                      {selectedProductForDetails.sizes?.some(s => s.name.toLowerCase().includes('recheio'))
                        ? (settings.language === 'en' ? 'Select Quantity of Fillings' : 'Selecione a Quantidade de Recheios')
                        : (settings.language === 'en' ? 'Price Details' : 'Detalhes do Preço')}
                    </label>
                    {false ? (
                        <div className="space-y-4">
                          {selectedProductForDetails.sizes && selectedProductForDetails.sizes.length > 0 && (
                            <div className="space-y-2">
                              <p className="text-xs font-bold text-black/60 mb-2">
                                {settings.language === 'en' ? 'Available Options (Select to add):' : 'Opções Disponíveis (Selecione para adicionar):'}
                              </p>
                              <div className="space-y-2">
                              {selectedProductForDetails.sizes.map((s, idx) => {
                                const cartItem = cart.find(item => item.productId === selectedProductForDetails.id && item.selectedSize?.id === s.id && !item.mealOptions);
                                const qty = cartItem ? cartItem.quantity : 0;
                                return (
                                  <div
                                    key={idx}
                                    className="flex justify-between items-center p-3 bg-white/80 border border-gray-200/50 rounded-2xl font-bold text-black text-xs"
                                  >
                                    <div className="flex flex-col">
                                      <span className="text-sm font-bold text-black">{s.name}</span>
                                      {typeof s.price === 'number' && s.price > 0 && (
                                        <span className="text-xs text-gray-500 font-extrabold mt-0.5">
                                          {currencySymbol}{s.price.toFixed(2)}
                                        </span>
                                      )}
                                    </div>
                                    
                                    <div className="flex items-center gap-2">
                                      {qty > 0 ? (
                                        <div className="flex items-center gap-2 bg-gray-100 p-1 rounded-full border border-gray-200">
                                          <button
                                            type="button"
                                            onClick={() => decrementSizeQty(selectedProductForDetails, s)}
                                            className="w-8 h-8 rounded-full bg-white hover:bg-gray-50 flex items-center justify-center text-black shadow-sm cursor-pointer active:scale-95 transition-all focus:outline-none"
                                          >
                                            <Minus size={14} />
                                          </button>
                                          <span className="text-sm font-black min-w-[20px] text-center text-black">{qty}</span>
                                          <button
                                            type="button"
                                            onClick={() => incrementSizeQty(selectedProductForDetails, s)}
                                            className="w-8 h-8 rounded-full flex items-center justify-center text-white shadow-md cursor-pointer active:scale-95 transition-all focus:outline-none"
                                            style={{ backgroundColor: settings.primaryColor || '#865d39' }}
                                          >
                                            <Plus size={14} />
                                          </button>
                                        </div>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => incrementSizeQty(selectedProductForDetails, s)}
                                          className="px-4 py-2 rounded-full font-bold text-xs tracking-wider uppercase shadow-md hover:scale-105 active:scale-95 cursor-pointer transition-all flex items-center gap-1 focus:outline-none"
                                          style={{ backgroundColor: settings.primaryColor || '#865d39', color: getContrastText(settings.primaryColor || '#865d39') }}
                                        >
                                          <Plus size={12} />
                                          <span>{settings.language === 'en' ? 'Add' : 'Adicionar'}</span>
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (selectedProductForDetails.isCustomCake || selectedProductForDetails.priceType === 'consult' || (!selectedProductForDetails.price && !selectedProductForDetails.oldPrice && (!selectedProductForDetails.sizes || selectedProductForDetails.sizes.length === 0))) ? (
                      <div className="space-y-1">
                        <span className="text-xl font-bold text-amber-950 block font-serif">
                          {settings.language === 'en' ? 'On Request' : 'A Consultar'}
                        </span>
                        <p className="text-[11px] text-black/60 font-semibold leading-relaxed">
                          {settings.language === 'en' 
                            ? 'Configure your preferences by clicking to add/customize.' 
                            : 'Personalize as especificações clicando para adicionar.'}
                        </p>
                      </div>
                    ) : selectedProductForDetails.sizes && selectedProductForDetails.sizes.length > 0 ? (
                      <div className="space-y-2">
                        <p className="text-xs font-bold text-black/60 mb-2">
                          {selectedProductForDetails.sizes?.some(s => s.name.toLowerCase().includes('recheio'))
                            ? (settings.language === 'en' ? 'Choose option:' : 'Escolha a opção:')
                            : (settings.language === 'en' ? 'Available Options (Select to add):' : 'Opções Disponíveis (Selecione para adicionar):')}
                        </p>
                        <div className="space-y-2">
                          {selectedProductForDetails.sizes.map((s, idx) => {
                            const isSelected = selectedSize?.id === s.id;
                            const hasExclusionsOpt = !!(selectedProductForDetails.isMeal && selectedProductForDetails.ingredients && selectedProductForDetails.ingredients.split(',').map(i => i.trim()).filter(Boolean).length > 0);
                            const hasSidesOpt = !!(selectedProductForDetails.isMeal && selectedProductForDetails.allowedSides && selectedProductForDetails.allowedSides.filter(id => sides.some(s => s.id === id)).length > 0);
                            const isCustomCakeOpt = !!selectedProductForDetails.isCustomCake;
                            const isCustomSandwichOpt = !!selectedProductForDetails.isCustomSandwich;
                            const requiresCustomization = hasExclusionsOpt || hasSidesOpt || isCustomCakeOpt || isCustomSandwichOpt;

                            if (requiresCustomization) {
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => {
                                    setSelectedSize(s);
                                    if (selectedProductForDetails.isCustomSandwich) {
                                      setSelectedSandwichFillings([]);
                                    }
                                    setMealSelections(prev => ({ ...prev, removals: [] }));
                                  }}
                                  className={cn(
                                    "w-full flex justify-between items-center p-3.5 rounded-2xl font-bold text-black text-xs border-2 text-left transition-all cursor-pointer",
                                    isSelected 
                                      ? "border-blue-500 bg-white shadow-md scale-[1.01]" 
                                      : "border-gray-200/50 bg-white/80 hover:border-gray-300"
                                  )}
                                >
                                  <div className="flex items-center gap-2.5">
                                    <div className={cn(
                                      "w-4 h-4 rounded-full border flex items-center justify-center",
                                      isSelected ? "border-blue-500 bg-blue-500 text-white" : "border-gray-300 bg-white"
                                    )}>
                                      {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                                    </div>
                                    <div className="flex flex-col">
                                      <span className="text-sm font-bold text-black">{s.name}</span>
                                      {s.price && s.price > 0 && (
                                        <span className="text-xs text-gray-500 font-extrabold mt-0.5">
                                          {currencySymbol}{s.price.toFixed(2)}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  {isSelected && <Check size={14} className="text-blue-500" />}
                                </button>
                              );
                            }

                            const cartItem = cart.find(item => item.productId === selectedProductForDetails.id && item.selectedSize?.id === s.id && !item.mealOptions);
                            const qty = cartItem ? cartItem.quantity : 0;
                            return (
                              <div
                                key={idx}
                                className="flex justify-between items-center p-3.5 bg-white/80 border border-gray-200/50 rounded-2xl font-bold text-black text-xs"
                              >
                                <div className="flex flex-col">
                                  <span className="text-sm font-bold text-black">{s.name}</span>
                                  {s.price && s.price > 0 && (
                                    <span className="text-xs text-gray-500 font-extrabold mt-0.5">
                                      {currencySymbol}{s.price.toFixed(2)}
                                    </span>
                                  )}
                                </div>
                                
                                <div className="flex items-center gap-2">
                                  {qty > 0 ? (
                                    <div className="flex items-center gap-2 bg-gray-100 p-1 rounded-full border border-gray-200">
                                      <button
                                        type="button"
                                        onClick={() => decrementSizeQty(selectedProductForDetails, s)}
                                        className="w-8 h-8 rounded-full bg-white hover:bg-gray-50 flex items-center justify-center text-black shadow-sm cursor-pointer active:scale-95 transition-all focus:outline-none"
                                      >
                                        <Minus size={14} />
                                      </button>
                                      <span className="text-sm font-black min-w-[20px] text-center text-black">{qty}</span>
                                      <button
                                        type="button"
                                        onClick={() => incrementSizeQty(selectedProductForDetails, s)}
                                        className="w-8 h-8 rounded-full flex items-center justify-center text-white shadow-md cursor-pointer active:scale-95 transition-all focus:outline-none"
                                        style={{ backgroundColor: settings.primaryColor || '#865d39' }}
                                      >
                                        <Plus size={14} />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => incrementSizeQty(selectedProductForDetails, s)}
                                      className="px-4 py-2 rounded-full font-bold text-xs tracking-wider uppercase shadow-md hover:scale-105 active:scale-95 cursor-pointer transition-all flex items-center gap-1 focus:outline-none"
                                      style={{ backgroundColor: settings.primaryColor || '#865d39', color: getContrastText(settings.primaryColor || '#865d39') }}
                                    >
                                      <Plus size={12} />
                                      <span>{settings.language === 'en' ? 'Add' : 'Adicionar'}</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-baseline gap-2">
                        <p className="text-2xl font-serif font-black text-black">
                          {currencySymbol}{(selectedProductForDetails.price > 0 ? selectedProductForDetails.price : (selectedProductForDetails.oldPrice || 0)).toFixed(2)}
                        </p>
                        {selectedProductForDetails.price > 0 && selectedProductForDetails.oldPrice && selectedProductForDetails.oldPrice > 0 && (
                          <span className="text-sm line-through opacity-40">
                            {currencySymbol}{selectedProductForDetails.oldPrice.toFixed(2)}
                          </span>
                        )}
                      </div>
                    )}
                  </div>


                  {/* Custom Cake Options in Details Modal */}
                  {selectedProductForDetails.isCustomCake && (
                    <div className="border-t border-gray-200/30 pt-6 space-y-6">
                      <h4 className="text-sm font-black uppercase tracking-wider text-black/60">Cake Customization</h4>
                      
                      {/* Size Selection */}
                      {cakeSizesList.length > 0 && (
                        <div className="space-y-3">
                          <p className="text-xs font-bold text-black/60">Size / Slices / Weight</p>
                          <div className="grid grid-cols-1 gap-2">
                            {cakeSizesList.map((sizeOpt, idx) => {
                              const isSelected = selectedCakeSize === sizeOpt;
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => setSelectedCakeSize(sizeOpt)}
                                  className={cn(
                                    "p-3 rounded-xl border-2 transition-all flex justify-between items-center w-full text-left font-bold text-xs cursor-pointer",
                                    isSelected 
                                      ? "shadow-md scale-[1.01]" 
                                      : "bg-white border-gray-200 hover:border-gray-300 text-black"
                                  )}
                                  style={{ 
                                    backgroundColor: isSelected ? (settings.primaryColor || '#865d39') : '#ffffff',
                                    color: isSelected ? getContrastText(settings.primaryColor || '#865d39') : '#000000',
                                    borderColor: settings.primaryColor || '#865d39'
                                  }}
                                >
                                  <span>{sizeOpt}</span>
                                  {isSelected && <Check size={12} />}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Dough Selection */}
                      {cakeDoughsList.length > 0 && (
                        <div className="space-y-3">
                          <p className="text-xs font-bold text-black/60">Dough Selection</p>
                          <div className="grid grid-cols-2 gap-2">
                            {cakeDoughsList.map((doughOpt, idx) => {
                              const isSelected = selectedDough === doughOpt;
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => setSelectedDough(doughOpt)}
                                  className={cn(
                                    "p-2.5 rounded-xl border-2 transition-all text-center text-xs font-bold w-full cursor-pointer",
                                    isSelected 
                                      ? "shadow-md" 
                                      : "bg-white border-gray-200 hover:border-gray-300 text-black"
                                  )}
                                  style={{ 
                                    backgroundColor: isSelected ? (settings.primaryColor || '#865d39') : '#ffffff',
                                    color: isSelected ? getContrastText(settings.primaryColor || '#865d39') : '#000000',
                                    borderColor: settings.primaryColor || '#865d39'
                                  }}
                                >
                                  {doughOpt}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Fillings Selection */}
                      {cakeFillingsList.length > 0 && (
                        <div className="space-y-3">
                          <div className="flex justify-between items-baseline">
                            <p className="text-xs font-bold text-black/60">Filling Options</p>
                            <span className="text-[10px] text-gray-500 font-bold">Choose up to {settings.cakeFillingsMax || 2}</span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {cakeFillingsList.map((fillingOpt, idx) => {
                              const isSelected = selectedFillings.includes(fillingOpt);
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => {
                                    if (isSelected) {
                                      setSelectedFillings(selectedFillings.filter(f => f !== fillingOpt));
                                    } else {
                                      const maxFillings = settings.cakeFillingsMax || 2;
                                      if (maxFillings === 1) {
                                        setSelectedFillings([fillingOpt]);
                                        return;
                                      }
                                      if (selectedFillings.length >= maxFillings) {
                                        setSelectedFillings([...selectedFillings.slice(1), fillingOpt]);
                                        return;
                                      }
                                      setSelectedFillings([...selectedFillings, fillingOpt]);
                                    }
                                  }}
                                  className={cn(
                                    "p-2.5 rounded-xl border-2 transition-all flex items-center justify-between font-bold text-xs cursor-pointer",
                                    isSelected 
                                      ? "shadow-md" 
                                      : "bg-white border-gray-200 hover:border-gray-300 text-black"
                                  )}
                                  style={{ 
                                    backgroundColor: isSelected ? (settings.primaryColor || '#865d39') : '#ffffff',
                                    color: isSelected ? getContrastText(settings.primaryColor || '#865d39') : '#000000',
                                    borderColor: settings.primaryColor || '#865d39'
                                  }}
                                >
                                  <span>{fillingOpt}</span>
                                  {isSelected && <Check size={12} />}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Toppings Selection */}
                      {cakeToppingsList.length > 0 && (
                        <div className="space-y-3">
                          <p className="text-xs font-bold text-black/60">Topping Selection</p>
                          <div className="grid grid-cols-2 gap-2">
                            {cakeToppingsList.map((toppingOpt, idx) => {
                              const isSelected = selectedTopping === toppingOpt;
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => setSelectedTopping(toppingOpt)}
                                  className={cn(
                                    "p-2.5 rounded-xl border-2 transition-all text-center text-xs font-bold w-full cursor-pointer",
                                    isSelected 
                                      ? "shadow-md" 
                                      : "bg-white border-gray-200 hover:border-gray-300 text-black"
                                  )}
                                  style={{ 
                                    backgroundColor: isSelected ? (settings.primaryColor || '#865d39') : '#ffffff',
                                    color: isSelected ? getContrastText(settings.primaryColor || '#865d39') : '#000000',
                                    borderColor: settings.primaryColor || '#865d39'
                                  }}
                                >
                                  {toppingOpt}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Topper Selection */}
                      {cakeToppersList.length > 0 && (
                        <div className="space-y-3">
                          <p className="text-xs font-bold text-black/60">Cake Topper</p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {cakeToppersList.map((topperOpt, idx) => {
                              const isSelected = selectedTopper === topperOpt;
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => setSelectedTopper(topperOpt)}
                                  className={cn(
                                    "p-2.5 rounded-xl border-2 transition-all text-center text-xs font-bold w-full cursor-pointer",
                                    isSelected 
                                      ? "shadow-md" 
                                      : "bg-white border-gray-200 hover:border-gray-300 text-black"
                                  )}
                                  style={{ 
                                    backgroundColor: isSelected ? (settings.primaryColor || '#865d39') : '#ffffff',
                                    color: isSelected ? getContrastText(settings.primaryColor || '#865d39') : '#000000',
                                    borderColor: settings.primaryColor || '#865d39'
                                  }}
                                >
                                  {topperOpt}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Style Selection Reference */}
                      {selectedProductForDetails.cakeGalleryId && (
                        (() => {
                          const associatedGallery = galleries.find(g => g.id === selectedProductForDetails.cakeGalleryId);
                          const validImages = associatedGallery?.images?.filter(img => img && img.trim() !== '') || [];
                          if (validImages.length === 0) return null;
                          
                          const isStandardSelected = selectedStyleNumber === null && !isCustomStyleSelected;
                          const noStyleText = settings.language === 'en' 
                            ? (isStandardSelected ? 'Selected: Standard Base (No Reference)' : 'Choose: Standard Base (No Reference)')
                            : (isStandardSelected ? 'Selecionado: Base Tradicional (Sem Referência)' : 'Selecionar: Base Tradicional (Sem Referência)');

                          return (
                            <div className="space-y-3 pt-2">
                              <div className="flex items-center justify-between">
                                <p className="text-xs font-bold text-black/60">Cake Style / Visual Reference</p>
                                {isCustomStyleSelected && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300/60">
                                    Custom Design Idea
                                  </span>
                                )}
                              </div>
                              <div className="w-full mb-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedStyleNumber(null);
                                    setIsCustomStyleSelected(false);
                                  }}
                                  className={cn(
                                    "w-full py-2.5 rounded-xl font-bold text-xs shadow-sm transition-all flex items-center justify-center gap-2 border-2 cursor-pointer uppercase",
                                    isStandardSelected
                                      ? "shadow-md text-white border-transparent"
                                      : "bg-white border-gray-200 hover:border-gray-300 text-black"
                                  )}
                                  style={{
                                    backgroundColor: isStandardSelected ? (settings.primaryColor || '#865d39') : '#ffffff',
                                    color: isStandardSelected ? getContrastText(settings.primaryColor || '#865d39') : '#000000',
                                    borderColor: settings.primaryColor || '#865d39'
                                  }}
                                >
                                  {isStandardSelected ? <Check size={12} /> : null}
                                  <span>{noStyleText}</span>
                                </button>
                              </div>

                              <div className="grid grid-cols-3 gap-2">
                                {associatedGallery?.images?.map((img, idx) => {
                                  if (!img || img.trim() === '') return null;
                                  const isSelected = !isCustomStyleSelected && selectedStyleNumber === (idx + 1);
                                  return (
                                    <button
                                      key={idx}
                                      type="button"
                                      onClick={() => {
                                        setSelectedStyleNumber(idx + 1);
                                        setIsCustomStyleSelected(false);
                                      }}
                                      className={cn(
                                        "relative aspect-square rounded-xl overflow-hidden border-2 transition-all bg-white p-0 text-left cursor-pointer",
                                        isSelected ? "scale-[1.01]" : "border-gray-200 hover:border-gray-300"
                                      )}
                                      style={{ borderColor: isSelected ? (settings.primaryColor || '#865d39') : 'transparent' }}
                                    >
                                      <img
                                        src={img}
                                        alt={`Style ${idx + 1}`}
                                        className="w-full h-full object-cover"
                                        referrerPolicy="no-referrer"
                                      />
                                      <div className="absolute top-1 left-1 bg-black/75 text-white text-[8px] font-black px-1.5 py-0.5 rounded-full z-10">
                                        #{idx + 1}
                                      </div>
                                      {isSelected && (
                                        <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
                                          <div className="w-6 h-6 rounded-full flex items-center justify-center" style={{ backgroundColor: settings.primaryColor || '#865d39', color: getContrastText(settings.primaryColor || '#865d39') }}>
                                            <Check size={12} />
                                          </div>
                                        </div>
                                      )}
                                    </button>
                                  );
                                })}
                              </div>

                              {/* Button: None of these examples */}
                              <div className="pt-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedStyleNumber(null);
                                    setIsCustomStyleSelected(true);
                                  }}
                                  className={cn(
                                    "w-full py-2.5 px-3 rounded-xl font-bold text-xs shadow-sm transition-all flex items-center justify-center gap-2 border-2 cursor-pointer uppercase tracking-wider",
                                    isCustomStyleSelected
                                      ? "shadow-md text-white border-transparent"
                                      : "bg-white border-gray-200 hover:border-gray-300 text-black"
                                  )}
                                  style={{
                                    backgroundColor: isCustomStyleSelected ? (settings.primaryColor || '#865d39') : '#ffffff',
                                    color: isCustomStyleSelected ? getContrastText(settings.primaryColor || '#865d39') : '#000000',
                                    borderColor: settings.primaryColor || '#865d39'
                                  }}
                                >
                                  {isCustomStyleSelected ? <Check size={13} /> : <Pencil size={12} />}
                                  <span>
                                    {isCustomStyleSelected 
                                      ? 'Selected: None of these examples (Custom Design)' 
                                      : 'None of these examples? Describe your own cake idea'}
                                  </span>
                                </button>
                              </div>

                              {/* Text field to describe how the customer would like their cake */}
                              {isCustomStyleSelected && (
                                <div className="p-3 bg-amber-50/80 rounded-xl border border-amber-200/90 space-y-2 animate-in fade-in duration-200">
                                  <div className="flex items-center justify-between">
                                    <label className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                                      <Pencil size={12} className="text-amber-800" />
                                      <span>Describe how you would like your cake:</span>
                                    </label>
                                    <span className="text-[10px] font-extrabold text-amber-700 uppercase tracking-wider">Required</span>
                                  </div>
                                  <p className="text-[11px] text-amber-900/80 leading-snug">
                                    Please describe your desired theme, colors, decorations, writing/message, or visual style:
                                  </p>
                                  <textarea
                                    value={customStyleDescription}
                                    onChange={(e) => setCustomStyleDescription(e.target.value)}
                                    placeholder="e.g., 2 tiers, vintage pastel pink piping, white pearls, fresh raspberries, and 'Happy 30th' in gold script..."
                                    rows={3}
                                    className="w-full p-2.5 bg-white rounded-lg border border-amber-300/80 text-xs text-black placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-xs resize-none"
                                    autoFocus
                                  />
                                </div>
                              )}
                            </div>
                          );
                        })()
                      )}
                    </div>
                  )}

                  {/* Customizable Meal Options in Details Modal */}
                  {selectedProductForDetails.isMeal && (
                    <div className="border-t border-gray-200/30 pt-6 space-y-6">
                      <h4 className="text-sm font-black uppercase tracking-wider text-black/60">
                        {selectedSize && selectedSize.name.toLowerCase().includes('recheio')
                          ? (settings.language === 'en' ? 'Fillings Selection' : 'Seleção de Recheios')
                          : (settings.language === 'en' ? 'Meal Customization' : 'Personalização')}
                      </h4>
                      
                      {/* Exclusions */}
                      {selectedProductForDetails.ingredients && (() => {
                        const ingredientsList = selectedProductForDetails.ingredients
                          .split(',')
                          .map(i => i.trim())
                          .filter(Boolean);
                        if (ingredientsList.length === 0) return null;
                        const isSelectingFillings = selectedSize && selectedSize.name.toLowerCase().includes('recheio');
                        const maxFillings = selectedSize ? getMaxSandwichFillings(selectedSize.name) : 1;
                        const titleText = isSelectingFillings 
                          ? (settings.language === 'en' 
                              ? `Select exactly ${maxFillings} ${maxFillings === 1 ? 'filling' : 'fillings'}` 
                              : `Selecione exatamente ${maxFillings} ${maxFillings === 1 ? 'recheio' : 'recheios'}`)
                          : t.excludeIngredients;
                        return (
                          <div className="space-y-3">
                            <p className="text-xs font-bold text-black/60">{titleText}</p>
                            <div className="flex flex-wrap gap-1.5">
                              {ingredientsList.map((ingredient, idx) => {
                                const isSelected = mealSelections.removals.includes(ingredient);
                                return (
                                  <button 
                                    key={idx}
                                    type="button"
                                    onClick={() => {
                                      if (isSelected) {
                                        setMealSelections({
                                          ...mealSelections,
                                          removals: mealSelections.removals.filter(r => r !== ingredient)
                                        });
                                      } else {
                                        if (selectedSize) {
                                          const sizeNameLower = selectedSize.name.toLowerCase();
                                          if (sizeNameLower.includes('recheio')) {
                                            const maxFillings = getMaxSandwichFillings(selectedSize.name);
                                            if (maxFillings === 1) {
                                              setMealSelections({
                                                ...mealSelections,
                                                removals: [ingredient]
                                              });
                                              return;
                                            }
                                            if (mealSelections.removals.length >= maxFillings) {
                                              setMealSelections({
                                                ...mealSelections,
                                                removals: [...mealSelections.removals.slice(1), ingredient]
                                              });
                                              return;
                                            }
                                          }
                                        }
                                        setMealSelections({
                                          ...mealSelections,
                                          removals: [...mealSelections.removals, ingredient]
                                        });
                                      }
                                    }}
                                    className={cn(
                                      "px-3 py-1.5 rounded-full border-2 font-bold transition-all text-xs cursor-pointer",
                                      isSelected 
                                        ? (isSelectingFillings ? "text-white shadow-sm" : "bg-red-500 border-red-500 text-white shadow-sm") 
                                        : "bg-white border-gray-200 text-black"
                                    )}
                                    style={isSelected && isSelectingFillings ? {
                                      backgroundColor: settings.primaryColor || '#865d39',
                                      borderColor: settings.primaryColor || '#865d39'
                                    } : {}}
                                  >
                                    {ingredient}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}

                      {/* Sides and Swaps */}
                      {selectedProductForDetails.allowedSides && selectedProductForDetails.allowedSides.length > 0 && (
                        (() => {
                          const allowedSidesList = (selectedProductForDetails.allowedSides || [])
                            .map(id => sides.find(s => s.id === id))
                            .filter(Boolean) as Side[];
                          
                          const regularSides = allowedSidesList.filter(s => s.type !== 'swap');
                          const swapSides = allowedSidesList.filter(s => s.type === 'swap');

                          if (regularSides.length === 0 && swapSides.length === 0) return null;

                          const renderSideItem = (side: Side) => {
                            const qty = sideQuantities[side.id] || 0;
                            return (
                              <div 
                                key={side.id}
                                className={cn(
                                  "p-3 sm:p-3.5 rounded-xl border border-gray-200 font-bold transition-all flex justify-between items-start sm:items-center gap-3 bg-white text-xs text-black shadow-sm hover:border-gray-300"
                                )}
                              >
                                <div className="flex flex-col flex-1 min-w-0 pr-1 text-left">
                                  <span className="font-bold text-black text-xs sm:text-sm leading-snug break-words whitespace-normal">
                                    {side.name}
                                  </span>
                                  <span className="text-[11px] text-gray-500 font-extrabold mt-0.5">
                                    {side.price > 0 ? `+ ${currencySymbol}${side.price.toFixed(2)}` : 'Free / Grátis'}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 shrink-0 pt-0.5 sm:pt-0">
                                  <button 
                                    type="button"
                                    onClick={() => setSideQuantities(prev => ({ ...prev, [side.id]: Math.max(0, (prev[side.id] || 0) - 1) }))}
                                    className="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center text-black active:scale-95 transition-transform cursor-pointer border border-gray-200 focus:outline-none hover:bg-gray-200"
                                  >
                                    <Minus size={12} />
                                  </button>
                                  <span className="w-5 text-center font-bold text-black text-sm">{qty}</span>
                                  <button 
                                    type="button"
                                    onClick={() => setSideQuantities(prev => ({ ...prev, [side.id]: (prev[side.id] || 0) + 1 }))}
                                    className="w-7 h-7 rounded-full flex items-center justify-center active:scale-95 transition-transform cursor-pointer focus:outline-none hover:opacity-90"
                                    style={{ backgroundColor: settings.primaryColor || '#865d39', color: getContrastText(settings.primaryColor || '#865d39') }}
                                  >
                                    <Plus size={12} />
                                  </button>
                                </div>
                              </div>
                            );
                          };

                          return (
                            <div className="space-y-4">
                              {regularSides.length > 0 && (
                                <div className="space-y-2">
                                  <p className="text-xs font-bold text-black/60">{t.chooseSides}</p>
                                  <div className="grid grid-cols-1 gap-1.5">
                                    {regularSides.map(renderSideItem)}
                                  </div>
                                </div>
                              )}
                              {swapSides.length > 0 && (
                                <div className="space-y-2">
                                  <p className="text-xs font-bold text-amber-800">
                                    {settings.language === 'en' ? 'Swap Options (Swap)' : 'Opções de Troca (Swap)'}
                                  </p>
                                  <div className="grid grid-cols-1 gap-1.5">
                                    {swapSides.map(renderSideItem)}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })()
                      )}
                    </div>
                  )}

                  {/* Customizable Sandwich Options in Details Modal */}
                  {selectedProductForDetails.isCustomSandwich && (
                    <div className="border-t border-gray-200/30 pt-6 space-y-6">
                      <h4 className="text-sm font-black uppercase tracking-wider text-black/60">
                        {settings.language === 'en' ? 'Custom Assembly (Select an Item)' : 'Montagem Personalizada (Selecione um Item)'}
                      </h4>
                      
                      {/* Fillings Selection for Custom Sandwich */}
                      {selectedProductForDetails.customFillings && (() => {
                        const fillingsList = selectedProductForDetails.customFillings
                          .split(',')
                          .map(f => f.trim())
                          .filter(Boolean);
                        if (fillingsList.length === 0) return null;
                        const maxFillings = selectedSize ? getMaxSandwichFillings(selectedSize.name) : 1;
                        return (
                          <div className="space-y-4">
                            <div className="flex justify-between items-baseline">
                              <p className="text-xs font-bold text-black/60">
                                {settings.language === 'en' ? 'Select Fillings' : 'Selecione os Recheios'}
                              </p>
                              <span className="text-[10px] text-gray-500 font-bold">
                                {settings.language === 'en' 
                                  ? `Choose up to ${maxFillings} ${maxFillings === 1 ? 'filling' : 'fillings'}` 
                                  : `Escolha até ${maxFillings} ${maxFillings === 1 ? 'recheio' : 'recheios'}`}
                              </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {fillingsList.map((fillingOpt, idx) => {
                                const isSelected = selectedSandwichFillings.includes(fillingOpt);
                                return (
                                  <button
                                    key={idx}
                                    type="button"
                                    onClick={() => {
                                      if (isSelected) {
                                        setSelectedSandwichFillings(selectedSandwichFillings.filter(f => f !== fillingOpt));
                                      } else {
                                        if (maxFillings === 1) {
                                          setSelectedSandwichFillings([fillingOpt]);
                                          return;
                                        }
                                        if (selectedSandwichFillings.length >= maxFillings) {
                                          setSelectedSandwichFillings([...selectedSandwichFillings.slice(1), fillingOpt]);
                                          return;
                                        }
                                        setSelectedSandwichFillings([...selectedSandwichFillings, fillingOpt]);
                                      }
                                    }}
                                    className={cn(
                                      "p-2.5 rounded-xl border-2 transition-all flex items-center justify-between font-bold text-xs cursor-pointer",
                                      isSelected 
                                        ? "shadow-md" 
                                        : "bg-white border-gray-200 hover:border-gray-300 text-black"
                                    )}
                                    style={{ 
                                      backgroundColor: isSelected ? (settings.primaryColor || '#865d39') : '#ffffff',
                                      color: isSelected ? getContrastText(settings.primaryColor || '#865d39') : '#000000',
                                      borderColor: settings.primaryColor || '#865d39'
                                    }}
                                  >
                                    <span>{fillingOpt}</span>
                                    {isSelected && <Check size={12} />}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom Sticky Action Block */}
              <div className="p-4 pb-6 md:p-6 bg-white/40 border-t border-white/20 flex gap-3 items-center">
                <button
                  type="button"
                  onClick={() => setSelectedProductForDetails(null)}
                  className="px-5 py-3 rounded-xl border border-black/10 bg-white hover:bg-gray-50 text-black font-serif font-bold text-xs cursor-pointer transition-all border-0 focus:outline-none"
                >
                  Close
                </button>
                {(() => {
                  const hasSizesOpt = !!(selectedProductForDetails.sizes && selectedProductForDetails.sizes.length > 0);
                  const hasExclusionsOpt = !!(selectedProductForDetails.isMeal && selectedProductForDetails.ingredients && selectedProductForDetails.ingredients.split(',').map(i => i.trim()).filter(Boolean).length > 0);
                  const hasSidesOpt = !!(selectedProductForDetails.isMeal && selectedProductForDetails.allowedSides && selectedProductForDetails.allowedSides.filter(id => sides.some(s => s.id === id)).length > 0);
                  const isCustomCakeOpt = !!selectedProductForDetails.isCustomCake;
                  const isCustomSandwichOpt = !!selectedProductForDetails.isCustomSandwich;
                  const requiresCustomization = hasSizesOpt || hasExclusionsOpt || hasSidesOpt || isCustomCakeOpt || isCustomSandwichOpt;

                  const isCakeIncomplete = selectedProductForDetails.isCustomCake && (
                    (cakeSizesList.length > 0 && !selectedCakeSize) ||
                    (cakeDoughsList.length > 0 && !selectedDough) ||
                    (cakeFillingsList.length > 0 && selectedFillings.length === 0) ||
                    (cakeToppingsList.length > 0 && !selectedTopping) ||
                    (cakeToppersList.length > 0 && !selectedTopper) ||
                    (isCustomStyleSelected && !customStyleDescription.trim())
                  );

                   const maxFillings = selectedSize ? getMaxSandwichFillings(selectedSize.name) : 1;
                   const isSandwichIncomplete = selectedProductForDetails.isCustomSandwich && (
                     selectedSandwichFillings.length < maxFillings
                   );
                   const isMealSelectingFillings = selectedProductForDetails.isMeal && selectedSize && selectedSize.name.toLowerCase().includes('recheio');
                   const isMealIncomplete = isMealSelectingFillings && mealSelections.removals.length < maxFillings;

                   const basePrice = (selectedProductForDetails.sizes && selectedProductForDetails.sizes.length > 0 && selectedSize) 
                     ? selectedSize.price 
                     : (selectedProductForDetails.price > 0 ? selectedProductForDetails.price : (selectedProductForDetails.oldPrice || 0));
                   
                   const sidesPrice = Object.entries(sideQuantities).reduce((sum, [id, qty]) => {
                     const side = sides.find(s => s.id === id);
                     return sum + (side ? side.price * (qty as number) : 0);
                   }, 0);

                   const totalPrice = basePrice + sidesPrice;

                   const getButtonLabel = () => {
                     if (isCustomCakeOpt && isCustomStyleSelected && !customStyleDescription.trim()) {
                       return 'Please describe your cake';
                     }
                     if (isCustomCakeOpt && isCakeIncomplete) {
                       return settings.language === 'en' ? 'Complete options first' : 'Complete as opções primeiro';
                     }
                     if (selectedProductForDetails.isCustomSandwich && isSandwichIncomplete) {
                       return settings.language === 'en' 
                         ? `Select ${maxFillings} ${maxFillings === 1 ? 'filling' : 'fillings'}` 
                         : `Selecione ${maxFillings} ${maxFillings === 1 ? 'recheio' : 'recheios'}`;
                     }
                     if (isMealSelectingFillings && isMealIncomplete) {
                       return settings.language === 'en' 
                         ? `Select ${maxFillings} ${maxFillings === 1 ? 'filling' : 'fillings'}` 
                         : `Selecione ${maxFillings} ${maxFillings === 1 ? 'recheio' : 'recheios'}`;
                     }
                      return settings.language === 'en' ? 'Add To Order' : 'Adicionar ao Pedido';
                   };

                   const isDisabled = !!isCakeIncomplete || !!isSandwichIncomplete || !!isMealIncomplete;

                  return (
                    <button
                      type="button"
                      disabled={isDisabled}
                      onClick={() => {
                        if (requiresCustomization) {
                          addDetailedProductToCart(selectedProductForDetails);
                        } else {
                          addToCart(selectedProductForDetails);
                          setSelectedProductForDetails(null);
                          toast.success(settings.language === 'en' ? 'Successfully added to request list!' : 'Adicionado com sucesso ao pedido!');
                        }
                      }}
                      className={cn(
                        "flex-grow py-3 px-5 rounded-xl font-serif font-bold text-xs shadow-md transition-all text-center border-0 focus:outline-none cursor-pointer flex justify-center items-center gap-1.5",
                        isDisabled ? "opacity-50 cursor-not-allowed" : "hover:brightness-110 active:scale-95"
                      )}
                      style={{ backgroundColor: settings.primaryColor || '#865d39', color: getContrastText(settings.primaryColor || '#865d39') }}
                    >
                      <span>{getButtonLabel()}</span>
                      {totalPrice > 0 && (
                        <span className="opacity-80 font-normal">
                          ({currencySymbol}{totalPrice.toFixed(2)})
                        </span>
                      )}
                    </button>
                  );
                })()}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isCustomModalOpen && selectedProductForCustom && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCustomModalOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-md"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-lg bg-[#ece6db] rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh] force-dark-headings"
            >
              <div className="p-6 border-b border-gray-200 flex items-center justify-between bg-white/30">
                <h2 className="text-2xl font-serif font-bold text-black" style={{ color: '#000000' }}>
                  {selectedProductForCustom.isCustomSandwich || selectedProductForCustom.isMeal 
                    ? selectedProductForCustom.title 
                    : t.customCakeTitle}
                </h2>
                <button 
                  onClick={() => setIsCustomModalOpen(false)} 
                  className="p-2 hover:bg-white/50 rounded-full transition-colors"
                  style={{ color: '#000000' }}
                >
                  <X size={24} />
                </button>
              </div>
              
              <div className="p-6 overflow-y-auto space-y-8 custom-scrollbar">
                {/* Complete Product Description from Admin Panel - Never Truncated */}
                {selectedProductForCustom.description && selectedProductForCustom.description.trim() !== '' && (
                  <div className="p-4 bg-white/80 backdrop-blur-sm rounded-2xl border border-black/10 text-black shadow-xs space-y-1.5 animate-in fade-in duration-150">
                    <div className="flex items-center gap-1.5 text-black/60">
                      <FileText size={14} className="text-amber-800" />
                      <span className="text-[11px] font-black uppercase tracking-wider text-black/70">
                        {settings.language === 'en' ? 'Product Description & Details' : 'Descrição e Detalhes do Produto'}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-black/90 font-medium whitespace-pre-wrap break-words">
                      {selectedProductForCustom.description}
                    </p>
                  </div>
                )}
                {selectedProductForCustom.isCustomSandwich ? (
                  <>
                    {/* Sizes Selection for Custom Sandwich */}
                    {selectedProductForCustom.sizes && selectedProductForCustom.sizes.length > 0 && (
                      <div className="space-y-4">
                        <h3 className="text-sm font-bold uppercase tracking-wider text-black">
                          Selecione a Opção de Recheio
                        </h3>
                        <div className="grid grid-cols-1 gap-2.5">
                          {selectedProductForCustom.sizes.map((s) => {
                            const isSelected = selectedSize?.id === s.id;
                            return (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => {
                                  setSelectedSize(s);
                                  setSelectedSandwichFillings([]);
                                  setMealSelections(prev => ({ ...prev, removals: [] }));
                                }}
                                className={cn(
                                  "p-4 rounded-2xl border-2 transition-all flex justify-between items-center w-full text-left font-bold",
                                  isSelected 
                                    ? "shadow-md scale-[1.01]" 
                                    : "bg-white border-gray-200/50 hover:border-gray-300 text-black"
                                )}
                                style={{ 
                                  backgroundColor: isSelected ? (settings.primaryColor || '#865d39') : '#ffffff',
                                  color: isSelected ? getContrastText(settings.primaryColor || '#865d39') : '#000000',
                                  borderColor: settings.primaryColor || '#865d39'
                                }}
                              >
                                <div className="flex flex-col">
                                  <span className="text-sm font-bold">{s.name}</span>
                                  {s.price && s.price > 0 && (
                                    <span className="text-xs opacity-80 font-semibold mt-0.5">
                                      {currencySymbol}{s.price.toFixed(2)}
                                    </span>
                                  )}
                                </div>
                                {isSelected && (
                                  <div className="w-5 h-5 rounded-full flex items-center justify-center" style={{ backgroundColor: getContrastText(settings.primaryColor || '#865d39'), color: settings.primaryColor || '#865d39' }}>
                                    <Check size={12} />
                                  </div>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Fillings Selection for Custom Sandwich */}
                    {selectedProductForCustom.customFillings && (() => {
                      const fillingsList = selectedProductForCustom.customFillings
                        .split(',')
                        .map(f => f.trim())
                        .filter(Boolean);
                      if (fillingsList.length === 0) return null;
                      const maxFillings = selectedSize ? getMaxSandwichFillings(selectedSize.name) : 1;
                      return (
                        <div className="space-y-4 pt-4 border-t border-gray-200/30">
                          <div className="flex justify-between items-baseline">
                            <h3 className="text-sm font-bold uppercase tracking-wider text-black">
                              Selecione os Recheios
                            </h3>
                            <span className="text-xs text-gray-500 font-bold">
                              Escolha até {maxFillings} {maxFillings === 1 ? 'recheio' : 'recheios'}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {fillingsList.map((fillingOpt, idx) => {
                              const isSelected = selectedSandwichFillings.includes(fillingOpt);
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => {
                                    if (isSelected) {
                                      setSelectedSandwichFillings(selectedSandwichFillings.filter(f => f !== fillingOpt));
                                    } else {
                                      if (maxFillings === 1) {
                                        setSelectedSandwichFillings([fillingOpt]);
                                        return;
                                      }
                                      if (selectedSandwichFillings.length >= maxFillings) {
                                        setSelectedSandwichFillings([...selectedSandwichFillings.slice(1), fillingOpt]);
                                        return;
                                      }
                                      setSelectedSandwichFillings([...selectedSandwichFillings, fillingOpt]);
                                    }
                                  }}
                                  className={cn(
                                    "p-3 rounded-2xl border-2 transition-all flex items-center justify-between font-bold text-sm",
                                    isSelected 
                                      ? "shadow-md" 
                                      : "bg-white border-gray-200/50 hover:border-gray-300 text-black"
                                  )}
                                  style={{ 
                                    backgroundColor: isSelected ? (settings.primaryColor || '#865d39') : '#ffffff',
                                    color: isSelected ? getContrastText(settings.primaryColor || '#865d39') : '#000000',
                                    borderColor: settings.primaryColor || '#865d39'
                                  }}
                                >
                                  <span>{fillingOpt}</span>
                                  <div className={cn(
                                    "w-4 h-4 rounded-md border flex items-center justify-center",
                                    isSelected ? "border-transparent" : "border-gray-300 bg-white"
                                  )}
                                  style={{ 
                                    backgroundColor: isSelected ? getContrastText(settings.primaryColor || '#865d39') : 'transparent',
                                    color: isSelected ? (settings.primaryColor || '#865d39') : 'transparent'
                                  }}
                                  >
                                    {isSelected && <Check size={10} />}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}
                  </>
                ) : selectedProductForCustom.isCustomCake ? (
                  <>
                    {/* Size Selection */}
                    {cakeSizesList.length > 0 && (
                      <div className="space-y-4">
                        <h3 className="text-sm font-serif font-black uppercase tracking-widest text-black/80">Size / Slices / Weight</h3>
                        <div className="grid grid-cols-1 gap-2.5">
                          {cakeSizesList.map((sizeOpt, idx) => {
                            const isSelected = selectedCakeSize === sizeOpt;
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setSelectedCakeSize(sizeOpt)}
                                className={cn(
                                  "p-4 rounded-2xl border-2 transition-all flex justify-between items-center w-full text-left font-bold",
                                  isSelected 
                                    ? "shadow-md scale-[1.01]" 
                                    : "bg-white border-gray-200/50 hover:border-gray-300 text-black"
                                )}
                                style={{ 
                                  backgroundColor: isSelected ? (settings.primaryColor || '#865d39') : '#ffffff',
                                  color: isSelected ? getContrastText(settings.primaryColor || '#865d39') : '#000000',
                                  borderColor: settings.primaryColor || '#865d39'
                                }}
                              >
                                <span className="font-bold text-sm">
                                  {sizeOpt}
                                </span>
                                {isSelected && (
                                  <div className="w-5 h-5 rounded-full flex items-center justify-center" style={{ backgroundColor: getContrastText(settings.primaryColor || '#865d39'), color: settings.primaryColor || '#865d39' }}>
                                    <Check size={12} />
                                  </div>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Dough Selection */}
                    {cakeDoughsList.length > 0 && (
                      <div className="space-y-4">
                        <h3 className="text-sm font-serif font-black uppercase tracking-widest text-black/80">Dough Selection</h3>
                        <div className="grid grid-cols-2 gap-2.5">
                          {cakeDoughsList.map((doughOpt, idx) => {
                            const isSelected = selectedDough === doughOpt;
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setSelectedDough(doughOpt)}
                                className={cn(
                                  "p-3 rounded-2xl border-2 transition-all text-center text-sm font-bold w-full",
                                  isSelected 
                                    ? "shadow-md" 
                                    : "bg-white border-gray-200/50 hover:border-gray-300 text-black"
                                )}
                                style={{ 
                                  backgroundColor: isSelected ? (settings.primaryColor || '#865d39') : '#ffffff',
                                  color: isSelected ? getContrastText(settings.primaryColor || '#865d39') : '#000000',
                                  borderColor: settings.primaryColor || '#865d39'
                                }}
                              >
                                {doughOpt}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Fillings Selection */}
                    {cakeFillingsList.length > 0 && (
                      <div className="space-y-4">
                        <div className="flex justify-between items-baseline">
                          <h3 className="text-sm font-serif font-black uppercase tracking-widest text-black/80">Filling Options</h3>
                          <span className="text-xs text-gray-500 font-bold">Choose up to {settings.cakeFillingsMax || 2}</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {cakeFillingsList.map((fillingOpt, idx) => {
                            const isSelected = selectedFillings.includes(fillingOpt);
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => {
                                  if (isSelected) {
                                    setSelectedFillings(selectedFillings.filter(f => f !== fillingOpt));
                                  } else {
                                    const maxFillings = settings.cakeFillingsMax || 2;
                                    if (maxFillings === 1) {
                                      setSelectedFillings([fillingOpt]);
                                      return;
                                    }
                                    if (selectedFillings.length >= maxFillings) {
                                      setSelectedFillings([...selectedFillings.slice(1), fillingOpt]);
                                      return;
                                    }
                                    setSelectedFillings([...selectedFillings, fillingOpt]);
                                  }
                                }}
                                className={cn(
                                  "p-3 rounded-2xl border-2 transition-all flex items-center justify-between font-bold text-sm",
                                  isSelected 
                                    ? "shadow-md" 
                                    : "bg-white border-gray-200/50 hover:border-gray-300 text-black"
                                )}
                                style={{ 
                                  backgroundColor: isSelected ? (settings.primaryColor || '#865d39') : '#ffffff',
                                  color: isSelected ? getContrastText(settings.primaryColor || '#865d39') : '#000000',
                                  borderColor: settings.primaryColor || '#865d39'
                                }}
                              >
                                <span>{fillingOpt}</span>
                                <div className={cn(
                                  "w-4 h-4 rounded-md border flex items-center justify-center",
                                  isSelected ? "border-transparent" : "border-gray-300 bg-white"
                                )}
                                style={{ 
                                  backgroundColor: isSelected ? getContrastText(settings.primaryColor || '#865d39') : 'transparent',
                                  color: isSelected ? (settings.primaryColor || '#865d39') : 'transparent'
                                }}
                                >
                                  {isSelected && <Check size={10} />}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Toppings Selection */}
                    {cakeToppingsList.length > 0 && (
                      <div className="space-y-4">
                        <h3 className="text-sm font-serif font-black uppercase tracking-widest text-black/80">Topping Selection</h3>
                        <div className="grid grid-cols-2 gap-2.5">
                          {cakeToppingsList.map((toppingOpt, idx) => {
                            const isSelected = selectedTopping === toppingOpt;
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setSelectedTopping(toppingOpt)}
                                className={cn(
                                  "p-3 rounded-2xl border-2 transition-all text-center text-sm font-bold w-full",
                                  isSelected 
                                    ? "shadow-md" 
                                    : "bg-white border-gray-200/50 hover:border-gray-300 text-black"
                                )}
                                style={{ 
                                  backgroundColor: isSelected ? (settings.primaryColor || '#865d39') : '#ffffff',
                                  color: isSelected ? getContrastText(settings.primaryColor || '#865d39') : '#000000',
                                  borderColor: settings.primaryColor || '#865d39'
                                }}
                              >
                                {toppingOpt}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Topper Selection */}
                    {cakeToppersList.length > 0 && (
                      <div className="space-y-4">
                        <h3 className="text-sm font-serif font-black uppercase tracking-widest text-black/80">Cake Topper</h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {cakeToppersList.map((topperOpt, idx) => {
                            const isSelected = selectedTopper === topperOpt;
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setSelectedTopper(topperOpt)}
                                className={cn(
                                  "p-3 rounded-2xl border-2 transition-all text-center text-sm font-bold w-full",
                                  isSelected 
                                    ? "shadow-md" 
                                    : "bg-white border-gray-200/50 hover:border-gray-300 text-black"
                                )}
                                style={{ 
                                  backgroundColor: isSelected ? (settings.primaryColor || '#865d39') : '#ffffff',
                                  color: isSelected ? getContrastText(settings.primaryColor || '#865d39') : '#000000',
                                  borderColor: settings.primaryColor || '#865d39'
                                }}
                              >
                                {topperOpt}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Gallery Style Selection */}
                    {selectedProductForCustom.cakeGalleryId && (
                      (() => {
                        const associatedGallery = galleries.find(g => g.id === selectedProductForCustom.cakeGalleryId);
                        const validImages = associatedGallery?.images?.filter(img => img && img.trim() !== '') || [];
                        if (validImages.length === 0) return null;
                        
                        const isStandardSelected = selectedStyleNumber === null && !isCustomStyleSelected;
                        const noStyleText = settings.language === 'en' 
                          ? (isStandardSelected ? 'Selected: Standard Cake Base (No Reference)' : 'Choose: Standard Cake Base (No Reference)')
                          : (isStandardSelected ? 'Selecionado: Base Tradicional (Sem Referência)' : 'Selecionar: Base Tradicional (Sem Referência)');

                        return (
                          <div className="space-y-4 pt-2">
                            <div className="flex items-center justify-between">
                              <h3 className="text-sm font-serif font-black uppercase tracking-widest text-black/80">Cake Style / Visual Reference</h3>
                              {isCustomStyleSelected && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300/60">
                                  Custom Design Idea
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] font-semibold text-gray-500 -mt-1 leading-normal">
                              Select one of the photos below as a model or visual reference for your customized cake. The corresponding photo number will be included with your order!
                            </p>

                            {/* Separate "No Style Reference" Button styled like Add to Cart */}
                            <div className="w-full">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedStyleNumber(null);
                                  setIsCustomStyleSelected(false);
                                }}
                                className={cn(
                                  "w-full py-3.5 rounded-2xl font-bold text-xs sm:text-sm shadow-sm transition-transform active:scale-[0.99] flex items-center justify-center gap-2 border-2 cursor-pointer uppercase tracking-wider",
                                  isStandardSelected
                                    ? "shadow-md text-white border-transparent"
                                    : "bg-white border-gray-200/50 hover:border-gray-300 text-black"
                                )}
                                style={{
                                  backgroundColor: isStandardSelected ? (settings.primaryColor || '#865d39') : '#ffffff',
                                  color: isStandardSelected ? getContrastText(settings.primaryColor || '#865d39') : '#000000',
                                  borderColor: settings.primaryColor || '#865d39'
                                }}
                              >
                                {isStandardSelected ? <Check size={16} /> : null}
                                <span>{noStyleText}</span>
                              </button>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                              {associatedGallery?.images?.map((img, idx) => {
                                if (!img || img.trim() === '') return null;
                                const isSelected = !isCustomStyleSelected && selectedStyleNumber === (idx + 1);
                                return (
                                  <button
                                    key={idx}
                                    type="button"
                                    onClick={() => {
                                      setSelectedStyleNumber(idx + 1);
                                      setIsCustomStyleSelected(false);
                                    }}
                                    className={cn(
                                      "relative aspect-square rounded-2xl overflow-hidden border-2 transition-all bg-white group p-0 text-left cursor-pointer shadow-sm hover:shadow",
                                      isSelected
                                        ? "scale-[1.01]"
                                        : "border-gray-200/50 hover:border-gray-300"
                                    )}
                                    style={{ borderColor: isSelected ? (settings.primaryColor || '#865d39') : 'transparent' }}
                                  >
                                    <img
                                      src={img}
                                      alt={`Style ${idx + 1}`}
                                      className="w-full h-full object-cover select-none"
                                      referrerPolicy="no-referrer"
                                    />
                                    {/* Number Badge */}
                                    <div className="absolute top-2 left-2 bg-black/75 backdrop-blur-sm text-white text-[10px] font-black tracking-widest uppercase px-2 py-0.5 rounded-full z-10">
                                      Photo {idx + 1}
                                    </div>
                                    
                                    {/* Select Highlight Overlay */}
                                    <div className={cn(
                                      "absolute inset-0 transition-opacity flex items-center justify-center p-2 text-center",
                                      isSelected 
                                        ? "bg-black/35 opacity-100" 
                                        : "bg-black/0 opacity-0 group-hover:bg-black/10 group-hover:opacity-100"
                                    )}>
                                      {isSelected ? (
                                        <div className="w-8 h-8 rounded-full flex items-center justify-center shadow-lg" style={{ backgroundColor: settings.primaryColor || '#865d39', color: getContrastText(settings.primaryColor || '#865d39') }}>
                                          <Check size={18} />
                                        </div>
                                      ) : (
                                        <span className="text-[9px] font-bold text-white uppercase tracking-widest bg-black/40 px-2 py-1 rounded-full">Select</span>
                                      )}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>

                            {/* Button: None of these examples */}
                            <div className="pt-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedStyleNumber(null);
                                  setIsCustomStyleSelected(true);
                                }}
                                className={cn(
                                  "w-full py-3.5 px-3 rounded-2xl font-bold text-xs sm:text-sm shadow-sm transition-all flex items-center justify-center gap-2 border-2 cursor-pointer uppercase tracking-wider",
                                  isCustomStyleSelected
                                    ? "shadow-md text-white border-transparent"
                                    : "bg-white border-gray-200/50 hover:border-gray-300 text-black"
                                )}
                                style={{
                                  backgroundColor: isCustomStyleSelected ? (settings.primaryColor || '#865d39') : '#ffffff',
                                  color: isCustomStyleSelected ? getContrastText(settings.primaryColor || '#865d39') : '#000000',
                                  borderColor: settings.primaryColor || '#865d39'
                                }}
                              >
                                {isCustomStyleSelected ? <Check size={16} /> : <Pencil size={15} />}
                                <span>
                                  {isCustomStyleSelected 
                                    ? 'Selected: None of these examples (Custom Design)' 
                                    : 'None of these examples? Describe your own cake idea'}
                                </span>
                              </button>
                            </div>

                            {/* Text field to describe how the customer would like their cake */}
                            {isCustomStyleSelected && (
                              <div className="p-3.5 bg-amber-50/80 rounded-2xl border border-amber-200/90 space-y-2.5 animate-in fade-in duration-200">
                                <div className="flex items-center justify-between">
                                  <label className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                                    <Pencil size={13} className="text-amber-800" />
                                    <span>Describe how you would like your cake:</span>
                                  </label>
                                  <span className="text-[10px] font-extrabold text-amber-700 uppercase tracking-wider">Required</span>
                                </div>
                                <p className="text-[11px] text-amber-900/80 leading-snug">
                                  Please describe your desired theme, colors, decorations, writing/message, or visual style:
                                </p>
                                <textarea
                                  value={customStyleDescription}
                                  onChange={(e) => setCustomStyleDescription(e.target.value)}
                                  placeholder="e.g., 2 tiers, vintage pastel pink piping, white pearls, fresh raspberries, and 'Happy 30th' in gold script..."
                                  rows={3}
                                  className="w-full p-3 bg-white rounded-xl border border-amber-300/80 text-xs text-black placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-xs resize-none"
                                  autoFocus
                                />
                              </div>
                            )}
                          </div>
                        );
                      })()
                    )}
                  </>
                ) : (
                  <>
                    {/* Size Selection */}
                    {selectedProductForCustom.sizes && selectedProductForCustom.sizes.length > 0 && (
                      <div className="space-y-4">
                        <h3 className="text-sm font-bold uppercase tracking-wider text-black">
                          {selectedProductForCustom.sizes?.some(s => s.name.toLowerCase().includes('recheio'))
                            ? (settings.language === 'en' ? 'Choose amount of fillings:' : 'Selecione a quantidade de recheios:')
                            : (settings.language === 'en' ? 'Select Size / Portion' : 'Selecione o Tamanho / Porção')}
                        </h3>
                        <div className="space-y-2">
                          {selectedProductForCustom.sizes.map((s) => {
                            const cartItem = cart.find(item => item.productId === selectedProductForCustom.id && item.selectedSize?.id === s.id && !item.mealOptions);
                            const qty = cartItem ? cartItem.quantity : 0;
                            return (
                              <div
                                key={s.id}
                                className="flex justify-between items-center p-3.5 bg-white border border-gray-200 rounded-2xl font-bold text-black text-xs shadow-sm"
                              >
                                <div className="flex flex-col">
                                  <span className="text-sm font-bold text-black">{s.name}</span>
                                  {s.price && s.price > 0 && (
                                    <span className="text-xs text-gray-500 font-extrabold mt-0.5">
                                      {currencySymbol}{s.price.toFixed(2)}
                                    </span>
                                  )}
                                </div>
                                
                                <div className="flex items-center gap-2">
                                  {qty > 0 ? (
                                    <div className="flex items-center gap-2 bg-gray-100 p-1 rounded-full border border-gray-200">
                                      <button
                                        type="button"
                                        onClick={() => decrementSizeQty(selectedProductForCustom, s)}
                                        className="w-8 h-8 rounded-full bg-white hover:bg-gray-50 flex items-center justify-center text-black shadow-sm cursor-pointer active:scale-95 transition-all"
                                      >
                                        <Minus size={14} />
                                      </button>
                                      <span className="text-sm font-black min-w-[20px] text-center text-black">{qty}</span>
                                      <button
                                        type="button"
                                        onClick={() => incrementSizeQty(selectedProductForCustom, s)}
                                        className="w-8 h-8 rounded-full flex items-center justify-center text-white shadow-md cursor-pointer active:scale-95 transition-all"
                                        style={{ backgroundColor: settings.primaryColor || '#865d39' }}
                                      >
                                        <Plus size={14} />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => incrementSizeQty(selectedProductForCustom, s)}
                                      className="px-4 py-2 rounded-full font-bold text-xs tracking-wider uppercase shadow-md hover:scale-105 active:scale-95 cursor-pointer transition-all flex items-center gap-1"
                                      style={{ backgroundColor: settings.primaryColor || '#865d39', color: getContrastText(settings.primaryColor || '#865d39') }}
                                    >
                                      <Plus size={12} />
                                      <span>{settings.language === 'en' ? 'Add' : 'Adicionar'}</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Ingredient Exclusions */}
                    {selectedProductForCustom.isMeal && selectedProductForCustom.ingredients && (() => {
                      const ingredientsList = selectedProductForCustom.ingredients
                        .split(',')
                        .map(i => i.trim())
                        .filter(Boolean);
                      if (ingredientsList.length === 0) return null;
                      const isSelectingFillings = selectedSize && selectedSize.name.toLowerCase().includes('recheio');
                      const maxFillings = selectedSize ? getMaxSandwichFillings(selectedSize.name) : 1;
                      const titleText = isSelectingFillings 
                        ? (settings.language === 'en' 
                            ? `Select exactly ${maxFillings} ${maxFillings === 1 ? 'filling' : 'fillings'}` 
                            : `Selecione exatamente ${maxFillings} ${maxFillings === 1 ? 'recheio' : 'recheios'}`)
                        : t.excludeIngredients;
                      return (
                        <div className="space-y-4">
                          <h3 className="text-sm font-bold uppercase tracking-wider" style={{ color: '#000000' }}>
                            {selectedSize && selectedSize.name.toLowerCase().includes('recheio')
                              ? (settings.language === 'en' ? 'Fillings Selection' : 'Seleção de Recheios')
                              : (settings.language === 'en' ? 'Customization' : 'Personalização')}
                          </h3>
                          <p className="text-xs font-bold text-black/60">{titleText}</p>
                          <div className="flex flex-wrap gap-2">
                            {ingredientsList.map((ingredient, idx) => {
                              const isSelected = mealSelections.removals.includes(ingredient);
                              return (
                                <button 
                                  key={idx}
                                  onClick={() => {
                                    if (isSelected) {
                                      setMealSelections({
                                        ...mealSelections,
                                        removals: mealSelections.removals.filter(r => r !== ingredient)
                                      });
                                    } else {
                                      if (selectedSize) {
                                        const sizeNameLower = selectedSize.name.toLowerCase();
                                        if (sizeNameLower.includes('recheio')) {
                                          const maxFillings = getMaxSandwichFillings(selectedSize.name);
                                          if (maxFillings === 1) {
                                            setMealSelections({
                                              ...mealSelections,
                                              removals: [ingredient]
                                            });
                                            return;
                                          }
                                          if (mealSelections.removals.length >= maxFillings) {
                                            setMealSelections({
                                              ...mealSelections,
                                              removals: [...mealSelections.removals.slice(1), ingredient]
                                            });
                                            return;
                                          }
                                        }
                                      }
                                      setMealSelections({
                                        ...mealSelections,
                                        removals: [...mealSelections.removals, ingredient]
                                      });
                                    }
                                  }}
                                  className={cn(
                                    "px-4 py-2 rounded-full border-2 font-bold transition-all text-sm",
                                    isSelected 
                                      ? (isSelectingFillings ? "text-white shadow-md" : "bg-red-500 border-red-500 text-white shadow-md")
                                      : "bg-white/50 border-transparent text-black"
                                  )}
                                  style={isSelected && isSelectingFillings ? {
                                    backgroundColor: settings.primaryColor || '#865d39',
                                    borderColor: settings.primaryColor || '#865d39'
                                  } : {}}
                                >
                                  {ingredient}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Sides & Swaps Selection */}
                    {selectedProductForCustom.isMeal && selectedProductForCustom.allowedSides && selectedProductForCustom.allowedSides.length > 0 && (
                      (() => {
                        const allowedSidesList = (selectedProductForCustom.allowedSides || [])
                          .map(id => sides.find(s => s.id === id))
                          .filter(Boolean) as Side[];
                        
                        const regularSides = allowedSidesList.filter(s => s.type !== 'swap');
                        const swapSides = allowedSidesList.filter(s => s.type === 'swap');

                        if (regularSides.length === 0 && swapSides.length === 0) return null;

                        const renderSideItem = (side: Side) => {
                          const qty = sideQuantities[side.id] || 0;
                          return (
                            <div 
                              key={side.id}
                              className={cn(
                                "p-4 rounded-xl border-2 font-bold transition-all flex flex-col gap-3",
                                qty > 0 
                                  ? "bg-white border-blue-500 shadow-md" 
                                  : "bg-white/50 border-transparent text-black"
                              )}
                            >
                              <div className="flex justify-between items-start gap-3">
                                <span className={cn("text-sm sm:text-base leading-snug break-words whitespace-normal flex-1", qty > 0 ? "text-blue-600" : "text-black")}>
                                  {side.name}
                                </span>
                                <span className="text-xs font-bold opacity-75 text-black shrink-0 whitespace-nowrap pt-0.5">
                                  {side.price > 0 ? `+ ${currencySymbol}${(side.price * (qty > 0 ? qty : 1)).toFixed(2)}` : 'Free'}
                                </span>
                              </div>
                              <div className="flex items-center justify-end gap-4">
                                <button 
                                  onClick={() => setSideQuantities(prev => ({ ...prev, [side.id]: Math.max(0, (prev[side.id] || 0) - 1) }))}
                                  className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-black active:scale-95 transition-transform cursor-pointer"
                                >
                                  <Minus size={16} />
                                </button>
                                <span className="w-4 text-center text-black">{qty}</span>
                                <button 
                                  onClick={() => setSideQuantities(prev => ({ ...prev, [side.id]: (prev[side.id] || 0) + 1 }))}
                                  className="w-8 h-8 rounded-full flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
                                  style={{ backgroundColor: settings.primaryColor || '#865d39', color: getContrastText(settings.primaryColor || '#865d39') }}
                                >
                                  <Plus size={16} />
                                </button>
                              </div>
                            </div>
                          );
                        };

                        return (
                          <div className="space-y-6">
                            {regularSides.length > 0 && (
                              <div className="space-y-4">
                                <h3 className="text-sm font-bold uppercase tracking-wider text-black">{t.chooseSides}</h3>
                                <div className="grid grid-cols-1 gap-2">
                                  {regularSides.map(renderSideItem)}
                                </div>
                              </div>
                            )}
                            {swapSides.length > 0 && (
                              <div className="space-y-4">
                                <h3 className="text-sm font-bold uppercase tracking-wider text-amber-800">
                                  {settings.language === 'en' ? 'Swap Options (Swap)' : 'Opções de Troca (Swap)'}
                                </h3>
                                <div className="grid grid-cols-1 gap-2">
                                  {swapSides.map(renderSideItem)}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })()
                    )}
                  </>
                )}
              </div>

              <div className="p-6 pb-8 sm:pb-6 bg-white/30 border-t border-gray-200">
                {(() => {
                  const isCakeIncomplete = selectedProductForCustom?.isCustomCake && (
                    (cakeSizesList.length > 0 && !selectedCakeSize) ||
                    (cakeDoughsList.length > 0 && !selectedDough) ||
                    (cakeFillingsList.length > 0 && selectedFillings.length === 0) ||
                    (cakeToppingsList.length > 0 && !selectedTopping) ||
                    (cakeToppersList.length > 0 && !selectedTopper) ||
                    (isCustomStyleSelected && !customStyleDescription.trim())
                  );
                   const maxFillings = selectedSize ? getMaxSandwichFillings(selectedSize.name) : 1;
                   const isSandwichIncomplete = selectedProductForCustom?.isCustomSandwich && (
                     selectedSandwichFillings.length < maxFillings
                   );
                   const isMealSelectingFillings = selectedProductForCustom?.isMeal && selectedSize && selectedSize.name.toLowerCase().includes('recheio');
                   const isMealIncomplete = isMealSelectingFillings && mealSelections.removals.length < maxFillings;
                   const isIncomplete = !!isCakeIncomplete || !!isSandwichIncomplete || !!isMealIncomplete;

                   return (
                     <button 
                       onClick={addMealToCart}
                       disabled={isIncomplete}
                       className={`w-full py-4 rounded-2xl font-bold text-lg shadow-xl transition-all flex items-center justify-center gap-2 ${isIncomplete ? 'opacity-50 cursor-not-allowed active:scale-100' : 'active:scale-95 cursor-pointer hover:brightness-110'}`}
                       style={{ backgroundColor: settings.primaryColor || '#865d39', color: getContrastText(settings.primaryColor || '#865d39') }}
                     >
                       {isIncomplete ? (
                         <span>
                           {isSandwichIncomplete || isMealIncomplete
                             ? (settings.language === 'en' 
                               ? `Select exactly ${maxFillings} ${maxFillings === 1 ? 'filling' : 'fillings'}` 
                               : `Selecione exatamente ${maxFillings} ${maxFillings === 1 ? 'recheio' : 'recheios'}`) 
                             : (isCustomStyleSelected && !customStyleDescription.trim()
                               ? 'Please describe your cake'
                               : (settings.language === 'en' ? 'Complete custom items first' : 'Selecione todos os itens primeiro'))}
                         </span>
                       ) : (
                        <>
                          <span>{t.addToCart}</span>
                          <span className="text-sm opacity-80 font-normal">
                            ({currencySymbol} {(
                              (selectedProductForCustom.sizes && selectedProductForCustom.sizes.length > 0 && selectedSize ? selectedSize.price : (selectedProductForCustom.price > 0 ? selectedProductForCustom.price : (selectedProductForCustom.oldPrice || 0))) + 
                              Object.entries(sideQuantities).reduce((sum, [id, qty]) => {
                                const side = sides.find(s => s.id === id);
                                return sum + (side ? side.price * (qty as number) : 0);
                              }, 0)
                            ).toFixed(2)})
                          </span>
                        </>
                      )}
                    </button>
                  );
                })()}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {renderDietsModal()}
    </div>
  );

  function renderDietsModal() {
    return null;
  }
  function unused_old_modal() {
    return (
      <AnimatePresence>
        {isDietsModalOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsDietsModalOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-md"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-lg bg-[#ece6db] rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh] force-dark-headings text-black"
            >
              <div className="p-6 border-b border-gray-200/50 flex items-center justify-between bg-white/40 font-serif">
                <h2 className="text-xl font-black uppercase tracking-tight flex items-center gap-2" style={{ color: settings.primaryColor || '#000000' }}>
                  <Building2 size={24} />
                  {'CORPORATE & WHOLESALE'}
                </h2>
                <button 
                  onClick={() => setIsDietsModalOpen(false)} 
                  className="p-2 hover:bg-white/50 rounded-full transition-all text-black cursor-pointer"
                >
                  <X size={22} />
                </button>
              </div>
              
              <div className="p-6 overflow-y-auto space-y-6">
                <div className="bg-white/50 p-4 rounded-2xl border border-white/40 space-y-2">
                  <p className="text-[11px] font-semibold leading-relaxed text-black/80">
                    💡 This is our dedicated wholesale scheduling and quote portal. Realize wholesale orders directly without retail premiums! Conditions automatically scale by volume.
                  </p>
                  
                  {isReturningB2b && (
                    <div className="flex items-center justify-between bg-[#865d39]/10 p-2.5 rounded-xl border border-[#865d39]/20 text-xs mt-1.5">
                      <span className="font-bold text-[#865d39]">✓ Returning Partner Profile Active</span>
                      <button 
                        type="button" 
                        onClick={() => {
                          localStorage.removeItem('b2b_profile_save');
                          setB2bName('');
                          setB2bResponsibleName('');
                          setB2bPhone('');
                          setB2bAddress('');
                          setIsReturningB2b(false);
                          toast.info('Profile fields cleared.');
                        }}
                        className="text-[10px] font-extrabold text-red-600 bg-white px-2 py-1 rounded-lg border border-red-200 hover:bg-red-50"
                      >
                        Reset Profile
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  {/* Business Name (Nome Fantasia) with autocomplete dropdown */}
                  <div className="space-y-1 relative">
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-black flex items-center gap-1.5">
                      <Building2 size={12} /> Nom Fantasie / Business Name *
                    </label>
                    <input 
                      type="text" 
                      placeholder="e.g. Coffee Central or Starbucks L.A."
                      className="w-full p-2.5 rounded-xl border border-gray-300 bg-white text-xs outline-none text-black font-semibold shadow-sm focus:border-black transition-colors"
                      value={b2bName}
                      onChange={e => {
                        const val = e.target.value;
                        setB2bName(val);
                        if (val.trim().length >= 2) {
                          const matched = b2bProfiles.filter(p => 
                            (p.name || '').toLowerCase().includes(val.toLowerCase()) || 
                            (p.phone || '').toLowerCase().includes(val.toLowerCase())
                          );
                          setB2bSearchResults(matched);
                          setShowB2bSearchDropdown(matched.length > 0);
                        } else {
                          setShowB2bSearchDropdown(false);
                        }
                      }}
                    />
                    
                    {showB2bSearchDropdown && b2bSearchResults.length > 0 && (
                      <div className="absolute top-[100%] left-0 right-0 z-50 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg max-h-40 overflow-y-auto divide-y divide-gray-100 p-1">
                        <div className="text-[9px] font-bold text-gray-400 uppercase p-1.5 tracking-wider bg-gray-50/50">
                          Recurrent Profiles Found (Click to autofill):
                        </div>
                        {b2bSearchResults.map((profile, i) => (
                          <button
                            key={i}
                            type="button"
                            className="w-full p-2.5 text-left text-xs text-black hover:bg-gray-100 flex flex-col gap-0.5 rounded-lg active:scale-95 transition-all text-black font-medium"
                            onClick={() => {
                              setB2bName(profile.name || '');
                              setB2bResponsibleName(profile.manager || '');
                              setB2bPhone(profile.phone || '');
                              setB2bAddress(profile.address || '');
                              setIsReturningB2b(true);
                              setShowB2bSearchDropdown(false);
                              toast.success(`Autocompleted profile for ${profile.name}!`);
                            }}
                          >
                            <span className="font-bold text-black">{profile.name}</span>
                            <span className="text-[10px] text-gray-500 font-normal">Contact: {profile.manager} • Phone: {profile.phone}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Responsible Person Manager Name */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-black flex items-center gap-1.5">
                      <User size={12} /> Responsible Manager / Contact Name *
                    </label>
                    <input 
                      type="text" 
                      placeholder="e.g. John Smith"
                      className="w-full p-2.5 rounded-xl border border-gray-300 bg-white text-xs outline-none text-black font-semibold shadow-sm focus:border-black transition-colors"
                      value={b2bResponsibleName}
                      onChange={e => setB2bResponsibleName(e.target.value)}
                    />
                  </div>

                  {/* Contact Phone */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-black flex items-center gap-1.5">
                      <Phone size={12} /> Contact Tel / Phone *
                    </label>
                    <input 
                      type="tel" 
                      placeholder="e.g. (310) 555-0199"
                      className="w-full p-2.5 rounded-xl border border-gray-300 bg-white text-xs outline-none text-black font-semibold shadow-sm focus:border-black transition-colors"
                      value={b2bPhone}
                      onChange={e => setB2bPhone(e.target.value)}
                    />
                  </div>

                  {/* Delivery Address */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-black flex items-center gap-1.5">
                      <MapPin size={12} /> Commercial Delivery Address *
                    </label>
                    <input 
                      type="text" 
                      placeholder="e.g. 520 Broadway, Santa Monica, CA 90401"
                      className="w-full p-2.5 rounded-xl border border-gray-300 bg-white text-xs outline-none text-black font-semibold shadow-sm focus:border-black transition-colors"
                      value={b2bAddress}
                      onChange={e => setB2bAddress(e.target.value)}
                    />
                  </div>

                  {/* Delivery Schedule Frequency */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-black block mb-1">
                      🚚 Delivery Plan/Frequency *
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <button 
                        type="button" 
                        onClick={() => setB2bFrequency('one-time')}
                        className={`p-3 rounded-xl border text-xs font-bold transition-all text-center flex flex-col items-center justify-center gap-1 ${b2bFrequency === 'one-time' ? 'bg-black text-white border-black shadow-md' : 'bg-white border-gray-300 text-black hover:border-black'}`}
                      >
                        <span>Single Delivery</span>
                        <span className="text-[9px] opacity-75 font-normal">One-time Order / Spot</span>
                      </button>
                      <button 
                        type="button" 
                        onClick={() => setB2bFrequency('weekly')}
                        className={`p-3 rounded-xl border text-xs font-bold transition-all text-center flex flex-col items-center justify-center gap-1 ${b2bFrequency === 'weekly' ? 'bg-black text-white border-black shadow-md' : 'bg-white border-gray-300 text-black hover:border-black'}`}
                      >
                        <span className={b2bFrequency === 'weekly' ? "text-yellow-300" : "text-amber-600"}>★ Weekly Plan</span>
                        <span className="text-[9px] opacity-75 font-normal">Recurring deliveries</span>
                      </button>
                    </div>
                  </div>

                  {/* Delivery Calendar (Data de entrega) */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-black flex items-center gap-1.5">
                      <Calendar size={12} className="text-[#865d39]" /> 
                      Scheduled Delivery Date (Calendar) *
                    </label>
                    <input 
                      type="date" 
                      className="w-full p-3 rounded-xl border border-gray-300 bg-white text-xs outline-none text-black font-extrabold text-black active:border-black select-all"
                      style={{ color: '#000000' }}
                      value={b2bDate}
                      onChange={e => setB2bDate(e.target.value)}
                    />
                  </div>

                  {/* Quantity section */}
                  <div className="pt-2">
                    <label className="text-[10px] font-extrabold uppercase tracking-widest text-[#865d39] block mb-3 border-b border-[#865d39]/20 pb-1">
                      📦 FROZEN CHEESE BREAD PACKAGES VOLUME (1KG / 2.2LBS PACKAGES)
                    </label>
                    
                    <div className="space-y-3">
                      {/* Item 1 */}
                      <div className="bg-white/70 p-3 rounded-2xl border border-white/30 flex items-center justify-between shadow-sm hover:shadow transition-shadow">
                        <div>
                          <h4 className="font-extrabold text-xs text-black">Cocktail Size Cheese Bread</h4>
                          <p className="text-[10px] text-gray-500 font-semibold">1kg packet • bite-sized, ideal for cafes & catering</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <button 
                            type="button"
                            onClick={() => setPqCoquetel(prev => Math.max(0, prev - 1))}
                            className="w-7 h-7 rounded-full bg-gray-200 hover:bg-gray-300 flex items-center justify-center text-black active:scale-90 transition-all font-extrabold cursor-pointer"
                          >
                            <Minus size={14} />
                          </button>
                          <span className="w-6 text-center text-xs font-black text-black">{pqCoquetel}</span>
                          <button 
                            type="button"
                            onClick={() => setPqCoquetel(prev => prev + 1)}
                            className="w-7 h-7 rounded-full flex items-center justify-center active:scale-90 hover:opacity-90 transition-all font-extrabold cursor-pointer"
                            style={{ backgroundColor: settings.primaryColor || '#865d39', color: getContrastText(settings.primaryColor || '#865d39') }}
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                      </div>

                      {/* Item 2 */}
                      <div className="bg-white/70 p-3 rounded-2xl border border-white/30 flex items-center justify-between shadow-sm hover:shadow transition-shadow">
                        <div>
                          <h4 className="font-extrabold text-xs text-black">Medium Size Cheese Bread</h4>
                          <p className="text-[10px] text-gray-500 font-semibold">1kg packet • traditional classic café snack sizing</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <button 
                            type="button"
                            onClick={() => setPqMedio(prev => Math.max(0, prev - 1))}
                            className="w-7 h-7 rounded-full bg-gray-200 hover:bg-gray-300 flex items-center justify-center text-black active:scale-90 transition-all font-extrabold cursor-pointer"
                          >
                            <Minus size={14} />
                          </button>
                          <span className="w-6 text-center text-xs font-black text-black">{pqMedio}</span>
                          <button 
                            type="button"
                            onClick={() => setPqMedio(prev => prev + 1)}
                            className="w-7 h-7 rounded-full flex items-center justify-center active:scale-90 hover:opacity-90 transition-all font-extrabold cursor-pointer"
                            style={{ backgroundColor: settings.primaryColor || '#865d39', color: getContrastText(settings.primaryColor || '#865d39') }}
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                      </div>

                      {/* Item 3 */}
                      <div className="bg-white/70 p-3 rounded-2xl border border-white/30 flex items-center justify-between shadow-sm hover:shadow transition-shadow">
                        <div>
                          <h4 className="font-extrabold text-xs text-black">Large Premium Cheese Bread</h4>
                          <p className="text-[10px] text-gray-500 font-semibold">1kg packet • gourmet display-counter large size</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <button 
                            type="button"
                            onClick={() => setPqPremium(prev => Math.max(0, prev - 1))}
                            className="w-7 h-7 rounded-full bg-gray-200 hover:bg-gray-300 flex items-center justify-center text-black active:scale-90 transition-all font-extrabold cursor-pointer"
                          >
                            <Minus size={14} />
                          </button>
                          <span className="w-6 text-center text-xs font-black text-black">{pqPremium}</span>
                          <button 
                            type="button"
                            onClick={() => setPqPremium(prev => prev + 1)}
                            className="w-7 h-7 rounded-full flex items-center justify-center active:scale-90 hover:opacity-90 transition-all font-extrabold cursor-pointer"
                            style={{ backgroundColor: settings.primaryColor || '#865d39', color: getContrastText(settings.primaryColor || '#865d39') }}
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Observation box */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-black">Custom Notes / Route Details</label>
                    <textarea 
                      placeholder="Enter details on delivery access, loading dock, recurring schedulings or special B2B requests"
                      rows={2.5}
                      className="w-full p-2.5 rounded-xl border border-gray-300 bg-white text-xs outline-none text-black font-semibold resize-none"
                      value={b2bObservation}
                      onChange={e => setB2bObservation(e.target.value)}
                    />
                  </div>
                </div>

                {/* Submission Options (Whats Only) */}
                <div className="pt-4 border-t border-gray-200/50 space-y-3">
                  <div className="text-[10px] font-extrabold text-center text-gray-500 uppercase tracking-widest">
                    Submit Wholesale Quote Request:
                  </div>
                  
                  <div className="w-full">
                    <button
                      type="button"
                      onClick={() => {
                        // Submit via WhatsApp
                        if (!b2bName.trim() || !b2bResponsibleName.trim() || !b2bPhone.trim() || !b2bAddress.trim() || !b2bDate) {
                           toast.error('Please complete all fields with an asterisk (*).');
                           return;
                        }
                        if (pqCoquetel === 0 && pqMedio === 0 && pqPremium === 0) {
                           toast.error('Select at least one package size quantity.');
                           return;
                        }
                        
                        // Construct state map and trigger submitting method
                        const formattedDateForDb = (() => {
                          const [year, month, day] = b2bDate.split('-');
                          return `${month}/${day}/${year}`;
                        })();

                        const orderItems = [];
                        if (pqCoquetel > 0) orderItems.push({ title: 'Cocktail Frozen Cheese Bread (1kg package)', quantity: pqCoquetel, price: 0, priceType: 'consult' as const });
                        if (pqMedio > 0) orderItems.push({ title: 'Medium Frozen Cheese Bread (1kg package)', quantity: pqMedio, price: 0, priceType: 'consult' as const });
                        if (pqPremium > 0) orderItems.push({ title: 'Large Premium Frozen Cheese Bread (1kg package)', quantity: pqPremium, price: 0, priceType: 'consult' as const });

                        const b2bOrderDataObj = {
                          customerName: b2bName,
                          phone: b2bPhone,
                          address: b2bAddress,
                          pickupDate: formattedDateForDb,
                          birthday: '',
                          observation: b2bObservation,
                          email: '',
                          items: orderItems,
                          total: 0,
                          createdAt: serverTimestamp(),
                          orderLanguage: 'en',
                          isB2B: true,
                          isPJ: true,
                          b2bManagerName: b2bResponsibleName,
                          b2bFrequency: b2bFrequency,
                          b2bCompanyName: b2bName,
                          b2bAddress: b2bAddress
                        };

                        try {
                          addDoc(collection(db, 'pedidos'), b2bOrderDataObj);
                          localStorage.setItem('b2b_profile_save', JSON.stringify({
                            name: b2bName,
                            manager: b2bResponsibleName,
                            phone: b2bPhone,
                            address: b2bAddress
                          }));
                          setIsReturningB2b(true);

                          // Build message
                          let msg = `*B2B CORPORATE ORDER & QUOTATION*\n`;
                          msg += `----------------------------------------\n`;
                          msg += `*Company:* ${b2bName}\n`;
                          msg += `*Manager:* ${b2bResponsibleName}\n`;
                          msg += `*Phone:* ${b2bPhone}\n`;
                          msg += `*Address:* ${b2bAddress}\n`;
                          msg += `*Frequency:* ${b2bFrequency === 'weekly' ? 'Weekly Recurring Plan' : 'One-Time Delivery Order'}\n`;
                          msg += `*Delivery Date:* ${formattedDateForDb}\n\n`;
                          msg += `*Wholesale items requested:*\n`;
                          if (pqCoquetel > 0) msg += `- Cocktail Frozen Cheese Bread: ${pqCoquetel} package(s) (1kg / 2.2lbs)\n`;
                          if (pqMedio > 0) msg += `- Medium Frozen Cheese Bread: ${pqMedio} package(s) (1kg / 2.2lbs)\n`;
                          if (pqPremium > 0) msg += `- Large Premium Frozen Cheese Bread: ${pqPremium} package(s) (1kg / 2.2lbs)\n`;
                          if (b2bObservation) msg += `\n*Notes/Specs:* ${b2bObservation}\n`;
                          msg += `----------------------------------------\n`;
                          msg += `Hello! We would like to request B2B wholesale pricing and delivery scheduling. Thank you!`;

                          const num = (settings.whatsappNumber || '').replace(/\D/g, '');
                          const sendUrl = `https://wa.me/${num}?text=${encodeURIComponent(msg)}`;
                          
                          toast.success('B2B Quote recorded! Redirecting to WhatsApp...');
                          setIsDietsModalOpen(false);

                          try {
                            const win = window.open(sendUrl, '_blank');
                            if (!win || win.closed || typeof win.closed === 'undefined') {
                              window.location.href = sendUrl;
                            }
                          } catch (e) {
                            window.location.href = sendUrl;
                          }
                        } catch (err) {
                          console.error(err);
                          toast.error('Error recording order.');
                        }
                      }}
                      className="w-full py-4 px-4 rounded-xl font-bold text-sm tracking-wider uppercase text-white bg-green-600 hover:bg-green-700 active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-md border-0"
                    >
                      <MessageCircle size={18} /> Enviar por WhatsApp
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    );
  }
}
