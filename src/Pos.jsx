import { useMemo, useState } from 'react';
import { Package, Minus, Plus, Trash2 } from 'lucide-react';
import { useStore, kes, total } from './store';
import { CompanyFilter } from './Filters';
import Receipt from './Receipt';

export default function Pos() {
  const {
    products,
    categories,
    completeSale,
    loading
  } = useStore();

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [company, setCompany] = useState('');
  const [cart, setCart] = useState([]);
  const [paying, setPaying] = useState(false);
  const [amountPaid, setAmountPaid] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');
  const [processing, setProcessing] = useState(false);

  const due = total(cart);
  const changeDue = Math.max(0, Number(amountPaid || 0) - due);

  const shown = useMemo(() => {
    const search = query.trim().toLowerCase();

    return products.filter(product => {
      const matchesCompany =
        !company || product.company === company;

      const matchesCategory =
        !category || product.category === category;

      const matchesSearch =
        !search ||
        [
          product.name,
          product.code,
          product.category,
          product.company,
          product.vehicle,
          product.compatibility
        ].join(' ').toLowerCase().includes(search);

      return matchesCompany && matchesCategory && matchesSearch;
    });
  }, [products, query, category, company]);

  function changeQuantity(product, step) {
    setError('');

    setCart(current => {
      const existing = current.find(
        item => item.productId === product.id
      );

      const currentQuantity = existing?.qty || 0;
      const nextQuantity = currentQuantity + step;

      if (nextQuantity <= 0) {
        return current.filter(
          item => item.productId !== product.id
        );
      }

      if (nextQuantity > product.stock) {
        setError(
          `Only ${product.stock} units of ${product.name} are available.`
        );
        return current;
      }

      if (existing) {
        return current.map(item =>
          item.productId === product.id
            ? { ...item, qty: nextQuantity }
            : item
        );
      }

      return [
        ...current,
        {
          productId: product.id,
          code: product.code,
          name: product.name,
          price: product.price,
          cost: product.cost,
          company: product.company,
          qty: 1
        }
      ];
    });
  }

  async function finish(e) {
    e.preventDefault();
    setError('');

    if (!cart.length) {
      setError('Add at least one product to the cart.');
      return;
    }

    if (!Number.isFinite(Number(amountPaid)) ||
        Number(amountPaid) < due) {
      setError('Cash received must cover the sale total.');
      return;
    }

    setProcessing(true);

    try {
      const completed = await completeSale(
        cart.map(item => ({
          productId: item.productId,
          qty: item.qty
        })),
        Number(amountPaid)
      );

      setReceipt(completed);
      setCart([]);
      setAmountPaid('');
      setPaying(false);
    } catch (err) {
      setError(
        err.message || 'Sale could not be completed. Please try again.'
      );
    } finally {
      setProcessing(false);
    }
  }

  function cancelPayment() {
    setPaying(false);
    setAmountPaid('');
    setError('');
  }

  return (
    <div className="pos">
      <div>
        <h1>Point of Sale</h1>

        <input
          autoFocus
          placeholder="Search spare part, product code or model"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />

        <div className="row">
          <CompanyFilter
            value={company}
            onChange={setCompany}
          />

          <button
            type="button"
            className={!category ? 'on' : ''}
            onClick={() => setCategory('')}
          >
            All categories
          </button>

          {categories.map(item => (
            <button
              type="button"
              key={item.id}
              className={category === item.name ? 'on' : ''}
              onClick={() => setCategory(
                category === item.name ? '' : item.name
              )}
            >
              {item.name}
            </button>
          ))}
        </div>

        {error && <p className="low">{error}</p>}

        {loading && <p>Loading products...</p>}

        <div className="grid">
          {shown.map(product => (
            <button
              type="button"
              className="card product"
              key={product.id}
              disabled={!product.isActive || product.stock <= 0 || processing}
              onClick={() => changeQuantity(product, 1)}
            >
              <span className="img">
                <Package size={32} />
              </span>

              <b>{product.name}</b>

              <span className="tag">{product.code}</span>

              <small>
                {product.company} · {product.vehicle}
              </small>

              {product.compatibility && (
                <small>{product.compatibility}</small>
              )}

              <strong>{kes(product.price)}</strong>

              <small className={
                product.stock <= product.min ? 'low' : ''
              }>
                {product.stock <= 0
                  ? 'Out of stock'
                  : product.stock <= product.min
                    ? `Low stock: ${product.stock} left`
                    : `${product.stock} in stock`}
              </small>
            </button>
          ))}

          {!shown.length && (
            <p>No products match your search.</p>
          )}
        </div>
      </div>

      <aside className="card">
        <h2>Cart</h2>

        {!cart.length && (
          <p>Select a spare part to start a sale.</p>
        )}

        {cart.map(item => (
          <div key={item.productId}>
            <p className="line">
              {item.name}
              <b>{kes(item.price * item.qty)}</b>
            </p>

            <small>{item.code}</small>

            <div className="row">
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={processing}
                onClick={() => {
                  const product = products.find(
                    p => p.id === item.productId
                  );
                  if (product) changeQuantity(product, -1);
                }}
              >
                <Minus size={14} />
              </button>

              {item.qty}

              <button
                type="button"
                aria-label="Increase quantity"
                disabled={processing}
                onClick={() => {
                  const product = products.find(
                    p => p.id === item.productId
                  );
                  if (product) changeQuantity(product, 1);
                }}
              >
                <Plus size={14} />
              </button>

              <small>at {kes(item.price)}</small>

              <button
                type="button"
                aria-label="Remove item"
                disabled={processing}
                onClick={() => {
                  setCart(current =>
                    current.filter(
                      product => product.productId !== item.productId
                    )
                  );
                }}
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}

        <p className="line total">
          Total
          <strong>{kes(due)}</strong>
        </p>

        {!paying ? (
          <button
            type="button"
            className="primary"
            disabled={!cart.length || processing}
            onClick={() => {
              setError('');
              setPaying(true);
            }}
          >
            Take payment
          </button>
        ) : (
          cart.length > 0 && (
            <form onSubmit={finish}>
              <h3>Cash payment</h3>

              <label>
                Cash received (KES)
                <input
                  autoFocus
                  required
                  min={due}
                  step="0.01"
                  type="number"
                  value={amountPaid}
                  onChange={e => setAmountPaid(e.target.value)}
                  placeholder="Enter amount received"
                />
              </label>

              <p className="line">
                Change
                <b>{kes(changeDue)}</b>
              </p>

              {error && <p className="low">{error}</p>}

              <button
                type="submit"
                className="primary"
                disabled={
                  processing ||
                  !amountPaid ||
                  Number(amountPaid) < due
                }
              >
                {processing ? 'Processing sale...' : 'Complete sale'}
              </button>

              <button
                type="button"
                disabled={processing}
                onClick={cancelPayment}
              >
                Back
              </button>
            </form>
          )
        )}
      </aside>

      {receipt && (
        <Receipt
          sale={receipt}
          onClose={() => setReceipt(null)}
        />
      )}
    </div>
  );
}
