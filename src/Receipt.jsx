import { kes, time, total } from './store';

export default function Receipt({ sale, onClose }) {
  const transactionNumber =
    sale.transactionNumber || sale.id;

  const paymentMethod =
    sale.method || sale.paymentMethod || 'Cash';

  const mpesaCode =
    sale.mpesaTransactionCode || sale.mpesa_transaction_code || '';

  const amountPaid = Number(
    sale.amountPaid ?? sale.received ?? 0
  );

  const changeAmount = Number(
    sale.changeAmount ?? sale.change ?? 0
  );

  const saleTotal = Number(
    sale.totalAmount ?? sale.total ?? total(sale.items)
  );

  return (
    <div className="modal">
      <div className="card receipt">
        <div style={{ textAlign: 'center' }}>
          <img
            src="/faylam-logo.png"
            alt="FAYLAM SPARES logo"
            style={{
              width: '110px',
              height: '110px',
              objectFit: 'contain',
              margin: '0 auto 8px'
            }}
          />

          <h2>FAYLAM SPARES</h2>

          <p>Motorcycle and Tuk-Tuk Spare Parts</p>

          <small>0715574662</small>
        </div>

        <hr />

        <p>
          <b>Receipt:</b>
          <br />
          {transactionNumber}
        </p>

        <p>
          <b>Date:</b>
          <br />
          {time(sale.soldAt || sale.date)}
        </p>

        <hr />

        <h3>Items purchased</h3>

        {sale.items.map((item, index) => (
          <div key={item.id || item.productId || index}>
            <p className="line">
              <span>
                {item.qty ?? item.quantity} × {item.name || item.productName}
              </span>

              <span>
                {kes(
                  Number(item.qty ?? item.quantity) *
                  Number(item.price ?? item.unitPrice)
                )}
              </span>
            </p>

            <small>
              Model: {item.code || item.productCode || '—'}
            </small>
          </div>
        ))}

        <hr />

        <p className="line">
          <b>Total</b>
          <b>{kes(saleTotal)}</b>
        </p>

        <p className="line">
          Payment method
          <span>{paymentMethod}</span>
        </p>

        {paymentMethod === 'M-Pesa' ? (
          <p className="line">
            M-Pesa transaction code
            <b>{mpesaCode || '—'}</b>
          </p>
        ) : (
          <>
            <p className="line">
              Cash received
              <span>{kes(amountPaid)}</span>
            </p>

            <p className="line">
              Change
              <b>{kes(changeAmount)}</b>
            </p>
          </>
        )}

        <hr />

        <p className="receipt-footer">
          Thank you for shopping with FAYLAM SPARES.
        </p>

        <div className="row no-print">
          <button
            type="button"
            onClick={() => window.print()}
          >
            Print receipt
          </button>

          <button
            type="button"
            className="primary"
            onClick={onClose}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
