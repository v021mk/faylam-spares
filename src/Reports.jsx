import { useCallback, useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import { useStore, kes } from './store';

function kenyaDate(date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Nairobi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);

  const get = type => parts.find(part => part.type === type)?.value;

  return `${get('year')}-${get('month')}-${get('day')}`;
}

function shiftDate(dateString, days) {
  const date = new Date(`${dateString}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function money(value) {
  return kes(Number(value || 0));
}

function dateLabel(value) {
  if (!value) return '—';

  return new Intl.DateTimeFormat('en-KE', {
    timeZone: 'Africa/Nairobi',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(new Date(value));
}

function Metric({ label, value, detail }) {
  return (
    <div className="card">
      <small>{label}</small>
      <h2 style={{ marginTop: 8, fontSize: 23 }}>{value}</h2>
      {detail && (
        <small style={{ display: 'block', marginTop: 6 }}>
          {detail}
        </small>
      )}
    </div>
  );
}

export default function Reports() {
  const { API_URL, token, role } = useStore();

  const today = kenyaDate(new Date());

  const [preset, setPreset] = useState('monthly');
  const [startDate, setStartDate] = useState(
    `${today.slice(0, 7)}-01`
  );
  const [endDate, setEndDate] = useState(today);
  const [reports, setReports] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReports = useCallback(async () => {
    if (role !== 'owner' || !token) {
      setError('Only the owner can view reports.');
      setLoading(false);
      return;
    }

    if (!startDate || !endDate || startDate > endDate) {
      setError('Please select a valid date range.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const params = new URLSearchParams({
        startDate,
        endDate
      });

      const response = await fetch(
        `${API_URL}/reports?${params.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || 'Could not retrieve reports.'
        );
      }

      setReports(result.reports);
    } catch (err) {
      setError(err.message || 'Could not retrieve reports.');
      setReports(null);
    } finally {
      setLoading(false);
    }
  }, [API_URL, token, role, startDate, endDate]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  function choosePreset(value) {
    const current = kenyaDate(new Date());

    setPreset(value);
    setEndDate(current);

    if (value === 'daily') {
      setStartDate(current);
    } else if (value === 'weekly') {
      setStartDate(shiftDate(current, -6));
    } else if (value === 'monthly') {
      setStartDate(`${current.slice(0, 7)}-01`);
    }
  }

  if (role !== 'owner') {
    return <p className="low">Only the owner can view reports.</p>;
  }

  const sales = reports?.sales;
  const summary = sales?.summary;
  const purchases = reports?.purchases;
  const stock = reports?.stock;

  const chartData = (sales?.daily || []).map(item => ({
    day: dateLabel(item.sale_date),
    Revenue: Number(item.revenue || 0),
    'Gross profit': Number(item.gross_profit || 0)
  }));

  const estimatedCompanyData = (sales?.byCompany || []).some(
    item => item.company_source === 'estimated_from_current_product'
  );

  return (
    <>
      <h1>Business Reports</h1>
      <p style={{ marginTop: 0, color: '#667085' }}>
        Sales, profitability, purchases and current stock performance.
      </p>

      <section className="card">
        <h2>Report period</h2>

        <div className="row">
          {[
            ['daily', 'Today'],
            ['weekly', 'Last 7 days'],
            ['monthly', 'This month']
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={preset === value ? 'on' : ''}
              onClick={() => choosePreset(value)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid wide" style={{ marginTop: 12 }}>
          <label>
            Start date
            <input
              type="date"
              value={startDate}
              max={endDate}
              onChange={event => {
                setPreset('custom');
                setStartDate(event.target.value);
              }}
            />
          </label>

          <label>
            End date
            <input
              type="date"
              value={endDate}
              min={startDate}
              max={today}
              onChange={event => {
                setPreset('custom');
                setEndDate(event.target.value);
              }}
            />
          </label>
        </div>

        <div className="row">
          <button
            type="button"
            className="primary"
            onClick={loadReports}
            disabled={loading}
          >
            {loading ? 'Loading...' : 'Refresh reports'}
          </button>

          <small>Timezone: Africa/Nairobi</small>
        </div>
      </section>

      {error && (
        <section className="card" style={{ marginTop: 12 }}>
          <p className="low">{error}</p>
          <button type="button" onClick={loadReports}>
            Try again
          </button>
        </section>
      )}

      {loading && !reports && (
        <p>Loading business reports...</p>
      )}

      {reports && (
        <>
          <section style={{ marginTop: 18 }}>
            <h2>Sales overview</h2>

            <div className="grid">
              <Metric
                label="Total revenue"
                value={money(summary.revenue)}
              />
              <Metric
                label="Transactions"
                value={Number(summary.transactions || 0).toLocaleString('en-KE')}
              />
              <Metric
                label="Average sale"
                value={money(summary.average_sale)}
              />
              <Metric
                label="Units sold"
                value={Number(summary.units_sold || 0).toLocaleString('en-KE')}
              />
              <Metric
                label="Cost of goods sold"
                value={money(summary.cost_of_goods_sold)}
              />
              <Metric
                label="Gross profit"
                value={money(summary.gross_profit)}
                detail="Revenue minus cost of goods sold"
              />
            </div>
          </section>

          <section className="card" style={{ marginTop: 16 }}>
            <h2>Daily revenue and gross profit</h2>

            {!chartData.length ? (
              <p>No sales recorded in this period.</p>
            ) : (
              <div style={{ width: '100%', height: 300 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <XAxis dataKey="day" />
                    <YAxis width={65} />
                    <Tooltip formatter={value => money(value)} />
                    <Legend />
                    <Bar
                      dataKey="Revenue"
                      fill="#0F1E3D"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="Gross profit"
                      fill="#F26B1D"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          <section className="card" style={{ marginTop: 16 }}>
            <h2>Sales by company</h2>

            {estimatedCompanyData && (
              <p style={{
                padding: 10,
                background: '#FFF4E5',
                borderRadius: 8,
                color: '#854D0E'
              }}>
                Some historical company figures are estimates based on
                the products' current company assignments. They are not
                confirmed historical records.
              </p>
            )}

            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Company</th>
                    <th>Transactions</th>
                    <th>Units</th>
                    <th>Revenue</th>
                    <th>Cost</th>
                    <th>Gross profit</th>
                  </tr>
                </thead>
                <tbody>
                  {(sales.byCompany || []).map(item => (
                    <tr key={item.company}>
                      <td>
                        <strong style={{ fontSize: 15 }}>
                          {item.company}
                        </strong>
                        {item.company_source === 'estimated_from_current_product' && (
                          <small style={{ display: 'block' }}>Estimated</small>
                        )}
                      </td>
                      <td>{item.transactions}</td>
                      <td>{item.units_sold}</td>
                      <td>{money(item.revenue)}</td>
                      <td>{money(item.cost_of_goods_sold)}</td>
                      <td>{money(item.gross_profit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <small>
              Company transaction counts can overlap when a sale contains
              products from both companies.
            </small>
          </section>

          <section style={{ marginTop: 18 }}>
            <h2>Purchases</h2>

            <div className="grid">
              <Metric
                label="Number of purchases"
                value={purchases.summary.purchases}
              />
              <Metric
                label="Total purchased"
                value={money(purchases.summary.total_purchased)}
              />
            </div>

            <section className="card" style={{ marginTop: 12 }}>
              <h2>Purchases by supplier</h2>

              {!purchases.bySupplier.length ? (
                <p>No purchases recorded in this period.</p>
              ) : (
                <div className="scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Supplier</th>
                        <th>Purchases</th>
                        <th>Total amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {purchases.bySupplier.map(item => (
                        <tr key={item.supplier_id || item.supplier_name}>
                          <td>{item.supplier_name}</td>
                          <td>{item.purchases}</td>
                          <td>{money(item.total_purchased)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </section>

          <section style={{ marginTop: 18 }}>
            <h2>Current stock overview</h2>
            <p style={{ color: '#667085' }}>
              These figures show current stock, regardless of the selected
              sales report period.
            </p>

            <div className="grid">
              <Metric
                label="Active products"
                value={stock.summary.active_products}
              />
              <Metric
                label="Units in stock"
                value={stock.summary.units_in_stock}
              />
              <Metric
                label="Stock value"
                value={money(stock.summary.stock_value)}
              />
              <Metric
                label="Low-stock products"
                value={stock.summary.low_stock_products}
              />
              <Metric
                label="Out-of-stock products"
                value={stock.summary.out_of_stock_products}
              />
            </div>

            <section className="card" style={{ marginTop: 12 }}>
              <h2>Stock by company</h2>

              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Company</th>
                      <th>Products</th>
                      <th>Units</th>
                      <th>Stock value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stock.byCompany.map(item => (
                      <tr key={item.company}>
                        <td>{item.company}</td>
                        <td>{item.products}</td>
                        <td>{item.units_in_stock}</td>
                        <td>{money(item.stock_value)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </section>
        </>
      )}
    </>
  );
}
