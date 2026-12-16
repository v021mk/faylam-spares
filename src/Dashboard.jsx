
import { Link } from 'react-router-dom';
import { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';

import { CompanyFilter, byCompany } from './Filters';
import { useStore, kes, total, profit, time } from './store';

function kenyaDate(value) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Nairobi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date(value));
}

export default function Dashboard() {
  const store = useStore();
  const [company, setCompany] = useState('');

  const products = useMemo(
    () => byCompany(
      store.products.filter(product => product.isActive),
      company
    ),
    [store.products, company]
  );

  const sales = useMemo(
    () => store.sales
      .map(sale => ({
        ...sale,
        items: byCompany(sale.items, company)
      }))
      .filter(sale => sale.items.length),
    [store.sales, company]
  );

  const days = useMemo(() => {
    const result = [];

    for (let back = 6; back >= 0; back--) {
      const date = new Date();
      date.setDate(date.getDate() - back);

      const dateKey = kenyaDate(date);

      const dailySales = sales.filter(
        sale => kenyaDate(sale.date) === dateKey
      );

      result.push({
        dateKey,
        day: new Intl.DateTimeFormat('en-KE', {
          timeZone: 'Africa/Nairobi',
          weekday: 'short'
        }).format(date),
        Revenue: dailySales.reduce(
          (sum, sale) => sum + total(sale.items),
          0
        ),
        Profit: dailySales.reduce(
          (sum, sale) => sum + profit(sale.items),
          0
        )
      });
    }

    return result;
  }, [sales]);

  const todayKey = kenyaDate(new Date());

  const todaySales = sales.filter(
    sale => kenyaDate(sale.date) === todayKey
  );

  const revenue7Days = days.reduce(
    (sum, day) => sum + day.Revenue,
    0
  );

  const grossProfit7Days = days.reduce(
    (sum, day) => sum + day.Profit,
    0
  );

  const lowStock = products.filter(
    product => product.isActive && product.stock <= product.min
  );

  const unitsInStock = products.reduce(
    (sum, product) => sum + product.stock,
    0
  );

  const bestSellers = useMemo(() => {
    const sold = new Map();

    sales.forEach(sale => {
      sale.items.forEach(item => {
        const id = item.productId || item.name;
        const current = sold.get(id) || {
          name: item.name,
          code: item.code,
          quantity: 0
        };

        current.quantity += item.qty;
        sold.set(id, current);
      });
    });

    return [...sold.values()]
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);
  }, [sales]);

  const stats = [
    ["Today's revenue", kes(todaySales.reduce(
      (sum, sale) => sum + total(sale.items),
      0
    ))],
    ['Revenue · 7 days', kes(revenue7Days)],
    ['Gross profit · 7 days', kes(grossProfit7Days)],
    ['Transactions · 7 days', sales.filter(
      sale => days.some(day => day.dateKey === kenyaDate(sale.date))
    ).length],
    ['Active products', products.length],
    ['Units in stock', unitsInStock],
    ['Low-stock products', lowStock.length]
  ];

  return (
    <>
      <h1>Owner Overview</h1>

      <div className="row">
        <CompanyFilter
          value={company}
          onChange={setCompany}
        />
      </div>

      {store.error && (
        <p className="low">{store.error}</p>
      )}

      <section
        style={{
          margin: '20px 0',
          padding: '20px',
          borderRadius: '14px',
          border: `2px solid ${lowStock.length ? '#D92D20' : '#16A34A'}`,
          background: lowStock.length ? '#FFF0ED' : '#ECFDF3',
          color: lowStock.length ? '#8A1C13' : '#166534',
          boxShadow: lowStock.length
            ? '0 4px 16px rgba(217,45,32,0.16)'
            : 'none'
        }}
      >
        {lowStock.length > 0 ? (
          <>
            <h2 style={{
              margin: 0,
              fontSize: '22px',
              fontWeight: 900,
              color: '#B42318'
            }}>
              LAMIDA, WE HAVE LOW STOCK!
            </h2>

            <p style={{
              margin: '8px 0 14px',
              fontWeight: 700
            }}>
              {lowStock.length} product{lowStock.length === 1 ? '' : 's'} need{lowStock.length === 1 ? 's' : ''} restocking.
            </p>

            <Link
              to="/owner/low-stock"
              className="primary"
              style={{
                display: 'inline-block',
                padding: '12px 18px',
                textDecoration: 'none',
                fontWeight: 800
              }}
            >
              View Low-Stock Products →
            </Link>
          </>
        ) : (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px'
          }}>
            <span style={{ fontSize: '30px' }}>✓</span>
            <div>
              <h2 style={{ margin: 0 }}>
                ALL STOCK LEVELS HEALTHY
              </h2>
              <p style={{ margin: '5px 0 0' }}>
                No products have reached their minimum stock level.
              </p>
            </div>
          </div>
        )}
      </section>

      <div className="grid">
        {stats.map(([label, value]) => (
          <div className="card" key={label}>
            <small>{label}</small>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      <section className="card">
        <h2>Revenue and gross profit · Last 7 days</h2>

        <ResponsiveContainer width="100%" height={250}>
          <BarChart data={days}>
            <XAxis dataKey="day" />
            <YAxis width={55} />
            <Tooltip formatter={value => kes(value)} />
            <Legend />
            <Bar
              dataKey="Revenue"
              fill="#0F1E3D"
              radius={[4, 4, 0, 0]}
            />
            <Bar
              dataKey="Profit"
              fill="#F26B1D"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </section>

      <div className="grid wide">
        <section className="card">
          <h2>Best sellers · 7 days</h2>

          {!bestSellers.length && (
            <p>No sales recorded in the loaded records.</p>
          )}

          {bestSellers.map((item, index) => (
            <p className="line" key={item.code + index}>
              <span>
                {item.name}
                <small>{item.code}</small>
              </span>
              <span>{item.quantity} sold</span>
            </p>
          ))}
        </section>

        <section className="card">
          <h2>Recent sales</h2>

          {!sales.length && (
            <p>No sales recorded yet.</p>
          )}

          {sales.slice(0, 5).map(sale => (
            <p className="line" key={sale.id}>
              <span>
                {sale.transactionNumber || sale.id}
                <small>{time(sale.date)}</small>
              </span>
              <b>{kes(total(sale.items))}</b>
            </p>
          ))}
        </section>
      </div>
    </>
  );
}
