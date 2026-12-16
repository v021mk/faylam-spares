import { useMemo, useState } from 'react';
import { useStore, kes } from './store';
import { COMPANIES, CompanyFilter } from './Filters';

const EMPTY_FORM = {
  productCode: '',
  name: '',
  description: '',
  categoryId: '',
  company: '',
  vehicleType: 'Motorcycle',
  compatibility: '',
  buyingPrice: '',
  sellingPrice: '',
  stockQuantity: '',
  minimumStock: '2',
  supplierId: ''
};

export default function Products() {
  const {
    products,
    categories,
    suppliers,
    saveProduct,
    deactivateProduct,
    deleteProduct,
    loading
  } = useStore();

  const [query, setQuery] = useState('');
  const [company, setCompany] = useState('');
  const [category, setCategory] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const visibleProducts = useMemo(() => {
    const search = query.toLowerCase().trim();

    return products.filter(product => {
      const matchesCompany =
        !company || product.company === company;

      const matchesCategory =
        !category || product.categoryId === category;

      const matchesLowStock =
        !lowOnly || product.stock <= product.min;

      const matchesSearch =
        !search ||
        [
          product.name,
          product.code,
          product.category,
          product.company,
          product.vehicle,
          product.model,
          product.compatibility,
          product.supplier
        ].join(' ').toLowerCase().includes(search);

      return (
        matchesCompany &&
        matchesCategory &&
        matchesLowStock &&
        matchesSearch
      );
    });
  }, [products, query, company, category, lowOnly]);

  function openNewProduct() {
    setError('');
    setForm({
      ...EMPTY_FORM,
      isNew: true
    });
  }

  function openEditProduct(product) {
    setError('');

    setForm({
      id: product.id,
      isNew: false,
      productCode: product.productCode,
      name: product.name,
      description: product.description,
      categoryId: product.categoryId,
      company: product.company,
      vehicleType: product.vehicleType,
      compatibility: product.compatibility,
      buyingPrice: String(product.buyingPrice),
      sellingPrice: String(product.sellingPrice),
      stockQuantity: String(product.stockQuantity),
      minimumStock: String(product.minimumStock),
      supplierId: product.supplierId || ''
    });
  }

  function updateField(field, value) {
    setForm(current => ({
      ...current,
      [field]: value
    }));
  }

  async function save(e) {
    e.preventDefault();
    setError('');

    if (!form.categoryId) {
      setError('Please select a product category.');
      return;
    }

    if (!form.company) {
      setError('Please select a company.');
      return;
    }

    if (!form.productCode.trim()) {
      setError('Enter the product code or vehicle model.');
      return;
    }

    if (!form.name.trim()) {
      setError('Enter the spare part name.');
      return;
    }

    const buyingPrice = Number(form.buyingPrice);
    const sellingPrice = Number(form.sellingPrice);
    const stockQuantity = Number(form.stockQuantity);
    const minimumStock = Number(form.minimumStock);

    if (
      !Number.isFinite(buyingPrice) ||
      !Number.isFinite(sellingPrice) ||
      buyingPrice < 0 ||
      sellingPrice < 0
    ) {
      setError('Enter valid buying and selling prices.');
      return;
    }

    if (
      !Number.isInteger(stockQuantity) ||
      !Number.isInteger(minimumStock) ||
      stockQuantity < 0 ||
      minimumStock < 0
    ) {
      setError('Stock quantities must be whole numbers of zero or more.');
      return;
    }

    const payload = {
      ...form,
      buyingPrice,
      sellingPrice,
      stockQuantity,
      minimumStock
    };

    setSaving(true);

    try {
      await saveProduct(payload, form.isNew ? null : form.id);
      setForm(null);
    } catch (err) {
      setError(err.message || 'Could not save the product.');
    } finally {
      setSaving(false);
    }
  }

  async function deactivate(product) {
    const confirmed = window.confirm(
      `Deactivate ${product.name}? It will no longer be available for sale.`
    );

    if (!confirmed) return;

    setError('');

    try {
      await deactivateProduct(product.id);
    } catch (err) {
      setError(err.message || 'Could not deactivate the product.');
    }
  }

  async function removeProduct(product) {
    const confirmed = window.confirm(
      `Permanently delete ${product.name}? This cannot be undone.\n\n` +
      `Products with sales, purchase, or stock history cannot be deleted.`
    );

    if (!confirmed) return;

    setError('');

    try {
      await deleteProduct(product.id);
    } catch (err) {
      setError(err.message || 'Could not permanently delete the product.');
    }
  }

  return (
    <>
      <h1>Products</h1>

      <div className="row">
        <input
          placeholder="Search name, model or compatibility"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />

        <CompanyFilter
          value={company}
          onChange={setCompany}
        />

        <select
          value={category}
          onChange={e => setCategory(e.target.value)}
          aria-label="Category"
        >
          <option value="">All categories</option>
          {categories.map(item => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>

        <button
          type="button"
          className={lowOnly ? 'on' : ''}
          onClick={() => setLowOnly(value => !value)}
        >
          Low stock
        </button>

        <button
          type="button"
          className="primary"
          onClick={openNewProduct}
        >
          Add product
        </button>
      </div>

      {error && !form && <p className="low">{error}</p>}

      <p>
        Showing {visibleProducts.length} of {products.length} products
      </p>

      {loading && <p>Loading products...</p>}

      <div className="grid wide">
        {visibleProducts.map(product => (
          <div className="card" key={product.id}>
            <b>{product.name}</b>{' '}
            <span className="tag">{product.code}</span>

            {!product.isActive && (
              <span className="tag">Inactive</span>
            )}

            <p>
              {product.company} · {product.category}
            </p>

            <p>
              {product.vehicle}
              {product.compatibility
                ? `: ${product.compatibility}`
                : ''}
            </p>

            <p className="line">
              Buy {kes(product.cost)}
              <span>Sell {kes(product.price)}</span>
            </p>

            <p className={'line ' + (
              product.stock <= product.min ? 'low' : ''
            )}>
              Stock {product.stock}
              <span>Minimum {product.min}</span>
            </p>

            {product.supplier && (
              <p>Supplier: {product.supplier}</p>
            )}

            {product.isActive && (
              <div className="row">
                <button
                  type="button"
                  onClick={() => openEditProduct(product)}
                >
                  Edit
                </button>

                <button
                  type="button"
                  onClick={() => deactivate(product)}
                >
                  Deactivate
                </button>
              </div>
            )}

          </div>
        ))}
      </div>

      {!visibleProducts.length && (
        <div className="card">
          No products match your search.
        </div>
      )}

      {form && (
        <div className="modal">
          <form className="card" onSubmit={save}>
            <h2>
              {form.isNew ? 'Register product' : 'Edit product'}
            </h2>

            <label>
              Product Code / Model
              <input
                required
                maxLength="80"
                value={form.productCode}
                onChange={e =>
                  updateField('productCode', e.target.value)
                }
                placeholder="e.g. CG125"
              />
            </label>

            <small>
              This is the vehicle/model reference. The same code can be
              used for different spare parts.
            </small>

            <label>
              Product Name
              <input
                required
                maxLength="200"
                value={form.name}
                onChange={e =>
                  updateField('name', e.target.value)
                }
                placeholder="e.g. Clutch Plate"
              />
            </label>

            <label>
              Category
              <select
                required
                value={form.categoryId}
                onChange={e =>
                  updateField('categoryId', e.target.value)
                }
              >
                <option value="">Choose category</option>
                {categories.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Company
              <select
                required
                value={form.company}
                onChange={e =>
                  updateField('company', e.target.value)
                }
              >
                <option value="">Choose company</option>
                {COMPANIES.map(item => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Vehicle Compatibility
              <select
                required
                value={form.vehicleType}
                onChange={e =>
                  updateField('vehicleType', e.target.value)
                }
              >
                <option value="Motorcycle">Motorcycle</option>
                <option value="Tuk-Tuk">Tuk-Tuk</option>
                <option value="Both">Both</option>
              </select>
            </label>

            <label>
              Compatibility Details
              <input
                maxLength="1000"
                value={form.compatibility}
                onChange={e =>
                  updateField('compatibility', e.target.value)
                }
                placeholder="e.g. Honda CG125, CG150"
              />
            </label>

            <label>
              Buying Price (KES)
              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={form.buyingPrice}
                onChange={e =>
                  updateField('buyingPrice', e.target.value)
                }
              />
            </label>

            <label>
              Selling Price (KES)
              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={form.sellingPrice}
                onChange={e =>
                  updateField('sellingPrice', e.target.value)
                }
              />
            </label>

            {Number(form.sellingPrice) < Number(form.buyingPrice) &&
              form.sellingPrice !== '' &&
              form.buyingPrice !== '' && (
                <p className="low">
                  Warning: Selling price is below buying price.
                </p>
              )}

            <label>
              Stock Quantity
              <input
                required
                type="number"
                min="0"
                step="1"
                value={form.stockQuantity}
                onChange={e =>
                  updateField('stockQuantity', e.target.value)
                }
              />
            </label>

            <label>
              Minimum Stock
              <input
                required
                type="number"
                min="0"
                step="1"
                value={form.minimumStock}
                onChange={e =>
                  updateField('minimumStock', e.target.value)
                }
              />
            </label>

            <label>
              Supplier
              <select
                value={form.supplierId}
                onChange={e =>
                  updateField('supplierId', e.target.value)
                }
              >
                <option value="">No supplier selected</option>
                {suppliers.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Description (Optional)
              <textarea
                maxLength="5000"
                value={form.description}
                onChange={e =>
                  updateField('description', e.target.value)
                }
                placeholder="Additional product information"
              />
            </label>

            {error && <p className="low">{error}</p>}

            <div className="row">
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setForm(null);
                  setError('');
                }}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="primary"
                disabled={saving}
              >
                {saving
                  ? 'Saving...'
                  : form.isNew
                    ? 'Register product'
                    : 'Save changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
