import { useMemo, useState } from 'react';
import { useStore } from './store';

const EMPTY_FORM = {
  name: '',
  phone: '',
  email: '',
  address: ''
};

export default function Suppliers() {
  const {
    suppliers,
    saveSupplier,
    deactivateSupplier
  } = useStore();

  const [query, setQuery] = useState('');
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const visibleSuppliers = useMemo(() => {
    const search = query.trim().toLowerCase();

    return suppliers.filter(supplier =>
      [
        supplier.name,
        supplier.phone,
        supplier.email,
        supplier.address
      ].join(' ').toLowerCase().includes(search)
    );
  }, [suppliers, query]);

  function openNew() {
    setError('');
    setForm({ ...EMPTY_FORM, isNew: true });
  }

  function openEdit(supplier) {
    setError('');
    setForm({
      id: supplier.id,
      isNew: false,
      name: supplier.name || '',
      phone: supplier.phone || '',
      email: supplier.email || '',
      address: supplier.address || ''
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

    if (!form.name.trim()) {
      setError('Enter the supplier name.');
      return;
    }

    if (form.name.trim().length < 2) {
      setError('Supplier name must contain at least 2 characters.');
      return;
    }

    setSaving(true);

    try {
      await saveSupplier(
        {
          name: form.name.trim(),
          phone: form.phone.trim(),
          email: form.email.trim(),
          address: form.address.trim()
        },
        form.isNew ? null : form.id
      );

      setForm(null);
    } catch (err) {
      setError(err.message || 'Could not save supplier.');
    } finally {
      setSaving(false);
    }
  }

  async function deactivate(supplier) {
    const confirmed = window.confirm(
      `Deactivate ${supplier.name}? It will no longer appear in active supplier lists.`
    );

    if (!confirmed) return;

    setError('');

    try {
      await deactivateSupplier(supplier.id);
    } catch (err) {
      setError(err.message || 'Could not deactivate supplier.');
    }
  }

  return (
    <>
      <h1>Suppliers</h1>

      <div className="row">
        <input
          placeholder="Search supplier name, phone or email"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />

        <button
          type="button"
          className="primary"
          onClick={openNew}
        >
          Add supplier
        </button>
      </div>

      {error && !form && <p className="low">{error}</p>}

      <section className="card">
        <h2>Registered suppliers ({visibleSuppliers.length})</h2>

        {!visibleSuppliers.length && (
          <p>
            {suppliers.length
              ? 'No suppliers match your search.'
              : 'No suppliers registered yet. Add your first supplier.'}
          </p>
        )}

        {visibleSuppliers.map(supplier => (
          <div className="line" key={supplier.id}>
            <div>
              <b>{supplier.name}</b>
              <small>
                {supplier.phone || 'No phone number'}
                {supplier.email ? ` · ${supplier.email}` : ''}
              </small>
              {supplier.address && (
                <small>{supplier.address}</small>
              )}
            </div>

            <div className="row">
              <button
                type="button"
                onClick={() => openEdit(supplier)}
              >
                Edit
              </button>

              <button
                type="button"
                onClick={() => deactivate(supplier)}
              >
                Deactivate
              </button>
            </div>
          </div>
        ))}
      </section>

      {form && (
        <div className="modal">
          <form className="card" onSubmit={save}>
            <h2>
              {form.isNew ? 'Register supplier' : 'Edit supplier'}
            </h2>

            <label>
              Supplier name *
              <input
                value={form.name}
                onChange={e => updateField('name', e.target.value)}
                placeholder="Enter supplier name"
                maxLength={150}
                required
              />
            </label>

            <label>
              Phone number
              <input
                type="tel"
                value={form.phone}
                onChange={e => updateField('phone', e.target.value)}
                placeholder="Supplier phone number"
                maxLength={20}
              />
            </label>

            <label>
              Email address
              <input
                type="email"
                value={form.email}
                onChange={e => updateField('email', e.target.value)}
                placeholder="Supplier email"
                maxLength={150}
              />
            </label>

            <label>
              Address
              <textarea
                value={form.address}
                onChange={e => updateField('address', e.target.value)}
                placeholder="Supplier location or address"
                maxLength={1000}
                rows={3}
              />
            </label>

            {error && <p className="low">{error}</p>}

            <div className="row">
              <button
                type="button"
                onClick={() => {
                  setForm(null);
                  setError('');
                }}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="primary"
                disabled={saving}
              >
                {saving ? 'Saving...' : 'Save supplier'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
