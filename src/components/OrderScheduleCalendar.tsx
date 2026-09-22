import React, { useState, useMemo } from 'react';
import { Order, Settings, Product, ProductSize } from '../types';
import { 
  Calendar as CalendarIcon, Clock, ChevronLeft, ChevronRight, 
  ShoppingBag, Truck, X, Printer, Search, Phone, Mail, Cake, MapPin, User,
  CheckCircle2, Package, Check, Rocket, DollarSign, CreditCard, AlertCircle,
  Building2, FileText, Sparkles, AlertTriangle, ShieldCheck, Pencil, Save,
  Plus, Minus, Trash2, Send, RotateCcw, Edit3
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { db } from '../firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { toast } from 'sonner';

interface OrderScheduleCalendarProps {
  orders: Order[];
  settings: Settings;
  products?: Product[];
  printOrder: (order: Order) => void;
  onViewInList: (order: Order) => void;
}

type ViewMode = 'weekly_grid' | 'weekly_agenda' | 'monthly';

export const OrderScheduleCalendar: React.FC<OrderScheduleCalendarProps> = ({
  orders,
  settings,
  products = [],
  printOrder,
  onViewInList
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('weekly_grid');
  const [currentDate, setCurrentDate] = useState<Date>(() => new Date());
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // States for altering scheduled date/time directly from modal
  const [isEditingSchedule, setIsEditingSchedule] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [isSavingSchedule, setIsSavingSchedule] = useState(false);

  const currencySymbol = settings.currencySymbol || '$';

  // Helper to extract initial YYYY-MM-DD date for date input
  const getInitialDateForInput = (order: Order): string => {
    if (order.scheduledDate && /^\d{4}-\d{2}-\d{2}$/.test(order.scheduledDate)) {
      return order.scheduledDate;
    }
    if (order.pickupDate) {
      const parts = order.pickupDate.split('/');
      if (parts.length === 3) {
        let [m, d, y] = parts;
        if (parseInt(m, 10) > 12) {
          [d, m, y] = parts;
        }
        return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
      }
    }
    return '';
  };

  const handleSaveSchedule = async () => {
    if (!selectedOrder) return;
    if (!rescheduleDate) {
      toast.error('Por favor, selecione uma data válida para o agendamento.');
      return;
    }

    setIsSavingSchedule(true);
    try {
      const updatedTime = (rescheduleTime || selectedOrder.scheduledTime || selectedOrder.pickupTime || '12:00 PM').trim();
      const updateData = {
        scheduledDate: rescheduleDate,
        pickupDate: rescheduleDate,
        scheduledTime: updatedTime,
        pickupTime: updatedTime
      };

      await updateDoc(doc(db, 'pedidos', selectedOrder.id), updateData);

      setSelectedOrder({
        ...selectedOrder,
        ...updateData
      });
      setIsEditingSchedule(false);
      toast.success(`Data do pedido atualizada com sucesso para ${rescheduleDate} às ${updatedTime}!`);
    } catch (error) {
      console.error('Erro ao atualizar agendamento:', error);
      toast.error('Erro ao atualizar a data do pedido. Tente novamente.');
    } finally {
      setIsSavingSchedule(false);
    }
  };

  // States for full order editing (items, custom items, taxes, final total, notes)
  const [isEditingOrder, setIsEditingOrder] = useState(false);
  const [editingItems, setEditingItems] = useState<Order['items']>([]);
  const [editingSubtotal, setEditingSubtotal] = useState<number>(0);
  const [editingTaxEnabled, setEditingTaxEnabled] = useState<boolean>(true);
  const [editingTaxAmount, setEditingTaxAmount] = useState<number>(0);
  const [editingTotal, setEditingTotal] = useState<number>(0);
  const [editingObservation, setEditingObservation] = useState<string>('');
  const [isSavingOrder, setIsSavingOrder] = useState(false);

  // States for adding an item
  const [addItemMode, setAddItemMode] = useState<'catalog' | 'custom'>('catalog');
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [selectedProductSizeId, setSelectedProductSizeId] = useState<string>('');
  const [addItemQuantity, setAddItemQuantity] = useState<number>(1);
  const [addItemCustomTitle, setAddItemCustomTitle] = useState<string>('');
  const [addItemCustomPrice, setAddItemCustomPrice] = useState<string>('');

  const recalculateFromItems = (items: Order['items'], applyTax: boolean, manualTotal?: number) => {
    const sub = items.reduce((acc, it) => acc + ((it.price || 0) * (it.quantity || 1)), 0);
    const tax = applyTax ? Math.round(sub * 0.0825 * 100) / 100 : 0;
    setEditingItems(items);
    setEditingSubtotal(sub);
    setEditingTaxAmount(tax);
    if (manualTotal !== undefined) {
      setEditingTotal(manualTotal);
    } else {
      setEditingTotal(Math.round((sub + tax) * 100) / 100);
    }
  };

  const startEditingOrder = () => {
    if (!selectedOrder) return;
    const itemsCopy: Order['items'] = JSON.parse(JSON.stringify(selectedOrder.items || []));
    const sub = itemsCopy.reduce((acc: number, it: any) => acc + ((it.price || 0) * (it.quantity || 1)), 0);
    const hasTax = typeof selectedOrder.taxAmount === 'number' && selectedOrder.taxAmount > 0;
    const taxAmt = hasTax 
      ? selectedOrder.taxAmount! 
      : (selectedOrder.taxRate ? Math.round(sub * ((selectedOrder.taxRate || 8.25) / 100) * 100) / 100 : Math.round(sub * 0.0825 * 100) / 100);
    
    setEditingItems(itemsCopy);
    setEditingSubtotal(sub);
    setEditingTaxEnabled(hasTax);
    setEditingTaxAmount(taxAmt);
    setEditingTotal(selectedOrder.total);
    setEditingObservation(selectedOrder.observation || '');
    
    // Reset add item form
    setAddItemMode('catalog');
    setSelectedProductId('');
    setSelectedProductSizeId('');
    setAddItemQuantity(1);
    setAddItemCustomTitle('');
    setAddItemCustomPrice('');

    setIsEditingOrder(true);
  };

  const handleUpdateItemQuantity = (index: number, newQty: number) => {
    if (newQty < 1) return;
    const updated = [...editingItems];
    updated[index] = { ...updated[index], quantity: newQty };
    recalculateFromItems(updated, editingTaxEnabled);
  };

  const handleUpdateItemPrice = (index: number, newPrice: number) => {
    const updated = [...editingItems];
    updated[index] = { ...updated[index], price: Math.max(0, newPrice) };
    recalculateFromItems(updated, editingTaxEnabled);
  };

  const handleRemoveItem = (index: number) => {
    const updated = editingItems.filter((_, idx) => idx !== index);
    recalculateFromItems(updated, editingTaxEnabled);
  };

  const handleToggleTax = (checked: boolean) => {
    setEditingTaxEnabled(checked);
    recalculateFromItems(editingItems, checked);
  };

  const handleResetTotalToCalculated = () => {
    const calculated = Math.round((editingSubtotal + (editingTaxEnabled ? editingTaxAmount : 0)) * 100) / 100;
    setEditingTotal(calculated);
    toast.info('Total recalculado com base nos itens e impostos.');
  };

  const handleAddItemToOrder = () => {
    if (addItemMode === 'catalog') {
      if (!selectedProductId) {
        toast.error('Por favor, selecione um produto da lista.');
        return;
      }
      const prod = products.find(p => p.id === selectedProductId);
      if (!prod) return;

      let sizeObj: ProductSize | undefined = undefined;
      let price = prod.price || 0;
      if (prod.hasSizes && prod.sizes && prod.sizes.length > 0) {
        sizeObj = prod.sizes.find(s => s.id === selectedProductSizeId) || prod.sizes[0];
        price = sizeObj.price || prod.price || 0;
      }

      const newItem: Order['items'][0] = {
        title: prod.title,
        quantity: Math.max(1, addItemQuantity),
        price: price,
        priceType: 'fixed',
        selectedSize: sizeObj
      };

      const updated = [...editingItems, newItem];
      recalculateFromItems(updated, editingTaxEnabled);
      setSelectedProductId('');
      setSelectedProductSizeId('');
      setAddItemQuantity(1);
      toast.success(`"${prod.title}" adicionado aos itens do pedido!`);
    } else {
      if (!addItemCustomTitle.trim()) {
        toast.error('Informe o nome ou descrição do item.');
        return;
      }
      const priceNum = parseFloat(addItemCustomPrice.replace(',', '.')) || 0;
      const newItem: Order['items'][0] = {
        title: addItemCustomTitle.trim(),
        quantity: Math.max(1, addItemQuantity),
        price: priceNum,
        priceType: 'fixed'
      };

      const updated = [...editingItems, newItem];
      recalculateFromItems(updated, editingTaxEnabled);
      setAddItemCustomTitle('');
      setAddItemCustomPrice('');
      setAddItemQuantity(1);
      toast.success(`"${newItem.title}" adicionado aos itens do pedido!`);
    }
  };

  const handleSaveEditedOrder = async () => {
    if (!selectedOrder) return;
    if (editingItems.length === 0) {
      toast.error('O pedido precisa conter pelo menos um item.');
      return;
    }

    setIsSavingOrder(true);
    try {
      const updateData = {
        items: editingItems,
        subtotal: editingSubtotal,
        taxAmount: editingTaxEnabled ? editingTaxAmount : 0,
        taxRate: editingTaxEnabled ? 8.25 : 0,
        total: editingTotal,
        observation: editingObservation
      };

      await updateDoc(doc(db, 'pedidos', selectedOrder.id), updateData);

      const updatedOrder: Order = {
        ...selectedOrder,
        ...updateData
      };

      setSelectedOrder(updatedOrder);
      setIsEditingOrder(false);
      toast.success('Pedido e valores atualizados com sucesso no sistema!');
    } catch (err) {
      console.error('Erro ao atualizar pedido:', err);
      toast.error('Erro ao salvar alterações no pedido. Tente novamente.');
    } finally {
      setIsSavingOrder(false);
    }
  };

  const handleSendToCustomerWhatsApp = (order: Order) => {
    const rawPhone = (order.phone || '').replace(/\D/g, '');
    if (!rawPhone) {
      toast.error('Este pedido não possui telefone/WhatsApp cadastrado.');
      return;
    }

    const countryCode = settings.whatsappCountryCode?.replace(/\D/g, '') || (rawPhone.length === 10 ? '1' : '55');
    let targetPhone = rawPhone;
    
    if (!targetPhone.startsWith(countryCode)) {
      if (rawPhone.length === 10) {
        targetPhone = `1${rawPhone}`;
      } else if (rawPhone.length === 11 && !rawPhone.startsWith('55') && countryCode === '55') {
        targetPhone = `55${rawPhone}`;
      } else {
        targetPhone = `${countryCode}${rawPhone}`;
      }
    }

    const orderCode = order.id ? order.id.slice(-6).toUpperCase() : '---';
    const isEn = settings.language === 'en';

    let msg = `*${isEn ? 'ORDER UPDATE' : 'ATUALIZAÇÃO DO PEDIDO'} #${orderCode} - ${settings.brandName || settings.slug}*\n\n`;
    msg += `Olá, *${order.customerName}*! Seu pedido foi atualizado:\n\n`;
    
    if (order.scheduledDate || order.pickupDate) {
      msg += `📅 *${isEn ? 'Scheduled Date' : 'Data Agendada'}:* ${order.scheduledDate || order.pickupDate}\n`;
    }
    if (order.scheduledTime || order.pickupTime) {
      msg += `⏰ *${isEn ? 'Scheduled Time' : 'Horário Agendado'}:* ${order.scheduledTime || order.pickupTime}\n`;
    }
    msg += `📦 *${isEn ? 'Delivery Type' : 'Modalidade'}:* ${order.deliveryType === 'delivery' ? (isEn ? 'DELIVERY (Address)' : '🚚 ENTREGA NO ENDEREÇO') : (isEn ? 'PICK UP (Store)' : '🛍️ RETIRADA NO LOCAL')}\n`;

    if (order.street || order.address) {
      msg += `📍 *${isEn ? 'Address' : 'Endereço'}:* ${order.street ? `${order.street}, nº ${order.number || 'S/N'}${order.city ? ` - ${order.city}` : ''}${order.zipCode ? ` (Zip: ${order.zipCode})` : ''}` : order.address}\n`;
    }

    msg += `\n*--- ${isEn ? 'ORDERED ITEMS' : 'ITENS DO PEDIDO'} ---*\n`;
    order.items?.forEach(item => {
      const sizeStr = item.selectedSize ? ` (${item.selectedSize.name})` : '';
      msg += `• ${item.quantity}x ${item.title}${sizeStr} - ${currencySymbol}${((item.price || 0) * (item.quantity || 1)).toFixed(2)}\n`;
      if (item.cakeOptions) {
        const c = item.cakeOptions;
        if (c.fillings?.length) msg += `   ↳ Recheios: ${c.fillings.join(', ')}\n`;
        if (c.dough) msg += `   ↳ Massa: ${c.dough}\n`;
        if (c.topping) msg += `   ↳ Cobertura: ${c.topping}\n`;
        if (c.topper) msg += `   ↳ Topper: ${c.topper}\n`;
      }
      if (item.sandwichOptions?.fillings?.length) {
        msg += `   ↳ Recheios: ${item.sandwichOptions.fillings.join(' • ')}\n`;
      }
      if (item.mealOptions) {
        if (item.mealOptions.removals?.length) msg += `   ↳ Sem: ${item.mealOptions.removals.join(', ')}\n`;
        if (item.mealOptions.sides?.length) msg += `   ↳ Acompanhamentos: ${item.mealOptions.sides.map(s => s.name).join(', ')}\n`;
      }
    });

    const subtotal = order.subtotal ?? order.total;
    msg += `\n*Subtotal:* ${currencySymbol}${subtotal.toFixed(2)}\n`;
    if (typeof order.taxAmount === 'number' && order.taxAmount > 0) {
      msg += `*Sales Tax (${order.taxRate || 8.25}%):* ${currencySymbol}${order.taxAmount.toFixed(2)}\n`;
    }
    msg += `*TOTAL FINAL:* ${currencySymbol}${order.total.toFixed(2)}\n\n`;

    if (order.observation) {
      msg += `📝 *${isEn ? 'Notes' : 'Observações'}:* ${order.observation}\n\n`;
    }

    msg += `${isEn ? 'Thank you! Please contact us if you need any adjustments.' : 'Qualquer dúvida estamos à sua inteira disposição! Muito obrigado(a)!'}`;

    const encoded = encodeURIComponent(msg);
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const url = isIOS 
      ? `https://api.whatsapp.com/send?phone=${targetPhone}&text=${encoded}`
      : `https://wa.me/${targetPhone}?text=${encoded}`;

    window.open(url, '_blank');
    toast.success('Abrindo WhatsApp do cliente...');
  };

  // Helper to extract clean Date (00:00:00) from an Order
  const getOrderDate = (order: Order): Date | null => {
    if (order.scheduledDate) {
      const parts = order.scheduledDate.split('-');
      if (parts.length === 3) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10);
        const d = parseInt(parts[2], 10);
        if (y && m && d) return new Date(y, m - 1, d, 0, 0, 0, 0);
      }
    }

    if (order.pickupDate) {
      const parts = order.pickupDate.split('/');
      if (parts.length === 3) {
        let m = parseInt(parts[0], 10);
        let d = parseInt(parts[1], 10);
        let y = parseInt(parts[2], 10);
        if (m > 12) {
          d = parseInt(parts[0], 10);
          m = parseInt(parts[1], 10);
        }
        if (m && d && y) return new Date(y, m - 1, d, 0, 0, 0, 0);
      }
    }

    if (order.createdAt?.toDate) {
      const d = order.createdAt.toDate();
      return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
    }

    return null;
  };

  // Helper to normalize scheduled time to hour slot (e.g., "06:00 AM", "12:00 PM")
  const getOrderHourSlot = (order: Order): string => {
    const rawTime = (order.scheduledTime || '').trim().toUpperCase();
    if (!rawTime) return '12:00 PM';

    // Matches formats like "06:00 AM", "6:00 AM", "06:30 PM", "14:00"
    const match12 = rawTime.match(/(\d{1,2}):?(\d{2})?\s*(AM|PM)/i);
    if (match12) {
      let h = parseInt(match12[1], 10);
      const period = match12[3].toUpperCase();
      if (h === 0) h = 12;
      const formattedH = String(h).padStart(2, '0');
      return `${formattedH}:00 ${period}`;
    }

    const match24 = rawTime.match(/(\d{1,2}):(\d{2})/);
    if (match24) {
      let h24 = parseInt(match24[1], 10);
      const period = h24 >= 12 ? 'PM' : 'AM';
      let h12 = h24 % 12;
      if (h12 === 0) h12 = 12;
      return `${String(h12).padStart(2, '0')}:00 ${period}`;
    }

    return '12:00 PM';
  };

  // Compute Week start (Sunday) and end (Saturday)
  const weekDays = useMemo(() => {
    const start = new Date(currentDate);
    const day = start.getDay();
    start.setDate(start.getDate() - day);
    start.setHours(0, 0, 0, 0);

    const days: Date[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      days.push(d);
    }
    return days;
  }, [currentDate]);

  // Compute Month days
  const monthDays = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const firstDay = new Date(year, month, 1);
    const startDay = firstDay.getDay(); // 0 for Sun

    const startDate = new Date(firstDay);
    startDate.setDate(startDate.getDate() - startDay);

    const days: Date[] = [];
    for (let i = 0; i < 35; i++) {
      const d = new Date(startDate);
      d.setDate(startDate.getDate() + i);
      days.push(d);
    }
    return days;
  }, [currentDate]);

  // Time Slots for Weekly Grid (06:00 AM to 10:00 PM)
  const timeSlots = useMemo(() => {
    const slots: string[] = [];
    // AM slots
    for (let i = 6; i <= 11; i++) {
      slots.push(`${String(i).padStart(2, '0')}:00 AM`);
    }
    // PM slots
    slots.push('12:00 PM');
    for (let i = 1; i <= 10; i++) {
      slots.push(`${String(i).padStart(2, '0')}:00 PM`);
    }
    return slots;
  }, []);

  // Filter orders in current period
  const ordersInCurrentPeriod = useMemo(() => {
    if (viewMode === 'monthly') {
      const year = currentDate.getFullYear();
      const month = currentDate.getMonth();
      return orders.filter(o => {
        const d = getOrderDate(o);
        if (!d) return false;
        return d.getFullYear() === year && d.getMonth() === month;
      });
    } else {
      const start = weekDays[0];
      const end = new Date(weekDays[6]);
      end.setHours(23, 59, 59, 999);

      return orders.filter(o => {
        const d = getOrderDate(o);
        if (!d) return false;
        return d >= start && d <= end;
      });
    }
  }, [orders, viewMode, weekDays, currentDate]);

  // Navigation handlers
  const handlePrev = () => {
    const next = new Date(currentDate);
    if (viewMode === 'monthly') {
      next.setMonth(next.getMonth() - 1);
    } else {
      next.setDate(next.getDate() - 7);
    }
    setCurrentDate(next);
  };

  const handleNext = () => {
    const next = new Date(currentDate);
    if (viewMode === 'monthly') {
      next.setMonth(next.getMonth() + 1);
    } else {
      next.setDate(next.getDate() + 7);
    }
    setCurrentDate(next);
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  // Format header period title
  const periodTitle = useMemo(() => {
    const monthNames = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];

    if (viewMode === 'monthly') {
      return `Mês de ${monthNames[currentDate.getMonth()]} de ${currentDate.getFullYear()}`;
    }

    const start = weekDays[0];
    const end = weekDays[6];
    if (start.getMonth() === end.getMonth()) {
      return `Semana de ${start.getDate()} a ${end.getDate()} de ${monthNames[start.getMonth()]} de ${start.getFullYear()}`;
    } else {
      return `Semana de ${start.getDate()} de ${monthNames[start.getMonth()]} a ${end.getDate()} de ${monthNames[end.getMonth()]} de ${end.getFullYear()}`;
    }
  }, [viewMode, currentDate, weekDays]);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const dayLabels = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];

  return (
    <div className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden space-y-4 p-5 md:p-6 mb-8">
      {/* Top Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-gray-100 pb-5">
        <div className="flex items-center gap-3">
          <div 
            className="w-12 h-12 rounded-2xl flex items-center justify-center shadow-inner"
            style={{ 
              backgroundColor: `${settings.primaryColor || '#865d39'}15`,
              color: settings.primaryColor || '#865d39'
            }}
          >
            <CalendarIcon size={24} />
          </div>
          <div>
            <h3 className="text-xl font-bold text-gray-900 tracking-tight">
              Cronograma de Entregas & Retiradas
            </h3>
            <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
              VISUALIZAÇÃO DINÂMICA DOS PEDIDOS AGENDADOS
            </p>
          </div>
        </div>

        {/* View Mode & Nav Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex bg-gray-100 p-1 rounded-2xl border border-gray-200 text-xs font-bold">
            <button
              onClick={() => setViewMode('weekly_grid')}
              className={cn(
                "px-3.5 py-1.5 rounded-xl transition-all",
                viewMode === 'weekly_grid' 
                  ? "bg-white text-gray-900 shadow-sm" 
                  : "text-gray-500 hover:text-gray-900"
              )}
            >
              Semana (7 Colunas)
            </button>
            <button
              onClick={() => setViewMode('weekly_agenda')}
              className={cn(
                "px-3.5 py-1.5 rounded-xl transition-all",
                viewMode === 'weekly_agenda' 
                  ? "bg-white text-gray-900 shadow-sm" 
                  : "text-gray-500 hover:text-gray-900"
              )}
            >
              Lista Detalhada
            </button>
            <button
              onClick={() => setViewMode('monthly')}
              className={cn(
                "px-3.5 py-1.5 rounded-xl transition-all",
                viewMode === 'monthly' 
                  ? "bg-white text-gray-900 shadow-sm" 
                  : "text-gray-500 hover:text-gray-900"
              )}
            >
              Mensal
            </button>
          </div>

          {/* Prev / Today / Next Buttons */}
          <div className="inline-flex items-center gap-1 bg-white border border-gray-200 rounded-2xl p-1 shadow-sm">
            <button 
              onClick={handlePrev}
              className="p-1.5 text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
              title="Anterior"
            >
              <ChevronLeft size={18} />
            </button>
            <button 
              onClick={handleToday}
              className="px-3 py-1 text-xs font-bold text-gray-700 hover:bg-gray-100 rounded-xl transition-colors"
            >
              Hoje
            </button>
            <button 
              onClick={handleNext}
              className="p-1.5 text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
              title="Próximo"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </div>

      {/* Period Subtitle & Count Badge */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
        <h4 className="text-base font-bold text-gray-800">
          {periodTitle}
        </h4>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-xs font-black uppercase tracking-wide border border-blue-100 w-fit">
          <span className="w-2 h-2 rounded-full bg-blue-600"></span>
          {ordersInCurrentPeriod.length} {ordersInCurrentPeriod.length === 1 ? 'pedido no período' : 'pedidos no período'}
        </span>
      </div>

      {/* 1. SEMANA (7 COLUNAS) - Inspirado na grade do Mensal, otimizado para múltiplos pedidos por dia */}
      {viewMode === 'weekly_grid' && (
        <div className="border border-gray-200 rounded-2xl overflow-hidden bg-white shadow-sm">
          <div className="overflow-x-auto">
            <div className="min-w-[960px]">
              {/* 7-Day Header Row */}
              <div className="grid grid-cols-7 border-b border-gray-200 bg-gray-100/90 text-center">
                {weekDays.map((date, idx) => {
                  const isTodayDate = date.getTime() === today.getTime();
                  const dayNum = String(date.getDate()).padStart(2, '0');
                  const monthNum = String(date.getMonth() + 1).padStart(2, '0');

                  const dayOrders = orders.filter(o => {
                    const oDate = getOrderDate(o);
                    return oDate && oDate.getTime() === date.getTime();
                  });

                  return (
                    <div 
                      key={idx} 
                      className={cn(
                        "p-3 border-r last:border-r-0 border-gray-200 flex flex-col items-center justify-center gap-1.5",
                        isTodayDate ? "bg-blue-50/80 border-b-2 border-b-blue-600" : ""
                      )}
                    >
                      <span className="text-[11px] font-black uppercase tracking-wider text-gray-600">
                        {dayLabels[idx]}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className={cn(
                          "text-xs font-bold px-2 py-0.5 rounded-full transition-all",
                          isTodayDate 
                            ? "bg-blue-600 text-white shadow-sm font-black" 
                            : "bg-white/80 border border-gray-200 text-gray-800"
                        )}>
                          {dayNum}/{monthNum}
                        </span>
                        {isTodayDate && (
                          <span className="text-[10px] font-black text-blue-600 uppercase">
                            Hoje
                          </span>
                        )}
                      </div>
                      <span className={cn(
                        "text-[10px] font-bold px-1.5 py-0.5 rounded-full",
                        dayOrders.length > 0 
                          ? (isTodayDate ? "bg-blue-100 text-blue-800" : "bg-gray-200/80 text-gray-700")
                          : "text-gray-400"
                      )}>
                        {dayOrders.length} {dayOrders.length === 1 ? 'pedido' : 'pedidos'}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* 7 Columns Body */}
              <div className="grid grid-cols-7 divide-x divide-gray-200 min-h-[480px] bg-gray-50/30">
                {weekDays.map((date, idx) => {
                  const isTodayDate = date.getTime() === today.getTime();

                  const dayOrders = orders.filter(o => {
                    const oDate = getOrderDate(o);
                    return oDate && oDate.getTime() === date.getTime();
                  }).sort((a, b) => {
                    const timeA = a.scheduledTime || a.pickupTime || '';
                    const timeB = b.scheduledTime || b.pickupTime || '';
                    return timeA.localeCompare(timeB);
                  });

                  return (
                    <div 
                      key={idx}
                      className={cn(
                        "p-2 flex flex-col gap-2 relative transition-colors",
                        isTodayDate ? "bg-blue-50/20" : ""
                      )}
                    >
                      {dayOrders.length === 0 ? (
                        <div className="flex-1 flex flex-col items-center justify-center text-center p-3 text-gray-300">
                          <Clock size={20} className="mb-1 opacity-40" />
                          <p className="text-[11px] font-medium">Sem pedidos</p>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {dayOrders.map(order => {
                            const isDelivery = order.deliveryType === 'delivery';
                            const isCorporate = !!(order.isB2B || order.isPJ);
                            const customerLabel = isCorporate 
                              ? (order.b2bCompanyName || order.customerName)
                              : order.customerName;

                            return (
                              <button
                                key={order.id}
                                onClick={() => setSelectedOrder(order)}
                                className={cn(
                                  "text-left w-full p-2.5 rounded-xl border shadow-sm hover:shadow-md hover:scale-[1.02] transition-all cursor-pointer space-y-1.5 relative group",
                                  order.isDelivered
                                    ? "bg-emerald-50/95 border-emerald-300 ring-1 ring-emerald-400 text-emerald-950"
                                    : (order.isValidatedForProduction 
                                        ? "bg-blue-50/70 border-blue-300 hover:border-blue-500 text-gray-900" 
                                        : "bg-white border-gray-200 hover:border-blue-400 text-gray-900")
                                )}
                              >
                                {/* Top Badges & Scheduled Time */}
                                <div className="flex items-center justify-between gap-1 flex-wrap">
                                  <div className="flex items-center gap-1 flex-wrap">
                                    <span className={cn(
                                      "text-[9px] font-black uppercase px-1.5 py-0.5 rounded-md flex items-center gap-0.5",
                                      order.isDelivered
                                        ? "bg-emerald-600 text-white"
                                        : (isDelivery ? "bg-amber-100 text-amber-800" : "bg-blue-100 text-blue-800")
                                    )}>
                                      {order.isDelivered ? <CheckCircle2 size={10} /> : (isDelivery ? <Truck size={10} /> : <ShoppingBag size={10} />)}
                                      {order.isDelivered ? 'Entregue' : (isDelivery ? 'Delivery' : 'Retirada')}
                                    </span>
                                    {order.isValidatedForProduction && !order.isDelivered && (
                                      <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-md bg-blue-600 text-white flex items-center gap-0.5 shadow-sm">
                                        <Rocket size={9} /> Produção
                                      </span>
                                    )}
                                  </div>
                                  <span className={cn(
                                    "text-[10px] font-bold flex items-center gap-0.5 whitespace-nowrap",
                                    order.isDelivered ? "text-emerald-800 font-black" : "text-gray-600"
                                  )}>
                                    <Clock size={10} className={order.isDelivered ? "text-emerald-600" : "text-gray-400"} />
                                    {order.scheduledTime || order.pickupTime || '12:00 PM'}
                                  </span>
                                </div>

                                {/* Customer / Company Name */}
                                <div className={cn(
                                  "font-bold text-xs truncate transition-colors",
                                  order.isDelivered ? "text-emerald-950 font-black" : "text-gray-900 group-hover:text-blue-600"
                                )}>
                                  {customerLabel}
                                </div>

                                {/* Items Summary */}
                                <div className="text-[10px] text-gray-500 line-clamp-2 leading-tight">
                                  {order.items?.map(it => `${it.quantity}x ${it.title}`).join(', ')}
                                </div>

                                {/* Status Mini Tags & Total */}
                                <div className={cn(
                                  "flex items-center justify-between pt-1 border-t text-[11px] gap-1",
                                  order.isDelivered ? "border-emerald-200" : "border-gray-100"
                                )}>
                                  <div className="flex items-center gap-1 truncate">
                                    {order.paymentStatus === 'paid' ? (
                                      <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-green-100 text-green-800">
                                        ✅ Pago
                                      </span>
                                    ) : order.paymentStatus === 'half' ? (
                                      <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-amber-100 text-amber-800">
                                        🟡 50%
                                      </span>
                                    ) : (
                                      <span className="text-[9px] font-bold px-1 py-0.2 rounded bg-gray-100 text-gray-500">
                                        🔴 Não Pago
                                      </span>
                                    )}
                                  </div>
                                  <span className={cn("font-black whitespace-nowrap", order.isDelivered ? "text-emerald-950" : "text-gray-900")}>
                                    {currencySymbol} {order.total.toFixed(2)}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. AGENDA SEMANAL (Weekly List / Agenda) */}
      {viewMode === 'weekly_agenda' && (
        <div className="space-y-4">
          {weekDays.map((date, idx) => {
            const isTodayDate = date.getTime() === today.getTime();
            const dayNum = String(date.getDate()).padStart(2, '0');
            const monthNum = String(date.getMonth() + 1).padStart(2, '0');

            const dayOrders = orders.filter(o => {
              const oDate = getOrderDate(o);
              return oDate && oDate.getTime() === date.getTime();
            });

            return (
              <div 
                key={idx} 
                className={cn(
                  "border rounded-2xl p-4 transition-all",
                  isTodayDate ? "border-blue-400 bg-blue-50/30 shadow-sm" : "border-gray-200 bg-white"
                )}
              >
                <div className="flex items-center justify-between border-b border-gray-100 pb-3 mb-3">
                  <div className="flex items-center gap-2.5">
                    <span className={cn(
                      "px-2.5 py-1 rounded-xl text-xs font-black uppercase",
                      isTodayDate ? "bg-blue-600 text-white shadow-sm" : "bg-gray-100 text-gray-700"
                    )}>
                      {dayLabels[idx]} - {dayNum}/{monthNum}
                    </span>
                    {isTodayDate && (
                      <span className="text-xs font-black text-blue-600 uppercase tracking-wider">
                        • Hoje
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-bold text-gray-400">
                    {dayOrders.length} {dayOrders.length === 1 ? 'pedido' : 'pedidos'}
                  </span>
                </div>

                {dayOrders.length === 0 ? (
                  <p className="text-xs text-gray-400 py-2 italic">
                    Nenhum pedido agendado para este dia.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {dayOrders.map(order => {
                      const isDelivery = order.deliveryType === 'delivery';
                      const isCorporate = !!(order.isB2B || order.isPJ);
                      const customerLabel = isCorporate 
                        ? (order.b2bCompanyName || order.customerName)
                        : order.customerName;

                      return (
                        <div
                          key={order.id}
                          onClick={() => setSelectedOrder(order)}
                          className={cn(
                            "p-3.5 rounded-xl border shadow-sm hover:shadow transition-all cursor-pointer space-y-2 group",
                            order.isDelivered
                              ? "bg-emerald-50/90 border-emerald-300 ring-1 ring-emerald-400"
                              : (order.isValidatedForProduction 
                                  ? "bg-blue-50/70 border-blue-300 hover:border-blue-500" 
                                  : "bg-white border-gray-200 hover:border-gray-400")
                          )}
                        >
                          <div className="flex items-center justify-between gap-1 flex-wrap">
                            <div className="flex items-center gap-1">
                              <span className={cn(
                                "text-[10px] font-black uppercase px-2 py-0.5 rounded-full flex items-center gap-1",
                                order.isDelivered
                                  ? "bg-emerald-600 text-white"
                                  : (isDelivery ? "bg-amber-100 text-amber-800" : "bg-blue-100 text-blue-800")
                              )}>
                                {order.isDelivered ? <CheckCircle2 size={12} /> : (isDelivery ? <Truck size={12} /> : <ShoppingBag size={12} />)}
                                {order.isDelivered ? 'Entregue' : (isDelivery ? 'Delivery' : 'Pickup')}
                              </span>
                              {order.isValidatedForProduction && !order.isDelivered && (
                                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-blue-600 text-white flex items-center gap-1 shadow-sm">
                                  <Rocket size={11} /> Produção
                                </span>
                              )}
                            </div>
                            <span className={cn(
                              "text-xs font-bold flex items-center gap-1 whitespace-nowrap",
                              order.isDelivered ? "text-emerald-800 font-black" : "text-gray-700"
                            )}>
                              <Clock size={12} className={order.isDelivered ? "text-emerald-600" : "text-gray-400"} />
                              {order.scheduledTime || '12:00 PM'}
                            </span>
                          </div>

                          <div className={cn(
                            "font-bold text-sm transition-colors truncate",
                            order.isDelivered ? "text-emerald-950 font-black" : "text-gray-900 group-hover:text-blue-600"
                          )}>
                            {customerLabel}
                          </div>

                          <div className="text-xs text-gray-500 truncate">
                            {order.items?.map(it => `${it.quantity}x ${it.title}`).join(', ')}
                          </div>

                          <div className={cn(
                            "flex items-center justify-between pt-1 border-t text-xs",
                            order.isDelivered ? "border-emerald-200" : "border-gray-100"
                          )}>
                            <div className="flex items-center gap-1.5 truncate">
                              {order.paymentStatus === 'paid' ? (
                                <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-green-100 text-green-800">
                                  ✅ Pago
                                </span>
                              ) : order.paymentStatus === 'half' ? (
                                <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                                  🟡 50% Sinal
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-gray-100 text-gray-500">
                                  🔴 Não Pago
                                </span>
                              )}
                            </div>
                            <span className={cn("font-black whitespace-nowrap", order.isDelivered ? "text-emerald-950" : "text-gray-900")}>
                              {currencySymbol} {order.total.toFixed(2)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* 3. MENSAL (Monthly Grid) */}
      {viewMode === 'monthly' && (
        <div className="border border-gray-200 rounded-2xl overflow-hidden bg-white shadow-sm">
          {/* Day Headers */}
          <div className="grid grid-cols-7 border-b border-gray-200 bg-gray-100 text-center text-xs font-bold text-gray-600 py-2.5">
            {dayLabels.map(d => <div key={d}>{d}</div>)}
          </div>

          {/* Month Day Cells */}
          <div className="grid grid-cols-7 divide-x divide-y divide-gray-200">
            {monthDays.map((date, idx) => {
              const isCurrentMonth = date.getMonth() === currentDate.getMonth();
              const isTodayDate = date.getTime() === today.getTime();

              const dayOrders = orders.filter(o => {
                const oDate = getOrderDate(o);
                return oDate && oDate.getTime() === date.getTime();
              });

              return (
                <div 
                  key={idx} 
                  className={cn(
                    "min-h-[105px] p-1.5 flex flex-col gap-1 transition-colors",
                    !isCurrentMonth ? "bg-gray-50/50 opacity-40" : "bg-white",
                    isTodayDate ? "bg-blue-50/30 ring-1 ring-inset ring-blue-300" : ""
                  )}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className={cn(
                      "text-xs font-bold px-1.5 py-0.5 rounded-full",
                      isTodayDate ? "bg-blue-600 text-white font-black" : "text-gray-700"
                    )}>
                      {date.getDate()}
                    </span>
                    {dayOrders.length > 0 && (
                      <span className="text-[10px] font-bold text-gray-400">
                        {dayOrders.length}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1 overflow-y-auto max-h-[85px]">
                    {dayOrders.map(order => {
                      const isDelivery = order.deliveryType === 'delivery';
                      const customerLabel = (order.isB2B || order.isPJ)
                        ? (order.b2bCompanyName || order.customerName)
                        : order.customerName;

                      return (
                        <button
                          key={order.id}
                          onClick={() => setSelectedOrder(order)}
                          className={cn(
                            "w-full text-left p-1 rounded text-[10px] font-bold truncate flex items-center justify-between gap-1 border transition-all cursor-pointer",
                            order.isDelivered
                              ? "bg-emerald-600 text-white border-emerald-700 shadow-sm"
                              : (order.isValidatedForProduction
                                  ? "bg-blue-100 text-blue-900 border-blue-300 hover:bg-blue-200"
                                  : (isDelivery 
                                      ? "bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100" 
                                      : "bg-blue-50 text-blue-900 border-blue-200 hover:bg-blue-100"))
                          )}
                          title={`${customerLabel} - ${order.isDelivered ? '[ENTREGUE] ' : ''}${order.isValidatedForProduction ? '[PRODUÇÃO] ' : ''}${order.scheduledTime || ''} - ${currencySymbol}${order.total.toFixed(2)}`}
                        >
                          <span className="truncate flex items-center gap-0.5">
                            {order.isDelivered && <Check size={10} className="shrink-0 stroke-[3]" />}
                            {order.isValidatedForProduction && !order.isDelivered && <Rocket size={10} className="shrink-0 text-blue-700" />}
                            {customerLabel}
                          </span>
                          <span className="text-[9px] opacity-90 font-mono whitespace-nowrap">
                            {currencySymbol}{order.total.toFixed(0)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* POPUP MODAL COMPLETO DE DETALHES DO AGENDAMENTO */}
      <AnimatePresence>
        {selectedOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="bg-white rounded-3xl w-full max-w-3xl shadow-2xl overflow-hidden border border-gray-200 flex flex-col max-h-[92vh]"
            >
              {/* Modal Header */}
              <div className="p-5 sm:p-6 border-b border-gray-100 flex items-start justify-between bg-gradient-to-r from-gray-50 to-white">
                <div className="space-y-1.5 pr-4">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-black uppercase tracking-widest text-gray-400">
                      DETALHES DO PEDIDO
                    </span>
                    <span className="text-xs font-mono font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-md">
                      #{selectedOrder.id ? selectedOrder.id.slice(-6).toUpperCase() : '---'}
                    </span>
                    {(selectedOrder.isB2B || selectedOrder.isPJ) && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-indigo-100 text-indigo-800 flex items-center gap-1">
                        <Building2 size={11} /> Pedido B2B / Corporativo
                      </span>
                    )}
                  </div>
                  <h3 className="text-xl sm:text-2xl font-serif font-black text-gray-900 leading-tight">
                    {(selectedOrder.isB2B || selectedOrder.isPJ)
                      ? (selectedOrder.b2bCompanyName || selectedOrder.customerName)
                      : selectedOrder.customerName
                    }
                  </h3>
                  <p className="text-xs text-gray-500 flex items-center gap-1">
                    <CalendarIcon size={12} className="text-gray-400" />
                    Criado em: {selectedOrder.createdAt?.toDate ? selectedOrder.createdAt.toDate().toLocaleString('pt-BR') : 'Data não informada'}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setSelectedOrder(null);
                    setIsEditingSchedule(false);
                  }}
                  className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-200 rounded-full transition-colors cursor-pointer shrink-0"
                >
                  <X size={22} />
                </button>
              </div>

              {/* Modal Scrollable Body */}
              <div className="p-5 sm:p-6 overflow-y-auto space-y-6">

                {/* PAINEL DE CONTROLE DE STATUS (EM TEMPO REAL) */}
                <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-3.5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <ShieldCheck size={14} className="text-slate-600" />
                      GERENCIAMENTO DE STATUS EM TEMPO REAL
                    </span>
                    <span className="text-[10px] font-bold text-slate-400">
                      Clique nos botões para alterar
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {/* 1. Status do Pagamento */}
                    <div className="p-3 bg-white rounded-xl border border-gray-200 flex flex-col justify-between gap-2 shadow-xs">
                      <div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 block mb-1">
                          STATUS PAGAMENTO
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className={cn(
                            "px-2 py-0.5 rounded-md text-xs font-black uppercase inline-flex items-center gap-1",
                            selectedOrder.paymentStatus === 'paid'
                              ? "bg-green-100 text-green-800"
                              : selectedOrder.paymentStatus === 'half'
                              ? "bg-amber-100 text-amber-800"
                              : "bg-red-100 text-red-800"
                          )}>
                            {selectedOrder.paymentStatus === 'paid' ? '✅ Integral Pago' : selectedOrder.paymentStatus === 'half' ? '🟡 50% Sinal' : '🔴 Não Pago'}
                          </span>
                        </div>
                      </div>

                      {/* Botões de Alteração de Pagamento */}
                      <div className="flex items-center gap-1 pt-1 border-t border-gray-100">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await updateDoc(doc(db, 'pedidos', selectedOrder.id), { paymentStatus: 'unpaid' });
                              setSelectedOrder({ ...selectedOrder, paymentStatus: 'unpaid' });
                              toast.info('Status de pagamento alterado para: Não Pago');
                            } catch (e) {
                              toast.error('Erro ao atualizar pagamento');
                            }
                          }}
                          className={cn(
                            "flex-1 py-1 rounded text-[10px] font-bold transition-all cursor-pointer border",
                            (!selectedOrder.paymentStatus || selectedOrder.paymentStatus === 'unpaid')
                              ? "bg-red-600 text-white border-red-600 shadow-xs"
                              : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
                          )}
                        >
                          Não Pago
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await updateDoc(doc(db, 'pedidos', selectedOrder.id), { paymentStatus: 'half' });
                              setSelectedOrder({ ...selectedOrder, paymentStatus: 'half' });
                              toast.success('Status alterado para: 50% Sinal Pago 🟡');
                            } catch (e) {
                              toast.error('Erro ao atualizar pagamento');
                            }
                          }}
                          className={cn(
                            "flex-1 py-1 rounded text-[10px] font-bold transition-all cursor-pointer border",
                            selectedOrder.paymentStatus === 'half'
                              ? "bg-amber-500 text-white border-amber-500 shadow-xs"
                              : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
                          )}
                        >
                          50% Sinal
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await updateDoc(doc(db, 'pedidos', selectedOrder.id), { paymentStatus: 'paid' });
                              setSelectedOrder({ ...selectedOrder, paymentStatus: 'paid' });
                              toast.success('Status alterado para: 100% Pago Integral ✅');
                            } catch (e) {
                              toast.error('Erro ao atualizar pagamento');
                            }
                          }}
                          className={cn(
                            "flex-1 py-1 rounded text-[10px] font-bold transition-all cursor-pointer border",
                            selectedOrder.paymentStatus === 'paid'
                              ? "bg-green-600 text-white border-green-600 shadow-xs"
                              : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
                          )}
                        >
                          Pago 100%
                        </button>
                      </div>
                    </div>

                    {/* 2. Validação para Produção */}
                    <div className={cn(
                      "p-3 rounded-xl border flex flex-col justify-between gap-2 shadow-xs transition-all",
                      selectedOrder.isValidatedForProduction
                        ? "bg-blue-50/90 border-blue-300 ring-1 ring-blue-400"
                        : "bg-white border-gray-200"
                    )}>
                      <div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 block mb-1">
                          VALIDAÇÃO PRODUÇÃO
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className={cn(
                            "px-2 py-0.5 rounded-md text-xs font-black uppercase inline-flex items-center gap-1",
                            selectedOrder.isValidatedForProduction
                              ? "bg-blue-600 text-white shadow-xs"
                              : "bg-gray-100 text-gray-600"
                          )}>
                            {selectedOrder.isValidatedForProduction ? <Rocket size={12} /> : <Clock size={12} />}
                            {selectedOrder.isValidatedForProduction ? '🚀 Validado Produção' : '⏳ Pendente'}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const nextVal = !selectedOrder.isValidatedForProduction;
                            await updateDoc(doc(db, 'pedidos', selectedOrder.id), { isValidatedForProduction: nextVal });
                            setSelectedOrder({ ...selectedOrder, isValidatedForProduction: nextVal });
                            toast.success(nextVal ? '🚀 Pedido validado para a produção!' : 'Validação de produção removida.');
                          } catch (e) {
                            toast.error('Erro ao atualizar validação');
                          }
                        }}
                        className={cn(
                          "w-full py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer border shadow-xs flex items-center justify-center gap-1",
                          selectedOrder.isValidatedForProduction
                            ? "bg-blue-600 text-white border-blue-600 hover:bg-blue-700"
                            : "bg-white text-gray-700 border-gray-300 hover:border-blue-500 hover:text-blue-600"
                        )}
                      >
                        <Rocket size={12} />
                        {selectedOrder.isValidatedForProduction ? 'Desvalidar' : 'Validar Produção'}
                      </button>
                    </div>

                    {/* 3. Status da Entrega */}
                    <div className={cn(
                      "p-3 rounded-xl border flex flex-col justify-between gap-2 shadow-xs transition-all",
                      selectedOrder.isDelivered
                        ? "bg-emerald-50/90 border-emerald-300 ring-1 ring-emerald-400"
                        : "bg-white border-gray-200"
                    )}>
                      <div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 block mb-1">
                          STATUS DA ENTREGA
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className={cn(
                            "px-2 py-0.5 rounded-md text-xs font-black uppercase inline-flex items-center gap-1",
                            selectedOrder.isDelivered
                              ? "bg-emerald-600 text-white shadow-xs"
                              : "bg-gray-100 text-gray-600"
                          )}>
                            {selectedOrder.isDelivered ? <CheckCircle2 size={12} /> : <Package size={12} />}
                            {selectedOrder.isDelivered ? '✅ Entregue' : '📦 A Entregar'}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const nextVal = !selectedOrder.isDelivered;
                            await updateDoc(doc(db, 'pedidos', selectedOrder.id), { isDelivered: nextVal });
                            setSelectedOrder({ ...selectedOrder, isDelivered: nextVal });
                            toast.success(nextVal ? 'Pedido marcado como entregue! 🎉' : 'Pedido alterado para a entregar.');
                          } catch (e) {
                            toast.error('Erro ao atualizar status de entrega');
                          }
                        }}
                        className={cn(
                          "w-full py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer border shadow-xs flex items-center justify-center gap-1",
                          selectedOrder.isDelivered
                            ? "bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700"
                            : "bg-white text-gray-700 border-gray-300 hover:border-emerald-500 hover:text-emerald-600"
                        )}
                      >
                        <CheckCircle2 size={12} />
                        {selectedOrder.isDelivered ? 'Alterar A Entregar' : 'Marcar Entregue'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* 2 Top Stat Cards: Agendamento & Opção de Entrega */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200/80 flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-amber-500/20 text-amber-800 flex items-center justify-center shrink-0">
                      {selectedOrder.deliveryType === 'delivery' ? <Truck size={22} /> : <ShoppingBag size={22} />}
                    </div>
                    <div>
                      <div className="text-[10px] font-black uppercase tracking-wider text-amber-700">
                        OPÇÃO DE ENTREGA
                      </div>
                      <div className="text-base font-bold text-amber-950">
                        {selectedOrder.deliveryType === 'delivery' ? 'Delivery (Entrega no Endereço)' : 'Pick Up (Retirada no Local)'}
                      </div>
                    </div>
                  </div>

                  {!isEditingSchedule ? (
                    <div className="p-4 rounded-2xl bg-blue-50/80 border border-blue-200/80 flex flex-col justify-between gap-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-xl bg-blue-500/20 text-blue-800 flex items-center justify-center shrink-0">
                            <Clock size={22} />
                          </div>
                          <div>
                            <div className="text-[10px] font-black uppercase tracking-wider text-blue-700">
                              HORÁRIO E DATA AGENDADA
                            </div>
                            <div className="text-base font-bold text-blue-950">
                              {selectedOrder.scheduledTime || selectedOrder.pickupTime || '12:00 PM'}
                              {selectedOrder.scheduledDate ? ` • ${selectedOrder.scheduledDate}` : (selectedOrder.pickupDate ? ` • ${selectedOrder.pickupDate}` : '')}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setRescheduleDate(getInitialDateForInput(selectedOrder));
                            setRescheduleTime(selectedOrder.scheduledTime || selectedOrder.pickupTime || '12:00 PM');
                            setIsEditingSchedule(true);
                          }}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-blue-700 hover:text-blue-900 bg-white hover:bg-blue-100/70 border border-blue-200 shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer shrink-0"
                          title="Alterar data ou horário do pedido"
                        >
                          <Pencil size={13} />
                          <span>Alterar Data</span>
                        </button>
                      </div>
                      <p className="text-[11px] text-blue-800/80">
                        Precisa mudar o dia de preparo ou entrega deste bolo/pedido? Clique em <strong className="text-blue-900">"Alterar Data"</strong>.
                      </p>
                    </div>
                  ) : (
                    <div className="p-4 rounded-2xl bg-blue-50 border-2 border-blue-400 space-y-3 shadow-sm animate-in fade-in duration-150">
                      <div className="flex items-center justify-between pb-1.5 border-b border-blue-200">
                        <span className="text-xs font-black uppercase tracking-wider text-blue-900 flex items-center gap-1.5">
                          <CalendarIcon size={14} className="text-blue-700" />
                          Alterar Data / Reagendar Pedido
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsEditingSchedule(false)}
                          className="p-1 text-gray-400 hover:text-gray-600 rounded-md cursor-pointer"
                        >
                          <X size={15} />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <label className="text-[10px] font-black uppercase tracking-wider text-blue-900 block">
                            Nova Data Agendada:
                          </label>
                          <input
                            type="date"
                            value={rescheduleDate}
                            onChange={e => setRescheduleDate(e.target.value)}
                            className="w-full p-2 rounded-lg border border-blue-300 bg-white text-xs font-bold text-gray-900 outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-black uppercase tracking-wider text-blue-900 block">
                            Horário Agendado:
                          </label>
                          <input
                            type="text"
                            value={rescheduleTime}
                            onChange={e => setRescheduleTime(e.target.value)}
                            placeholder="Ex: 02:00 PM ou 14:00"
                            className="w-full p-2 rounded-lg border border-blue-300 bg-white text-xs font-bold text-gray-900 outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setIsEditingSchedule(false)}
                          disabled={isSavingSchedule}
                          className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white text-gray-700 text-xs font-bold hover:bg-gray-100 transition-all cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveSchedule}
                          disabled={isSavingSchedule}
                          className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-black uppercase tracking-wider shadow-xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Save size={13} />
                          <span>{isSavingSchedule ? 'Salvando...' : 'Salvar Nova Data'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* DADOS DO CLIENTE OU EMPRESA */}
                <div className="space-y-3">
                  <h4 className="text-xs font-black uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                    <User size={14} />
                    DADOS DO CLIENTE / CONTATO
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    {/* Nome do Cliente */}
                    <div className="p-3 bg-gray-50 rounded-xl border border-gray-200/70">
                      <span className="text-[10px] uppercase font-bold text-gray-400 block">Nome do Cliente</span>
                      <span className="font-bold text-gray-900">{selectedOrder.customerName || 'Não informado'}</span>
                    </div>

                    {/* Telefone / WhatsApp */}
                    <div className="p-3 bg-gray-50 rounded-xl border border-gray-200/70 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-gray-400 block">Telefone / WhatsApp</span>
                        <a 
                          href={`https://wa.me/${(selectedOrder.phone || '').replace(/\D/g, '')}`} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="font-bold text-green-700 hover:text-green-800 hover:underline flex items-center gap-1"
                        >
                          <Phone size={14} className="text-green-600" />
                          {selectedOrder.phone || 'Sem telefone'}
                        </a>
                      </div>
                    </div>

                    {/* Se for B2B/PJ: Razão Social, Responsável, CNPJ, Frequência */}
                    {(selectedOrder.isB2B || selectedOrder.isPJ) && (
                      <>
                        <div className="p-3 bg-indigo-50/70 rounded-xl border border-indigo-200">
                          <span className="text-[10px] uppercase font-bold text-indigo-700 block">Empresa / Razão Social</span>
                          <span className="font-bold text-indigo-950">{selectedOrder.b2bCompanyName || selectedOrder.customerName}</span>
                        </div>
                        {selectedOrder.b2bManagerName && (
                          <div className="p-3 bg-indigo-50/70 rounded-xl border border-indigo-200">
                            <span className="text-[10px] uppercase font-bold text-indigo-700 block">Responsável</span>
                            <span className="font-bold text-indigo-950">{selectedOrder.b2bManagerName}</span>
                          </div>
                        )}
                        {selectedOrder.b2bCnpj && (
                          <div className="p-3 bg-indigo-50/70 rounded-xl border border-indigo-200">
                            <span className="text-[10px] uppercase font-bold text-indigo-700 block">CNPJ / Identificação Fiscal</span>
                            <span className="font-mono font-bold text-indigo-950">{selectedOrder.b2bCnpj}</span>
                          </div>
                        )}
                        {selectedOrder.b2bFrequency && (
                          <div className="p-3 bg-indigo-50/70 rounded-xl border border-indigo-200">
                            <span className="text-[10px] uppercase font-bold text-indigo-700 block">Frequência do Plano</span>
                            <span className="font-bold text-indigo-950">{selectedOrder.b2bFrequency}</span>
                          </div>
                        )}
                      </>
                    )}

                    {/* E-mail */}
                    <div className="p-3 bg-gray-50 rounded-xl border border-gray-200/70">
                      <span className="text-[10px] uppercase font-bold text-gray-400 block">E-mail</span>
                      {selectedOrder.email ? (
                        <a href={`mailto:${selectedOrder.email}`} className="font-bold text-blue-600 hover:underline truncate block">
                          {selectedOrder.email}
                        </a>
                      ) : (
                        <span className="text-gray-500 italic">Não informado</span>
                      )}
                    </div>

                    {/* Aniversário */}
                    {selectedOrder.birthday && (
                      <div className="p-3 bg-gray-50 rounded-xl border border-gray-200/70">
                        <span className="text-[10px] uppercase font-bold text-gray-400 block flex items-center gap-1">
                          <Cake size={12} className="text-pink-500" /> Aniversário
                        </span>
                        <span className="font-bold text-gray-900">{selectedOrder.birthday}</span>
                      </div>
                    )}

                    {/* Endereço de Entrega Completo */}
                    {(selectedOrder.address || selectedOrder.street) && (
                      <div className="p-3 bg-gray-50 rounded-xl border border-gray-200/70 sm:col-span-2 flex items-start gap-2.5">
                        <MapPin size={18} className="text-red-500 shrink-0 mt-0.5" />
                        <div>
                          <span className="text-[10px] uppercase font-bold text-gray-400 block">Endereço de Entrega</span>
                          <span className="font-bold text-gray-900 text-sm block">
                            {selectedOrder.street ? `${selectedOrder.street}, nº ${selectedOrder.number || 'S/N'}` : selectedOrder.address}
                          </span>
                          {(selectedOrder.city || selectedOrder.zipCode) && (
                            <span className="text-xs text-gray-600 block">
                              {selectedOrder.city}{selectedOrder.zipCode ? ` - CEP: ${selectedOrder.zipCode}` : ''}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* OBSERVAÇÕES / REQUISITOS ESPECIAIS */}
                {selectedOrder.observation && (
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200/90 text-amber-900 space-y-1.5 shadow-xs">
                    <div className="flex items-center gap-1.5 font-bold text-xs uppercase tracking-wider text-amber-800">
                      <AlertCircle size={15} className="text-amber-600" />
                      OBSERVAÇÕES E INSTRUÇÕES ESPECIAIS
                    </div>
                    <p className="text-sm font-medium text-amber-950 whitespace-pre-wrap">
                      {selectedOrder.observation}
                    </p>
                  </div>
                )}

                {/* PAINEL COMPLETO DE EDIÇÃO DO PEDIDO (QUANDO ATIVO) OU VISUALIZAÇÃO PADRÃO */}
                {isEditingOrder ? (
                  <div className="bg-amber-50/70 border-2 border-amber-300 rounded-2xl p-4 sm:p-5 space-y-5 shadow-sm">
                    <div className="flex items-center justify-between pb-3 border-b border-amber-200">
                      <div className="flex items-center gap-2">
                        <span className="p-1.5 bg-amber-500 text-white rounded-lg">
                          <Edit3 size={16} />
                        </span>
                        <div>
                          <h4 className="text-sm font-black text-amber-950 uppercase tracking-wide">
                            Editando Pedido #{selectedOrder.id ? selectedOrder.id.slice(-6).toUpperCase() : ''}
                          </h4>
                          <p className="text-[11px] text-amber-800 font-medium">
                            Acrescente ou exclua itens, modifique quantidades e preços, e ajuste o valor final se necessário.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsEditingOrder(false)}
                        className="p-1.5 text-gray-400 hover:text-gray-600 rounded-md cursor-pointer hover:bg-amber-100 transition-colors"
                        title="Cancelar edição"
                      >
                        <X size={18} />
                      </button>
                    </div>

                    {/* Lista Editável de Itens */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black uppercase tracking-wider text-amber-900">
                          Itens do Pedido ({editingItems.length})
                        </span>
                        <span className="text-[11px] text-amber-700 font-semibold">
                          Subtotal Calculado: {currencySymbol}{editingSubtotal.toFixed(2)}
                        </span>
                      </div>

                      {editingItems.length === 0 ? (
                        <div className="p-4 bg-white rounded-xl border border-dashed border-amber-300 text-center text-xs text-amber-700 font-medium">
                          Nenhum item restante no pedido. Utilize a seção abaixo para acrescentar itens.
                        </div>
                      ) : (
                        <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                          {editingItems.map((item, index) => {
                            const itemTotal = (item.price || 0) * (item.quantity || 1);
                            return (
                              <div 
                                key={index} 
                                className="p-3 bg-white rounded-xl border border-amber-200/80 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                              >
                                <div className="flex-1 space-y-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-bold text-sm text-gray-900">
                                      {item.title}
                                    </span>
                                    {item.selectedSize && (
                                      <span className="text-[11px] font-semibold text-gray-600 bg-gray-100 px-2 py-0.5 rounded-md">
                                        {item.selectedSize.name}
                                      </span>
                                    )}
                                  </div>

                                  {/* Preço Unitário Editável */}
                                  <div className="flex items-center gap-2 pt-0.5">
                                    <span className="text-[11px] font-semibold text-gray-500">Preço Unitário:</span>
                                    <div className="relative inline-flex items-center">
                                      <span className="absolute left-2 text-xs font-bold text-gray-400">{currencySymbol}</span>
                                      <input 
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        value={item.price}
                                        onChange={(e) => handleUpdateItemPrice(index, parseFloat(e.target.value) || 0)}
                                        className="w-24 pl-5 pr-2 py-1 text-xs font-bold rounded-lg border border-gray-300 text-gray-900 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-amber-500 outline-none"
                                      />
                                    </div>
                                    <span className="text-[11px] font-bold text-gray-500">
                                      = <span className="text-gray-900">{currencySymbol}{itemTotal.toFixed(2)}</span>
                                    </span>
                                  </div>
                                </div>

                                <div className="flex items-center justify-between sm:justify-end gap-3 self-end sm:self-center shrink-0">
                                  {/* Quantidade [-] [qtd] [+] */}
                                  <div className="flex items-center border border-gray-300 rounded-lg overflow-hidden bg-white shadow-2xs">
                                    <button
                                      type="button"
                                      onClick={() => handleUpdateItemQuantity(index, (item.quantity || 1) - 1)}
                                      disabled={(item.quantity || 1) <= 1}
                                      className="px-2.5 py-1 text-gray-600 hover:bg-gray-100 disabled:opacity-30 disabled:hover:bg-transparent font-bold text-sm transition-colors cursor-pointer"
                                      title="Diminuir quantidade"
                                    >
                                      <Minus size={13} />
                                    </button>
                                    <span className="px-3 py-1 font-bold text-xs text-gray-900 min-w-[28px] text-center bg-gray-50">
                                      {item.quantity || 1}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleUpdateItemQuantity(index, (item.quantity || 1) + 1)}
                                      className="px-2.5 py-1 text-gray-600 hover:bg-gray-100 font-bold text-sm transition-colors cursor-pointer"
                                      title="Aumentar quantidade"
                                    >
                                      <Plus size={13} />
                                    </button>
                                  </div>

                                  {/* Botão Excluir Item */}
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveItem(index)}
                                    className="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                                    title="Excluir este item do pedido"
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Seção Acrescentar Novo Item */}
                    <div className="p-3.5 bg-white/90 rounded-xl border border-amber-200 space-y-3">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <span className="text-xs font-black uppercase tracking-wider text-amber-950 flex items-center gap-1.5">
                          <Plus size={14} className="text-amber-600" />
                          Acrescentar Item ao Pedido
                        </span>
                        
                        {/* Modo: Catálogo ou Manual */}
                        <div className="flex items-center rounded-lg border border-amber-200 bg-amber-50 p-0.5 text-[11px] font-bold">
                          <button
                            type="button"
                            onClick={() => setAddItemMode('catalog')}
                            className={cn(
                              "px-2.5 py-1 rounded-md transition-all cursor-pointer",
                              addItemMode === 'catalog' ? "bg-amber-600 text-white shadow-2xs" : "text-amber-900 hover:text-amber-950"
                            )}
                          >
                            Do Cardápio
                          </button>
                          <button
                            type="button"
                            onClick={() => setAddItemMode('custom')}
                            className={cn(
                              "px-2.5 py-1 rounded-md transition-all cursor-pointer",
                              addItemMode === 'custom' ? "bg-amber-600 text-white shadow-2xs" : "text-amber-900 hover:text-amber-950"
                            )}
                          >
                            Item Manual / Taxa
                          </button>
                        </div>
                      </div>

                      {addItemMode === 'catalog' ? (
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                          <div className="sm:col-span-5 space-y-1">
                            <label className="text-[10px] font-black uppercase tracking-wider text-gray-500 block">
                              Produto:
                            </label>
                            <select
                              value={selectedProductId}
                              onChange={(e) => {
                                const prodId = e.target.value;
                                setSelectedProductId(prodId);
                                const found = products.find(p => p.id === prodId);
                                if (found && found.hasSizes && found.sizes && found.sizes.length > 0) {
                                  setSelectedProductSizeId(found.sizes[0].id);
                                } else {
                                  setSelectedProductSizeId('');
                                }
                              }}
                              className="w-full p-2 text-xs font-bold rounded-lg border border-gray-300 bg-white text-gray-900 outline-none focus:ring-2 focus:ring-amber-500"
                            >
                              <option value="">Selecione um produto...</option>
                              {products.map(p => (
                                <option key={p.id} value={p.id}>
                                  {p.title} {p.price ? `- ${currencySymbol}${p.price.toFixed(2)}` : ''}
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Se o produto tem tamanhos */}
                          {(() => {
                            const found = products.find(p => p.id === selectedProductId);
                            if (found && found.hasSizes && found.sizes && found.sizes.length > 0) {
                              return (
                                <div className="sm:col-span-3 space-y-1">
                                  <label className="text-[10px] font-black uppercase tracking-wider text-gray-500 block">
                                    Tamanho:
                                  </label>
                                  <select
                                    value={selectedProductSizeId}
                                    onChange={(e) => setSelectedProductSizeId(e.target.value)}
                                    className="w-full p-2 text-xs font-bold rounded-lg border border-gray-300 bg-white text-gray-900 outline-none focus:ring-2 focus:ring-amber-500"
                                  >
                                    {found.sizes.map(s => (
                                      <option key={s.id} value={s.id}>
                                        {s.name} ({currencySymbol}{s.price.toFixed(2)})
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              );
                            }
                            return null;
                          })()}

                          <div className="sm:col-span-2 space-y-1">
                            <label className="text-[10px] font-black uppercase tracking-wider text-gray-500 block">
                              Qtd:
                            </label>
                            <input
                              type="number"
                              min="1"
                              value={addItemQuantity}
                              onChange={(e) => setAddItemQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                              className="w-full p-2 text-xs font-bold text-center rounded-lg border border-gray-300 bg-white text-gray-900 outline-none focus:ring-2 focus:ring-amber-500"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <button
                              type="button"
                              onClick={handleAddItemToOrder}
                              className="w-full py-2 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                            >
                              <Plus size={14} /> Inserir
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                          <div className="sm:col-span-5 space-y-1">
                            <label className="text-[10px] font-black uppercase tracking-wider text-gray-500 block">
                              Descrição / Nome do Item:
                            </label>
                            <input
                              type="text"
                              placeholder="Ex: Taxa de Entrega, Vela, Topper, etc."
                              value={addItemCustomTitle}
                              onChange={(e) => setAddItemCustomTitle(e.target.value)}
                              className="w-full p-2 text-xs font-bold rounded-lg border border-gray-300 bg-white text-gray-900 outline-none focus:ring-2 focus:ring-amber-500"
                            />
                          </div>

                          <div className="sm:col-span-3 space-y-1">
                            <label className="text-[10px] font-black uppercase tracking-wider text-gray-500 block">
                              Preço ({currencySymbol}):
                            </label>
                            <input
                              type="text"
                              placeholder="0.00"
                              value={addItemCustomPrice}
                              onChange={(e) => setAddItemCustomPrice(e.target.value)}
                              className="w-full p-2 text-xs font-bold rounded-lg border border-gray-300 bg-white text-gray-900 outline-none focus:ring-2 focus:ring-amber-500"
                            />
                          </div>

                          <div className="sm:col-span-2 space-y-1">
                            <label className="text-[10px] font-black uppercase tracking-wider text-gray-500 block">
                              Qtd:
                            </label>
                            <input
                              type="number"
                              min="1"
                              value={addItemQuantity}
                              onChange={(e) => setAddItemQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                              className="w-full p-2 text-xs font-bold text-center rounded-lg border border-gray-300 bg-white text-gray-900 outline-none focus:ring-2 focus:ring-amber-500"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <button
                              type="button"
                              onClick={handleAddItemToOrder}
                              className="w-full py-2 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                            >
                              <Plus size={14} /> Inserir
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Demonstrativo Financeiro Editável */}
                    <div className="bg-white p-4 rounded-xl border border-amber-200 space-y-3.5">
                      <span className="text-xs font-black uppercase tracking-wider text-amber-950 block">
                        Ajuste Financeiro e Valor Final
                      </span>

                      <div className="space-y-2 text-sm border-b border-gray-100 pb-3">
                        <div className="flex justify-between items-center text-gray-600">
                          <span className="font-semibold text-xs">Subtotal dos Itens:</span>
                          <span className="font-bold text-gray-900">{currencySymbol}{editingSubtotal.toFixed(2)}</span>
                        </div>

                        {/* Checkbox Sales Tax */}
                        <div className="flex justify-between items-center text-gray-600 pt-1">
                          <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold select-none">
                            <input
                              type="checkbox"
                              checked={editingTaxEnabled}
                              onChange={(e) => handleToggleTax(e.target.checked)}
                              className="rounded text-amber-600 focus:ring-amber-500 w-4 h-4 cursor-pointer"
                            />
                            <span>Aplicar Sales Tax (8.25% Texas):</span>
                          </label>
                          <span className="font-bold text-gray-900">
                            {editingTaxEnabled ? `${currencySymbol}${editingTaxAmount.toFixed(2)}` : `${currencySymbol}0.00`}
                          </span>
                        </div>
                      </div>

                      {/* Campo Principal: VALOR FINAL TOTAL */}
                      <div className="p-3 bg-amber-50/50 rounded-xl border border-amber-200/90 space-y-2">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <label className="text-xs font-black uppercase tracking-wider text-amber-950 block">
                              Valor Final do Pedido (Total a Cobrar):
                            </label>
                            <span className="text-[11px] text-amber-800">
                              Calculado automaticamente, mas você pode digitar qualquer valor final acordado.
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={handleResetTotalToCalculated}
                              className="px-2 py-1 text-[10px] font-bold text-amber-800 hover:text-amber-950 bg-white border border-amber-300 rounded-md hover:bg-amber-100/70 transition-colors flex items-center gap-1 cursor-pointer"
                              title="Restaurar valor exato calculado (Subtotal + Imposto)"
                            >
                              <RotateCcw size={11} /> Auto Total
                            </button>

                            <div className="relative inline-flex items-center">
                              <span className="absolute left-3 text-base font-black text-amber-700">{currencySymbol}</span>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                value={editingTotal}
                                onChange={(e) => setEditingTotal(parseFloat(e.target.value) || 0)}
                                className="w-36 pl-8 pr-3 py-1.5 text-lg font-black text-gray-950 rounded-xl border-2 border-amber-400 bg-white shadow-2xs focus:ring-2 focus:ring-amber-600 outline-none text-right"
                              />
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Observações Atualizáveis */}
                      <div className="space-y-1 pt-1">
                        <label className="text-[10px] font-black uppercase tracking-wider text-gray-500 block">
                          Observações e Instruções do Pedido:
                        </label>
                        <textarea
                          rows={2}
                          value={editingObservation}
                          onChange={(e) => setEditingObservation(e.target.value)}
                          placeholder="Instruções especiais ou motivo das alterações..."
                          className="w-full p-2.5 text-xs font-medium rounded-lg border border-gray-300 bg-white text-gray-900 outline-none focus:ring-2 focus:ring-amber-500"
                        />
                      </div>
                    </div>

                    {/* Botões de Ação do Modo de Edição */}
                    <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={() => setIsEditingOrder(false)}
                        disabled={isSavingOrder}
                        className="px-4 py-2 rounded-xl border border-gray-300 bg-white hover:bg-gray-100 text-gray-700 font-bold text-xs shadow-2xs transition-all cursor-pointer"
                      >
                        Cancelar Edição
                      </button>

                      <button
                        type="button"
                        onClick={handleSaveEditedOrder}
                        disabled={isSavingOrder}
                        className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-xs uppercase tracking-wider shadow-sm transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Save size={14} />
                        <span>{isSavingOrder ? 'Salvando Pedido...' : 'Salvar Alterações'}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* ITENS DETALHADOS DO PEDIDO (MODO VISUALIZAÇÃO) */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <h4 className="text-xs font-black uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                          <ShoppingBag size={14} />
                          ITENS DO PEDIDO ({selectedOrder.items?.reduce((acc, it) => acc + (it.quantity || 1), 0) || 0})
                        </h4>
                        <button
                          type="button"
                          onClick={startEditingOrder}
                          className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                          title="Editar itens, quantidades e valor final do pedido"
                        >
                          <Pencil size={13} />
                          <span>Editar Pedido / Itens / Valor</span>
                        </button>
                      </div>

                      <div className="border border-gray-200 rounded-2xl divide-y divide-gray-100 overflow-hidden bg-white shadow-xs">
                        {selectedOrder.items?.map((item, idx) => (
                          <div key={idx} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:bg-gray-50/50 transition-colors">
                            <div className="space-y-1 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="w-6 h-6 rounded-lg bg-gray-900 text-white font-black text-xs flex items-center justify-center shrink-0">
                                  {item.quantity}x
                                </span>
                                <span className="font-black text-sm text-gray-900">
                                  {item.title}
                                </span>
                                {item.selectedSize && (
                                  <span className="text-xs font-bold text-gray-600 bg-gray-100 px-2 py-0.5 rounded-md">
                                    {item.selectedSize.name}
                                  </span>
                                )}
                              </div>

                              {/* Detalhes de Personalização de Bolos */}
                              {item.cakeOptions && (
                                <div className="mt-2 p-2.5 bg-pink-50/60 rounded-xl border border-pink-100 text-xs space-y-1 text-pink-950">
                                  <span className="font-black text-[10px] uppercase tracking-wider text-pink-700 block">
                                    Personalização de Bolo:
                                  </span>
                                  {item.cakeOptions.size && <div>• <strong>Tamanho:</strong> {item.cakeOptions.size}</div>}
                                  {item.cakeOptions.dough && <div>• <strong>Massa:</strong> {item.cakeOptions.dough}</div>}
                                  {item.cakeOptions.fillings && item.cakeOptions.fillings.length > 0 && (
                                    <div>• <strong>Recheios:</strong> {item.cakeOptions.fillings.join(', ')}</div>
                                  )}
                                  {item.cakeOptions.topping && <div>• <strong>Cobertura:</strong> {item.cakeOptions.topping}</div>}
                                  {item.cakeOptions.topper && <div>• <strong>Topper Personalizado:</strong> {item.cakeOptions.topper}</div>}
                                  {typeof item.cakeOptions.styleNumber === 'number' && (
                                    <div>• <strong>Modelo de Referência:</strong> Estilo #{item.cakeOptions.styleNumber}</div>
                                  )}
                                  {item.cakeOptions.customStyleDescription && (
                                    <div>• <strong>Estilo Personalizado:</strong> {item.cakeOptions.customStyleDescription}</div>
                                  )}
                                </div>
                              )}

                              {/* Detalhes de Personalização de Sanduíches/Tapiocas */}
                              {item.sandwichOptions && item.sandwichOptions.fillings && item.sandwichOptions.fillings.length > 0 && (
                                <div className="mt-2 p-2.5 bg-amber-50/60 rounded-xl border border-amber-100 text-xs space-y-1 text-amber-950">
                                  <span className="font-black text-[10px] uppercase tracking-wider text-amber-700 block">
                                    Recheios Escolhidos:
                                  </span>
                                  <div>{item.sandwichOptions.fillings.join(' • ')}</div>
                                </div>
                              )}

                              {/* Detalhes de Refeições/Pratos */}
                              {item.mealOptions && (
                                <div className="mt-2 p-2.5 bg-emerald-50/60 rounded-xl border border-emerald-100 text-xs space-y-1 text-emerald-950">
                                  {item.mealOptions.removals && item.mealOptions.removals.length > 0 && (
                                    <div>• <strong>Remover:</strong> {item.mealOptions.removals.join(', ')}</div>
                                  )}
                                  {item.mealOptions.sides && item.mealOptions.sides.length > 0 && (
                                    <div>• <strong>Acompanhamentos:</strong> {item.mealOptions.sides.map(s => s.name).join(', ')}</div>
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="font-black text-sm text-gray-900 text-right whitespace-nowrap self-end sm:self-start">
                              {currencySymbol} {((item.price || 0) * item.quantity).toFixed(2)}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* DEMONSTRATIVO FINANCEIRO */}
                    <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200 space-y-2.5 text-sm">
                      <div className="flex justify-between text-gray-600">
                        <span>Subtotal dos Itens:</span>
                        <span className="font-bold">{currencySymbol} {(selectedOrder.subtotal || selectedOrder.total).toFixed(2)}</span>
                      </div>
                      {typeof selectedOrder.taxAmount === 'number' && selectedOrder.taxAmount > 0 && (
                        <div className="flex justify-between text-gray-600">
                          <span>Impostos ({selectedOrder.taxRate || 8.25}% Sales Tax):</span>
                          <span className="font-bold">{currencySymbol} {selectedOrder.taxAmount.toFixed(2)}</span>
                        </div>
                      )}
                      <div className="border-t border-gray-200 pt-2 flex justify-between items-center text-lg font-black text-gray-900">
                        <span>Total Geral do Pedido:</span>
                        <span style={{ color: settings.primaryColor || '#865d39' }} className="text-xl">
                          {currencySymbol} {selectedOrder.total.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Modal Action Buttons Footer */}
              <div className="p-4 bg-gray-50 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
                <button
                  onClick={() => {
                    const orderToFind = selectedOrder;
                    setSelectedOrder(null);
                    onViewInList(orderToFind);
                  }}
                  className="px-4 py-2.5 bg-white border border-gray-300 hover:bg-gray-100 text-gray-700 font-bold text-sm rounded-xl transition-all flex items-center gap-2 shadow-xs cursor-pointer"
                >
                  <Search size={16} /> Ver na Lista Geral
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSendToCustomerWhatsApp(selectedOrder)}
                    className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl transition-all flex items-center gap-2 shadow-sm cursor-pointer"
                    title="Reenviar pedido com valores e itens para o WhatsApp do cliente"
                  >
                    <Send size={15} />
                    <span>Reenviar no WhatsApp</span>
                  </button>

                  <button
                    onClick={() => printOrder(selectedOrder)}
                    className="px-4 py-2.5 bg-white border border-gray-300 hover:bg-gray-100 text-gray-700 font-bold text-sm rounded-xl transition-all flex items-center gap-2 shadow-xs cursor-pointer"
                  >
                    <Printer size={16} /> Imprimir Comanda
                  </button>
                  <button
                    onClick={() => {
                      setSelectedOrder(null);
                      setIsEditingSchedule(false);
                      setIsEditingOrder(false);
                    }}
                    className="px-6 py-2.5 rounded-xl text-white font-bold text-sm shadow-md transition-all cursor-pointer hover:opacity-90"
                    style={{ backgroundColor: settings.primaryColor || '#865d39' }}
                  >
                    Fechar
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
