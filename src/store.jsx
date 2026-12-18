
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from 'react';

const Ctx = createContext(null);

const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/$/, '');

const SESSION_KEY = 'faylam-session';
const DEVICE_KEY = 'faylam-device-id';

export const useStore = () => {
  const context = useContext(Ctx);

  if (!context) {
    throw new Error('useStore must be used inside Store.');
  }

  return context;
};

export const kes = value =>
  'KES ' + Number(value || 0).toLocaleString('en-KE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

export const time = value => {
  if (!value) return '—';

  return new Date(value).toLocaleString('en-KE', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Africa/Nairobi'
  });
};

export const total = items =>
  (items || []).reduce(
    (sum, item) =>
      sum + Number(item.price ?? item.unitPrice ?? item.sellingPrice ?? 0) *
      Number(item.qty ?? item.quantity ?? 0),
    0
  );

export const profit = items =>
  (items || []).reduce(
    (sum, item) =>
      sum +
      (
        Number(item.price ?? item.unitPrice ?? 0) -
        Number(item.cost ?? item.buyingPrice ?? 0)
      ) *
      Number(item.qty ?? item.quantity ?? 0),
    0
  );

function getSavedSession() {
  try {
    const value = localStorage.getItem(SESSION_KEY);
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

function getDeviceId() {
  let id = localStorage.getItem(DEVICE_KEY);

  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(DEVICE_KEY, id);
  }

  return id;
}

function mapProduct(product) {
  return {
    id: product.id,
    code: product.product_code ?? product.productCode ?? '',
    productCode: product.product_code ?? product.productCode ?? '',
    name: product.name ?? '',
    description: product.description ?? '',
    categoryId: product.category_id ?? product.categoryId ?? '',
    category: product.category_name ?? product.categoryName ?? '',
    categoryName: product.category_name ?? product.categoryName ?? '',
    company: product.company ?? '',
    vehicle: product.vehicle_type ?? product.vehicleType ?? '',
    vehicleType: product.vehicle_type ?? product.vehicleType ?? '',
    compatibility: product.compatibility ?? '',
    cost: Number(product.buying_price ?? product.buyingPrice ?? 0),
    buyingPrice: Number(product.buying_price ?? product.buyingPrice ?? 0),
    price: Number(product.selling_price ?? product.sellingPrice ?? 0),
    sellingPrice: Number(product.selling_price ?? product.sellingPrice ?? 0),
    stock: Number(product.stock_quantity ?? product.stockQuantity ?? 0),
    stockQuantity: Number(product.stock_quantity ?? product.stockQuantity ?? 0),
    min: Number(product.minimum_stock ?? product.minimumStock ?? 0),
    minimumStock: Number(product.minimum_stock ?? product.minimumStock ?? 0),
    supplierId: product.supplier_id ?? product.supplierId ?? '',
    supplier: product.supplier_name ?? product.supplierName ?? '',
    isActive: product.is_active ?? product.isActive ?? true
  };
}

function mapSale(sale) {
  const items = (sale.items || []).map(item => ({
    id: item.id,
    productId: item.productId ?? item.product_id,
    code: item.productCode ?? item.product_code ?? '',
    productCode: item.productCode ?? item.product_code ?? '',
    name: item.productName ?? item.product_name ?? '',
    productName: item.productName ?? item.product_name ?? '',
    qty: Number(item.quantity || 0),
    quantity: Number(item.quantity || 0),
    price: Number(item.unitPrice ?? item.unit_price ?? 0),
    unitPrice: Number(item.unitPrice ?? item.unit_price ?? 0),
    cost: Number(item.buyingPrice ?? item.buying_price ?? 0),
    buyingPrice: Number(item.buyingPrice ?? item.buying_price ?? 0),
    lineTotal: Number(item.lineTotal ?? item.line_total ?? 0)
  }));

  return {
    id: sale.id,
    transactionNumber: sale.transactionNumber ?? sale.transaction_number ?? '',
    date: sale.soldAt ?? sale.sold_at ?? '',
    soldAt: sale.soldAt ?? sale.sold_at ?? '',
    subtotal: Number(sale.subtotal || 0),
    total: Number(sale.totalAmount ?? sale.total_amount ?? 0),
    totalAmount: Number(sale.totalAmount ?? sale.total_amount ?? 0),
    method: sale.paymentMethod ?? sale.payment_method ?? 'Cash',
    paymentMethod: sale.paymentMethod ?? sale.payment_method ?? 'Cash',
    mpesaTransactionCode: sale.mpesaTransactionCode ?? sale.mpesa_transaction_code ?? '',
    paymentStatus: sale.paymentStatus ?? sale.payment_status ?? 'not_applicable',
    received: Number(sale.amountPaid ?? sale.amount_paid ?? 0),
    amountPaid: Number(sale.amountPaid ?? sale.amount_paid ?? 0),
    change: Number(sale.changeAmount ?? sale.change_amount ?? 0),
    changeAmount: Number(sale.changeAmount ?? sale.change_amount ?? 0),
    status: sale.status ?? 'completed',
    cashierLabel: sale.cashierLabel ?? 'Shared Cashier',
    items
  };
}

async function request(path, options = {}, token = null) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers
    });
  } catch {
    throw new Error(
      'Cannot connect to the FAYLAM SPARES server. Check that the backend is running.'
    );
  }

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error('The server returned an invalid response.');
  }

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('Your session has expired. Please log in again.');
    }

    const error = new Error(
      result.message || `Request failed with status ${response.status}.`
    );

    error.status = response.status;
    error.code = result.code || null;
    error.details = result.errors || null;
    error.product = result.product || null;

    throw error;
  }

  return result;
}

