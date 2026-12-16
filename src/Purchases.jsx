import { useEffect, useMemo, useState } from 'react';
import { useStore, kes } from './store';

const emptyItem = () => ({
  productId: '',
  quantity: '1',
  unitCost: ''
});

function formatDate(value) {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('en-KE', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Africa/Nairobi'
  }).format(date);
}

function getPurchaseNumber(purchase) {
  return purchase.purchase_number || purchase.purchaseNumber || '—';
}

function getSupplierName(purchase) {
  return purchase.supplier_name || purchase.supplierName || 'Unknown supplier';
}

function getPurchaseTotal(purchase) {
  return Number(purchase.total_amount ?? purchase.totalAmount ?? 0);
}

export default function Purchases() {
  const {
    products = [],
    suppliers = [],
    purchases = [],
    loadPurchases,
    loadPurchaseDetails,
    recordPurchase
  } = useStore();

  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [supplierId, setSupplierId] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState([emptyItem()]);
  const [saving, setSaving] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [selectedPurchase, setSelectedPurchase] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const activeProducts = useMemo(
    () => products.filter(product => product.isActive !== false),
    [products]
  );

  const totalAmount = useMemo(
    () => items.reduce((total, item) => {
      const quantity = Number(item.quantity);
      const unitCost = Number(item.unitCost);

      if (
        Number.isInteger(quantity) &&
        quantity > 0 &&
        Number.isFinite(unitCost) &&
        unitCost >= 0
      ) {
        return total + quantity * unitCost;
      }

      return total;
    }, 0),
    [items]
  );

  useEffect(() => {
    let active = true;

    async function fetchHistory() {
      setLoadingHistory(true);
      setError('');

      try {
        await loadPurchases();
      } catch (err) {
        if (active) {
          setError(err.message || 'Could not load purchase history.');
        }
      } finally {
        if (active) setLoadingHistory(false);
      }
    }

    fetchHistory();

    return () => {
      active = false;
    };
  }, [loadPurchases]);

  function resetForm() {
    setSupplierId('');
    setInvoiceNumber('');
    setNotes('');
    setItems([emptyItem()]);
    setError('');
  }

  function closeForm() {
    if (saving) return;
    setShowForm(false);
    resetForm();
  }

  function updateItem(index, field, value) {
    setItems(current => current.map((item, itemIndex) => {
      if (itemIndex !== index) return item;

      if (field === 'productId') {
        const product = activeProducts.find(
          entry => entry.id === value
        );

        return {
          ...item,
          productId: value,
          unitCost: product
            ? String(product.cost ?? product.buyingPrice ?? '')
            : ''
        };
      }

      return { ...item, [field]: value };
    }));
  }

  function addItem() {
    setItems(current => [...current, emptyItem()]);
  }

  function removeItem(index) {
    setItems(current => {
      if (current.length === 1) return [emptyItem()];
      return current.filter((_, itemIndex) => itemIndex !== index);
    });
  }

  async function submitPurchase(event) {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!supplierId) {
      setError('Please select a supplier.');
      return;
    }

    if (items.length === 0) {
      setError('Add at least one product.');
      return;
    }

    const productIds = items.map(item => item.productId);

    if (productIds.some(id => !id)) {
      setError('Select a product for every purchase row.');
      return;
    }

    if (new Set(productIds).size !== productIds.length) {
      setError('A product can only appear once in a purchase. Increase its quantity instead.');
      return;
    }

    for (const item of items) {
      const quantity = Number(item.quantity);
      const unitCost = Number(item.unitCost);

      if (!Number.isInteger(quantity) || quantity < 1) {
        setError('Every product quantity must be a whole number greater than zero.');
        return;
      }

      if (
        item.unitCost.trim() === '' ||
        !Number.isFinite(unitCost) ||
        unitCost < 0 ||
        !/^\d+(\.\d{1,2})?$/.test(item.unitCost.trim())
      ) {
        setError('Enter a valid buying price with no more than two decimal places.');
        return;
      }
    }

    setSaving(true);

    try {
      await recordPurchase({
        supplierId,
        invoiceNumber,
        notes,
        items: items.map(item => ({
          productId: item.productId,
          quantity: Number(item.quantity),
          unitCost: item.unitCost.trim()
        }))
      });

      setShowForm(false);
      resetForm();
      setSuccess('Purchase recorded successfully. Stock quantities have been updated.');
      await loadPurchases(search);
    } catch (err) {
      setError(err.message || 'Could not record this purchase.');
    } finally {
      setSaving(false);
    }
  }

  async function searchPurchases(event) {
    event.preventDefault();
    setError('');
    setLoadingHistory(true);

    try {
      await loadPurchases(search.trim());
    } catch (err) {
      setError(err.message || 'Could not search purchase history.');
    } finally {
      setLoadingHistory(false);
    }
  }

  async function viewPurchase(purchase) {
    setError('');
    setLoadingDetails(true);
    setSelectedPurchase(null);

    try {
      const details = await loadPurchaseDetails(purchase.id);
      setSelectedPurchase(details);
    } catch (err) {
      setError(err.message || 'Could not load purchase details.');
    } finally {
      setLoadingDetails(false);
    }
  }

  const detailItems = selectedPurchase?.items || [];

  return (
    <div>
      <div className="row" style={{ justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ marginBottom: 4 }}>Purchases</h2>
          <p style={{ marginTop: 0, color: '#667085' }}>
            Record stock received from suppliers and track purchase history.
          </p>
        </div>

        <button
          type="button"
          className="primary"
          onClick={() => {
            setError('');
            setSuccess('');
            setShowForm(true);
          }}
        >
          + Record Purchase
        </button>
      </div>

      {error && (
        <div className="card" style={{ color: '#A32D2D', marginBottom: 12 }}>
          {error}
        </div>
      )}

      {success && (
        <div className="card" style={{ color: '#18794E', marginBottom: 12 }}>
          {success}
        </div>
      )}

      <div className="grid" style={{ marginBottom: 16 }}>
        <div className="card">
          <div style={{ color: '#667085', fontSize: 13 }}>Recorded purchases</div>
          <h2 style={{ marginBottom: 0 }}>{purchases.length}</h2>
        </div>

        <div className="card">
          <div style={{ color: '#667085', fontSize: 13 }}>Purchase value shown</div>
          <h2 style={{ marginBottom: 0 }}>
            {kes(purchases.reduce((sum, purchase) => sum + getPurchaseTotal(purchase), 0))}
          </h2>
        </div>
      </div>

      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <h3 style={{ marginTop: 0 }}>Purchase history</h3>

          <form
            onSubmit={searchPurchases}
            className="row"
            style={{ gap: 8, flexWrap: 'wrap' }}
          >
            <input
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Search purchases..."
              aria-label="Search purchases"
            />
            <button type="submit" className="primary" disabled={loadingHistory}>
              Search
            </button>
            <button
              type="button"
              className="low"
              disabled={loadingHistory}
              onClick={async () => {
                setSearch('');
                setLoadingHistory(true);
                try {
                  await loadPurchases('');
                } catch (err) {
                  setError(err.message || 'Could not load purchases.');
                } finally {
                  setLoadingHistory(false);
                }
              }}
            >
              Clear
            </button>
          </form>
        </div>

        <div className="scroll">
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 720 }}>
            <thead>
              <tr>
                <th align="left">Purchase number</th>
                <th align="left">Supplier</th>
                <th align="left">Date</th>
                <th align="left">Invoice</th>
                <th align="right">Items</th>
                <th align="right">Total</th>
                <th align="right">Details</th>
              </tr>
            </thead>

            <tbody>
              {purchases.map(purchase => (
                <tr key={purchase.id}>
                  <td>{getPurchaseNumber(purchase)}</td>
                  <td>{getSupplierName(purchase)}</td>
                  <td>{formatDate(purchase.purchased_at || purchase.purchasedAt)}</td>
                  <td>{purchase.invoice_number || purchase.invoiceNumber || '—'}</td>
                  <td align="right">{purchase.item_count ?? purchase.itemCount ?? 0}</td>
                  <td align="right">{kes(getPurchaseTotal(purchase))}</td>
                  <td align="right">
                    <button
                      type="button"
                      className="low"
                      onClick={() => viewPurchase(purchase)}
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}

              {!loadingHistory && purchases.length === 0 && (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: 24, color: '#667085' }}>
                    No purchases found. Record your first purchase to get started.
                  </td>
                </tr>
              )}

              {loadingHistory && (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: 24 }}>
                    Loading purchase history...
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <div className="modal">
          <div className="card" style={{ width: '100%', maxWidth: 850, maxHeight: '85vh', overflowY: 'auto' }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <h2 style={{ marginTop: 0 }}>Record a purchase</h2>
              <button type="button" className="low" onClick={closeForm} disabled={saving}>
                Close
              </button>
            </div>

            <form onSubmit={submitPurchase}>
              <div className="grid">
                <label>
                  Supplier *
                  <select
                    value={supplierId}
                    onChange={event => setSupplierId(event.target.value)}
                    required
                    style={{ width: '100%', marginTop: 6 }}
                  >
                    <option value="">Select supplier</option>
                    {suppliers.map(supplier => (
                      <option key={supplier.id} value={supplier.id}>
                        {supplier.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Supplier invoice number
                  <input
                    value={invoiceNumber}
                    onChange={event => setInvoiceNumber(event.target.value)}
                    maxLength={100}
                    placeholder="Optional invoice number"
                    style={{ width: '100%', marginTop: 6 }}
                  />
                </label>
              </div>

              <div className="line" />

              <div className="row" style={{ justifyContent: 'space-between' }}>
                <h3>Products received</h3>
                <button type="button" className="low" onClick={addItem}>
                  + Add product
                </button>
              </div>

              {items.map((item, index) => {
                const quantity = Number(item.quantity);
                const unitCost = Number(item.unitCost);
                const lineTotal =
                  Number.isInteger(quantity) &&
                  quantity > 0 &&
                  Number.isFinite(unitCost) &&
                  unitCost >= 0
                    ? quantity * unitCost
                    : 0;

                const selectedProduct = activeProducts.find(
                  product => product.id === item.productId
                );

                return (
                  <div
                    className="card"
                    key={index}
                    style={{ marginBottom: 12, background: '#F8FAFC' }}
                  >
                    <div className="row" style={{ justifyContent: 'space-between' }}>
                      <strong>Product {index + 1}</strong>
                      <button
                        type="button"
                        className="low"
                        onClick={() => removeItem(index)}
                      >
                        Remove
                      </button>
                    </div>

                    <label style={{ display: 'block', marginBottom: 10 }}>
                      Product *
                      <select
                        value={item.productId}
                        onChange={event => updateItem(index, 'productId', event.target.value)}
                        required
                        style={{ width: '100%', marginTop: 6 }}
                      >
                        <option value="">Select product</option>
                        {activeProducts
                          .filter(product =>
                            product.id === item.productId ||
                            !items.some((other, otherIndex) =>
                              otherIndex !== index && other.productId === product.id
                            )
                          )
                          .map(product => (
                            <option key={product.id} value={product.id}>
                              {product.name} · {product.code || product.productCode || 'No model code'}
                              {' '} (Stock: {product.stock ?? product.stockQuantity ?? 0})
                            </option>
                          ))}
                      </select>
                    </label>

                    <div className="grid">
                      <label>
                        Quantity *
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={item.quantity}
                          onChange={event => updateItem(index, 'quantity', event.target.value)}
                          required
                          style={{ width: '100%', marginTop: 6 }}
                        />
                      </label>

                      <label>
                        Buying price per item (KSh) *
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.unitCost}
                          onChange={event => updateItem(index, 'unitCost', event.target.value)}
                          required
                          placeholder="e.g. 250"
                          style={{ width: '100%', marginTop: 6 }}
                        />
                      </label>
                    </div>

                    {selectedProduct && (
                      <p style={{ marginBottom: 0, textAlign: 'right' }}>
                        Line total: <strong>{kes(lineTotal)}</strong>
                      </p>
                    )}
                  </div>
                );
              })}

              {activeProducts.length === 0 && (
                <p style={{ color: '#A32D2D' }}>
                  There are no active products. Add products before recording a purchase.
                </p>
              )}

              {suppliers.length === 0 && (
                <p style={{ color: '#A32D2D' }}>
                  There are no active suppliers. Add a supplier before recording a purchase.
                </p>
              )}

              <label style={{ display: 'block', marginTop: 12 }}>
                Notes
                <textarea
                  value={notes}
                  onChange={event => setNotes(event.target.value)}
                  maxLength={2000}
                  rows={3}
                  placeholder="Optional purchase notes"
                  style={{ width: '100%', marginTop: 6 }}
                />
              </label>

              <div className="card" style={{ marginTop: 14 }}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <strong>Purchase total</strong>
                  <h2 style={{ margin: 0 }}>{kes(totalAmount)}</h2>
                </div>
              </div>

              {error && (
                <p style={{ color: '#A32D2D' }}>{error}</p>
              )}

              <div className="row" style={{ justifyContent: 'flex-end', marginTop: 16 }}>
                <button type="button" className="low" onClick={closeForm} disabled={saving}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary"
                  disabled={saving || activeProducts.length === 0 || suppliers.length === 0}
                >
                  {saving ? 'Saving purchase...' : 'Save purchase'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {(selectedPurchase || loadingDetails) && (
        <div className="modal">
          <div className="card" style={{ width: '100%', maxWidth: 750, maxHeight: '85vh', overflowY: 'auto' }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <h2 style={{ marginTop: 0 }}>Purchase details</h2>
              <button
                type="button"
                className="low"
                onClick={() => setSelectedPurchase(null)}
              >
                Close
              </button>
            </div>

            {loadingDetails && <p>Loading purchase details...</p>}

            {selectedPurchase && (
              <>
                <div className="grid">
                  <div>
                    <small>Purchase number</small>
                    <p><strong>{getPurchaseNumber(selectedPurchase)}</strong></p>
                  </div>
                  <div>
                    <small>Supplier</small>
                    <p><strong>{getSupplierName(selectedPurchase)}</strong></p>
                  </div>
                  <div>
                    <small>Date</small>
                    <p><strong>{formatDate(selectedPurchase.purchased_at || selectedPurchase.purchasedAt)}</strong></p>
                  </div>
                  <div>
                    <small>Invoice number</small>
                    <p><strong>{selectedPurchase.invoice_number || '—'}</strong></p>
                  </div>
                </div>

                {selectedPurchase.supplier_phone && (
                  <p>Supplier phone: {selectedPurchase.supplier_phone}</p>
                )}

                {selectedPurchase.notes && (
                  <p>Notes: {selectedPurchase.notes}</p>
                )}

                <div className="scroll">
                  <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 500 }}>
                    <thead>
                      <tr>
                        <th align="left">Product</th>
                        <th align="right">Quantity</th>
                        <th align="right">Unit cost</th>
                        <th align="right">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailItems.map((item, index) => (
                        <tr key={`${item.productId || item.product_id || index}`}>
                          <td>
                            {item.productName || item.product_name || 'Product'}
                            {(item.productCode || item.product_code) &&
                              ` · ${item.productCode || item.product_code}`}
                          </td>
                          <td align="right">{item.quantity}</td>
                          <td align="right">{kes(item.unitCost ?? item.unit_cost ?? 0)}</td>
                          <td align="right">{kes(item.lineTotal ?? item.line_total ?? 0)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="row" style={{ justifyContent: 'space-between', marginTop: 16 }}>
                  <strong>Purchase total</strong>
                  <h2 style={{ margin: 0 }}>
                    {kes(getPurchaseTotal(selectedPurchase))}
                  </h2>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
