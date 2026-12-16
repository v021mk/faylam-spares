import { useMemo, useState } from 'react';
import { useStore } from './store';

export default function LowStock() {
  const { products, restockProduct, loading } = useStore();

  const [selectedProduct, setSelectedProduct] = useState(null);
  const [quantity, setQuantity] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const lowStockProducts = useMemo(
    () => products.filter(
      product => product.isActive && product.stock <= product.min
    ),
    [products]
  );

  function openRestock(product) {
    setSelectedProduct(product);
    setQuantity('');
    setError('');
    setSuccess('');
  }

  function closeRestock() {
    if (saving) return;

    setSelectedProduct(null);
    setQuantity('');
    setError('');
  }

  async function confirmRestock(event) {
    event.preventDefault();

    const received = Number(quantity);

    if (!Number.isSafeInteger(received) || received <= 0) {
      setError('Enter a positive whole-number quantity.');
      return;
    }

    try {
      setSaving(true);
      setError('');

      await restockProduct(selectedProduct.id, received);

      setSuccess(
        `${selectedProduct.name}: ${received} units added successfully.`
      );

      setSelectedProduct(null);
      setQuantity('');
    } catch (err) {
      setError(err.message || 'Could not restock this product.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="row">
        <div>
          <h1>Low-Stock Products</h1>
          <p>Products that need restocking.</p>
        </div>

        <span className="tag">
          {lowStockProducts.length} products
        </span>
      </div>

      {success && <p>{success}</p>}
      {error && !selectedProduct && <p className="low">{error}</p>}

      {loading && <p>Loading products...</p>}

      {!loading && lowStockProducts.length === 0 && (
        <div className="card">
          <h3>All stock levels are healthy!</h3>
          <p>There are currently no low-stock products.</p>
        </div>
      )}

      <div className="grid wide">
        {lowStockProducts.map(product => (
          <div className="card" key={product.id}>
            <b>{product.name}</b>{' '}
            <span className="tag">{product.code}</span>

            <p>{product.company} · {product.category}</p>

            <p>
              {product.vehicle}
              {product.compatibility
                ? `: ${product.compatibility}`
                : ''}
            </p>

            <p className="line low">
              Current stock: {product.stock}
              <span>Minimum: {product.min}</span>
            </p>

            <button
              type="button"
              className="primary"
              onClick={() => openRestock(product)}
            >
              Restock
            </button>
          </div>
        ))}
      </div>

      {selectedProduct && (
        <div className="modal">
          <form className="card" onSubmit={confirmRestock}>
            <h2>Restock Product</h2>

            <p><b>{selectedProduct.name}</b></p>
            <p>Model: {selectedProduct.code}</p>

            <label>
              How many have you restocked?
              <input
                type="number"
                min="1"
                step="1"
                required
                autoFocus
                value={quantity}
                onChange={event => setQuantity(event.target.value)}
                placeholder="Enter quantity received"
              />
            </label>

            {error && <p className="low">{error}</p>}

            <div className="row">
              <button
                type="button"
                onClick={closeRestock}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="primary"
                disabled={saving}
              >
                {saving ? 'Saving...' : 'Confirm Restock'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
