import { useMemo, useState } from 'react';
import { useStore, kes, time, total } from './store';
import { CompanyFilter, byCompany } from './Filters';
import Receipt from './Receipt';

function saleDateInKenya(value) {
  if (!value) return '';

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Nairobi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date(value));

  const get = type => parts.find(part => part.type === type)?.value;

  return `${get('year')}-${get('month')}-${get('day')}`;
}

export default function Sales() {
  const { sales, role, loading, loadSales } = useStore();

  const [company, setCompany] = useState('');
  const [date, setDate] = useState('');
  const [open, setOpen] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const shown = useMemo(() => {
    return sales.filter(sale => {
      const matchingItems = byCompany(sale.items, company);

      return (
        matchingItems.length > 0 &&
        (!date || saleDateInKenya(sale.date) === date)
      );
    });
  }, [sales, company, date]);

  async function refresh() {
    setError('');
    setRefreshing(true);

    try {
      await loadSales();
    } catch (err) {
      setError(err.message || 'Could not refresh sales.');
    } finally {
      setRefreshing(false);
    }
  }

  const filteredTotal = shown.reduce((sum, sale) => {
    return sum + total(byCompany(sale.items, company));
  }, 0);

  return (
    <>
      <h1>Sales history</h1>

      <div className="row">
        {role === 'owner' && (
          <CompanyFilter
            value={company}
            onChange={setCompany}
          />
        )}

        <input
          type="date"
          value={date}
          onChange={e => setDate(e.target.value)}
          aria-label="Sale date"
        />

        <button
          type="button"
          onClick={refresh}
          disabled={refreshing || loading}
        >
          {refreshing ? 'Refreshing...' : 'Refresh sales'}
        </button>
      </div>

      {error && <p className="low">{error}</p>}

      <div className="grid">
        <div className="card">
          <small>Transactions shown</small>
          <h2>{shown.length}</h2>
        </div>

        <div className="card">
          <small>Total sales shown</small>
          <h2>{kes(filteredTotal)}</h2>
        </div>
      </div>

      {!shown.length && (
        <p>No sales match these filters.</p>
      )}

      {!!shown.length && (
        <div className="card scroll">
          <table>
            <thead>
              <tr>
                <th>Transaction</th>
                <th>Date</th>
                <th>Payment</th>
                <th>M-Pesa code</th>
                <th>Total</th>
                <th>Cashier</th>
                <th>Receipt</th>
              </tr>
            </thead>

            <tbody>
              {shown.map(sale => {
                const matchingItems = byCompany(sale.items, company);
                const paymentMethod =
                  sale.method || sale.paymentMethod || 'Cash';

                const mpesaCode =
                  sale.mpesaTransactionCode ||
                  sale.mpesa_transaction_code ||
                  '';

                return (
                  <tr key={sale.id}>
                    <td>
                      {sale.transactionNumber || sale.id}
                    </td>

                    <td>{time(sale.date)}</td>

                    <td>{paymentMethod}</td>

                    <td>
                      {paymentMethod === 'M-Pesa'
                        ? mpesaCode || '—'
                        : '—'}
                    </td>

                    <td>
                      {kes(total(matchingItems))}
                    </td>

                    <td>{sale.cashierLabel}</td>

                    <td>
                      <button
                        type="button"
                        onClick={() => setOpen(sale)}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {open && (
        <Receipt
          sale={open}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}