export function Store({ children }) {
  const [session, setSession] = useState(getSavedSession);
  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [connection, setConnection] = useState('checking');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const user = session?.user || null;
  const role = session?.role || null;
  const token = session?.token || null;

  const logout = useCallback(() => {
    localStorage.removeItem(SESSION_KEY);
    setSession(null);
    setProducts([]);
    setSales([]);
    setCategories([]);
    setSuppliers([]);
    setPurchases([]);
    setError('');
  }, []);

  const checkConnection = useCallback(async () => {
    try {
      const result = await request('/health');
      setConnection(
        result.database === 'connected' ? 'online' : 'offline'
      );
      return result.database === 'connected';
    } catch {
      setConnection('offline');
      return false;
    }
  }, []);

  const loadProducts = useCallback(async () => {
    if (!token || !role) return [];

    const path = role === 'owner'
      ? '/products/manage'
      : '/products';

    const result = await request(path, {}, token);
    const list = (result.products || []).map(mapProduct);

    setProducts(list);
    return list;
  }, [token, role]);

  const loadCategories = useCallback(async () => {
    if (!token || !role) return [];

    const path = role === 'owner'
      ? '/categories'
      : '/categories/cashier';

    const result = await request(path, {}, token);
    const list = result.categories || [];

    setCategories(list);
    return list;
  }, [token, role]);

  const loadSuppliers = useCallback(async () => {
    if (!token || role !== 'owner') {
      setSuppliers([]);
      return [];
    }

    const result = await request('/suppliers', {}, token);
    const list = result.suppliers || [];

    setSuppliers(list);
    return list;
  }, [token, role]);

  const saveSupplier = useCallback(async (data, supplierId = null) => {
    if (role !== 'owner') {
      throw new Error('Only the owner can manage suppliers.');
    }

    const payload = {
      name: String(data.name || '').trim(),
      phone: String(data.phone || '').trim(),
      email: String(data.email || '').trim(),
      address: String(data.address || '').trim()
    };

    const result = await request(
      supplierId ? `/suppliers/${supplierId}` : '/suppliers',
      {
        method: supplierId ? 'PUT' : 'POST',
        body: JSON.stringify(payload)
      },
      token
    );

    await loadSuppliers();
    return result.supplier;
  }, [role, token, loadSuppliers]);

  const deactivateSupplier = useCallback(async supplierId => {
    if (role !== 'owner') {
      throw new Error('Only the owner can deactivate suppliers.');
    }

    const result = await request(
      `/suppliers/${supplierId}/deactivate`,
      { method: 'PATCH' },
      token
    );

    await loadSuppliers();
    return result.supplier;
  }, [role, token, loadSuppliers]);

  const loadPurchases = useCallback(async (search = '') => {
    if (!token || role !== 'owner') {
      setPurchases([]);
      return [];
    }

    const query = new URLSearchParams({
      limit: '100',
      offset: '0',
      search: String(search || '')
    });

    const result = await request(`/purchases?${query.toString()}`, {}, token);

    const list = (result.purchases || []).map(purchase => ({
      ...purchase,
      purchaseNumber: purchase.purchase_number ?? purchase.purchaseNumber ?? '',
      supplierId: purchase.supplier_id ?? purchase.supplierId ?? '',
      supplierName: purchase.supplier_name ?? purchase.supplierName ?? '',
      totalAmount: Number(purchase.total_amount ?? purchase.totalAmount ?? 0),
      purchasedAt: purchase.purchased_at ?? purchase.purchasedAt ?? '',
      itemCount: Number(purchase.item_count ?? purchase.itemCount ?? 0)
    }));

    setPurchases(list);
    return list;
  }, [token, role]);

  const loadPurchaseDetails = useCallback(async purchaseId => {
    if (!token || role !== 'owner') {
      throw new Error('Only the owner can view purchase details.');
    }

    if (!purchaseId) {
      throw new Error('A purchase ID is required.');
    }

    const result = await request(
      `/purchases/${encodeURIComponent(purchaseId)}`,
      {},
      token
    );

    return result.purchase;
  }, [token, role]);

  const recordPurchase = useCallback(async data => {
    if (role !== 'owner') {
      throw new Error('Only the owner can record purchases.');
    }

    if (!data.supplierId) {
      throw new Error('Select a supplier.');
    }

    if (!Array.isArray(data.items) || data.items.length === 0) {
      throw new Error('Add at least one product to the purchase.');
    }

    const items = data.items.map(item => ({
      productId: item.productId ?? item.id,
      quantity: Number(item.quantity ?? item.qty),
      unitCost: String(item.unitCost ?? item.buyingPrice ?? item.cost ?? '')
    }));

    const result = await request('/purchases', {
      method: 'POST',
      body: JSON.stringify({
        clientPurchaseId: crypto.randomUUID(),
        supplierId: data.supplierId,
        invoiceNumber: String(data.invoiceNumber || '').trim() || null,
        notes: String(data.notes || '').trim() || null,
        items
      })
    }, token);

    await Promise.all([
      loadPurchases(),
      loadProducts()
    ]);

    return {
      ...result.purchase,
      duplicate: Boolean(result.duplicate)
    };
  }, [role, token, loadPurchases, loadProducts]);

  const loadSales = useCallback(async () => {
    if (!token || !role) return [];

    const path = role === 'owner'
      ? '/sales?limit=100'
      : '/sales/cashier?limit=100';

    const result = await request(path, {}, token);
    const list = (result.sales || []).map(mapSale);

    setSales(list);
    return list;
  }, [token, role]);

  const loadNotifications = useCallback(async () => {
    if (!token || role !== 'owner') return [];

    const result = await request('/notifications?limit=50', {}, token);
    const list = result.notifications || [];

    setNotifications(list);
    setUnreadNotifications(Number(result.unread || 0));

    return list;
  }, [token, role]);

  const markNotificationRead = useCallback(async (notificationId) => {
    if (!token || role !== 'owner') return;

    await request(`/notifications/${notificationId}/read`, {
      method: 'PATCH'
    }, token);

    setNotifications(current => current.map(notification =>
      notification.id === notificationId
        ? { ...notification, is_read: true, read_at: new Date().toISOString() }
        : notification
    ));

    setUnreadNotifications(current => Math.max(0, current - 1));
  }, [token, role]);

  const pushSupported =
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window;

  const pushPermission = pushSupported
    ? Notification.permission
    : 'unsupported';

  const enablePushNotifications = useCallback(async () => {
    if (!token || role !== 'owner') {
      throw new Error('Only the owner can enable phone notifications.');
    }

    if (!pushSupported) {
      throw new Error('This browser does not support push notifications.');
    }

    if (!window.isSecureContext) {
      throw new Error('Push notifications require HTTPS or localhost.');
    }

    const permission = await Notification.requestPermission();

    if (permission !== 'granted') {
      throw new Error('Notification permission was not granted.');
    }

    const registration = await navigator.serviceWorker.register(
      '/service-worker.js'
    );

    await navigator.serviceWorker.ready;

    const keyResult = await request('/push/public-key');
    const publicKey = keyResult.publicKey;

    if (!publicKey) {
      throw new Error('The server did not provide a push public key.');
    }

    const padding = '='.repeat((4 - publicKey.length % 4) % 4);
    const base64 = (publicKey + padding)
      .replace(/-/g, '+')
      .replace(/_/g, '/');

    const rawKey = window.atob(base64);
    const applicationServerKey = Uint8Array.from(
      rawKey,
      character => character.charCodeAt(0)
    );

    let subscription = await registration.pushManager.getSubscription();

    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey
      });
    }

    await request('/push/subscribe', {
      method: 'POST',
      body: JSON.stringify(subscription.toJSON())
    }, token);

    return 'enabled';
  }, [token, role, pushSupported]);

  const disablePushNotifications = useCallback(async () => {
    if (!token || role !== 'owner') {
      throw new Error('Only the owner can disable phone notifications.');
    }

    const registration = await navigator.serviceWorker.getRegistration(
      '/service-worker.js'
    );

    if (!registration) return 'disabled';

    const subscription = await registration.pushManager.getSubscription();

    if (subscription) {
      await request('/push/unsubscribe', {
        method: 'DELETE',
        body: JSON.stringify({ endpoint: subscription.endpoint })
      }, token);

      await subscription.unsubscribe();
    }

    return 'disabled';
  }, [token, role]);


  const refreshData = useCallback(async () => {
    if (!token || !role) return;

    setLoading(true);
    setError('');

    try {
      await checkConnection();

      await Promise.all([
        loadProducts(),
        loadCategories(),
        loadSales(),
        role === 'owner' ? loadNotifications() : Promise.resolve([]),
        role === 'owner' ? loadSuppliers() : Promise.resolve([]),
        role === 'owner' ? loadPurchases() : Promise.resolve([])
      ]);
    } catch (err) {
      setError(err.message);

      if (err.message.includes('session has expired')) {
        logout();
      }
    } finally {
      setLoading(false);
    }
  }, [
    token,
    role,
    checkConnection,
    loadProducts,
    loadCategories,
    loadSales,
    loadNotifications,
    loadSuppliers,
    loadPurchases,
    logout
  ]);

  const login = useCallback(async (loginRole, credentials) => {
    setError('');

    const path = loginRole === 'owner'
      ? '/auth/login'
      : '/cashiers/login';

    const body = {
      password: credentials.password
    };

    const result = await request(path, {
      method: 'POST',
      body: JSON.stringify(body)
    });

    const newSession = {
      token: result.token,
      role: loginRole,
      user: result.user || {
        role: 'cashier',
        fullName: 'Shared Cashier'
      }
    };

    localStorage.setItem(SESSION_KEY, JSON.stringify(newSession));
    setSession(newSession);

    return newSession;
  }, []);

  const saveProduct = useCallback(async (data, productId = null) => {
    if (role !== 'owner') {
      throw new Error('Only the owner can manage products.');
    }

    const payload = {
      productCode: String(data.productCode ?? data.code ?? '').trim(),
      name: String(data.name ?? '').trim(),
      description: String(data.description ?? '').trim(),
      categoryId: data.categoryId,
      company: data.company,
      vehicleType: data.vehicleType ?? data.vehicle,
      compatibility: String(data.compatibility ?? '').trim(),
      buyingPrice: Number(data.buyingPrice ?? data.cost),
      sellingPrice: Number(data.sellingPrice ?? data.price),
      stockQuantity: Number(data.stockQuantity ?? data.stock),
      minimumStock: Number(data.minimumStock ?? data.min),
      supplierId: data.supplierId || null
    };

    const path = productId ? `/products/${productId}` : '/products';
    const method = productId ? 'PUT' : 'POST';

    let result;

    try {
      result = await request(
        path,
        {
          method,
          body: JSON.stringify(payload)
        },
        token
      );
    } catch (error) {
      if (
        productId ||
        error.code !== 'PRODUCT_MATCH_PRICE_DIFFERENCE' ||
        !error.product
      ) {
        throw error;
      }

      const matched = error.product;

      const updateBuyingPrice = window.confirm(
        `A matching product already exists:\n\n` +
        `${matched.name} (${matched.product_code})\n\n` +
        `Current buying price: KSh ${Number(matched.buying_price).toLocaleString()}\n` +
        `New buying price: KSh ${Number(matched.new_buying_price).toLocaleString()}\n\n` +
        `Do you want to update the buying price?\n\n` +
        `OK = Update the buying price.\n` +
        `Cancel = Keep the existing buying price.\n\n` +
        `Both choices will add the new stock quantity.`
      );

      result = await request(
        '/products',
        {
          method: 'POST',
          body: JSON.stringify({
            ...payload,
            matchDecision: {
              matchedProductId: matched.id,
              updateBuyingPrice
            }
          })
        },
        token
      );
    }

    await loadProducts();

    return mapProduct(result.product);
  }, [role, token, loadProducts]);

  const deactivateProduct = useCallback(async productId => {
    if (role !== 'owner') {
      throw new Error('Only the owner can deactivate products.');
    }

    const result = await request(
      `/products/${productId}/deactivate`,
      { method: 'PATCH' },
      token
    );

    await loadProducts();
    return result;
  }, [role, token, loadProducts]);

  const restockProduct = useCallback(async (productId, quantity) => {
    if (role !== 'owner') {
      throw new Error('Only the owner can restock products.');
    }

    const receivedQuantity = Number(quantity);

    if (!Number.isSafeInteger(receivedQuantity) || receivedQuantity <= 0) {
      throw new Error('Enter a valid positive whole-number quantity.');
    }

    const result = await request(
      `/products/${productId}/restock`,
      {
        method: 'POST',
        body: JSON.stringify({ quantity: receivedQuantity })
      },
      token
    );

    await loadProducts();
    return mapProduct(result.product);
  }, [role, token, loadProducts]);

  const deleteProduct = useCallback(async productId => {
    if (role !== 'owner') {
      throw new Error('Only the owner can delete products.');
    }

    const result = await request(
      `/products/${productId}`,
      { method: 'DELETE' },
      token
    );

    await loadProducts();
    return result;
  }, [role, token, loadProducts]);

  const completeSale = useCallback(async (items, payment = {}) => {
    if (role !== 'cashier') {
      throw new Error('Only the cashier session can complete POS sales.');
    }

    const paymentDetails = typeof payment === 'number' || typeof payment === 'string'
      ? { paymentMethod: 'Cash', amountPaid: payment }
      : payment;

    const paymentMethod = paymentDetails.paymentMethod || 'Cash';

    if (!['Cash', 'M-Pesa'].includes(paymentMethod)) {
      throw new Error('Select a valid payment method.');
    }

    const saleItems = (items || []).map(item => ({
      productId: item.productId ?? item.id,
      quantity: Number(item.qty ?? item.quantity)
    }));

    const payload = {
      clientTransactionId: crypto.randomUUID(),
      items: saleItems,
      paymentMethod,
      deviceId: getDeviceId()
    };

    if (paymentMethod === 'Cash') {
      payload.amountPaid = String(paymentDetails.amountPaid ?? '');
    } else {
      payload.mpesaTransactionCode = String(
        paymentDetails.mpesaTransactionCode ?? ''
      ).trim();
    }

    const result = await request('/sales', {
      method: 'POST',
      body: JSON.stringify(payload)
    }, token);

    await Promise.all([
      loadProducts(),
      loadSales()
    ]);

    return {
      ...mapSale(result.sale),
      duplicate: Boolean(result.duplicate)
    };
  }, [role, token, loadProducts, loadSales]);

  useEffect(() => {
    checkConnection();
  }, [checkConnection]);

  useEffect(() => {
    if (!token || !role) return;

    let cancelled = false;

    async function restoreSession() {
      try {
        if (role === 'owner') {
          const result = await request('/auth/me', {}, token);

          if (cancelled) return;

          const restored = {
            ...session,
            user: result.user
          };

          localStorage.setItem(SESSION_KEY, JSON.stringify(restored));
          setSession(restored);
        }

        await refreshData();
      } catch (err) {
        if (!cancelled) {
          logout();
          setError(err.message);
        }
      }
    }

    restoreSession();

    return () => {
      cancelled = true;
    };
  }, [token, role]); // Restore only when the login session changes.

  const value = useMemo(() => ({
    API_URL,
    products,
    setProducts,
    sales,
    categories,
    suppliers,
    purchases,
    notifications,
    unreadNotifications,
    user,
    role,
    session,
    token,
    connection,
    loading,
    error,
    setError,
    login,
    logout,
    refreshData,
    loadProducts,
    loadCategories,
    loadSuppliers,
    saveSupplier,
    deactivateSupplier,
    loadPurchases,
    loadPurchaseDetails,
    recordPurchase,
    loadSales,
    loadNotifications,
    markNotificationRead,
    pushSupported,
    pushPermission,
    enablePushNotifications,
    disablePushNotifications,
    saveProduct,
    deactivateProduct,
    restockProduct,
    deleteProduct,
    completeSale,
    net: connection,
    pending: 0,
    lastSync: 'Not applicable'
  }), [
    products,
    sales,
    categories,
    suppliers,
    purchases,
    notifications,
    unreadNotifications,
    user,
    role,
    session,
    token,
    connection,
    loading,
    error,
    login,
    logout,
    refreshData,
    loadProducts,
    loadCategories,
    loadSuppliers,
    saveSupplier,
    deactivateSupplier,
    loadPurchases,
    loadPurchaseDetails,
    recordPurchase,
    loadSales,
    loadNotifications,
    markNotificationRead,
    enablePushNotifications,
    disablePushNotifications,
    saveProduct,
    deactivateProduct,
    restockProduct,
    deleteProduct,
    completeSale
  ]);

  return (
    <Ctx.Provider value={value}>
      {children}
    </Ctx.Provider>
  );
}
