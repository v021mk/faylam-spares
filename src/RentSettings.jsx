
import { useEffect, useState } from 'react';
import { useStore } from './store';

export default function RentSettings() {
  const { API_URL, token } = useStore();

  const [amount, setAmount] = useState('16000');
  const [dueDay, setDueDay] = useState('3');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function loadSettings() {
      try {
        setLoading(true);
        setError('');

        const response = await fetch(`${API_URL}/rent`, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.message || 'Could not load rent settings.');
        }

        if (!cancelled) {
          setAmount(String(result.settings.amount));
          setDueDay(String(result.settings.dueDay));
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    if (token) loadSettings();

    return () => {
      cancelled = true;
    };
  }, [API_URL, token]);

  async function saveSettings(event) {
    event.preventDefault();

    const rentAmount = Number(amount);
    const rentDay = Number(dueDay);

    if (!Number.isFinite(rentAmount) || rentAmount <= 0) {
      setError('Enter a valid rent amount.');
      return;
    }

    if (!Number.isInteger(rentDay) || rentDay < 1 || rentDay > 31) {
      setError('Due day must be between 1 and 31.');
      return;
    }

    try {
      setSaving(true);
      setError('');
      setMessage('');

      const response = await fetch(`${API_URL}/rent`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          amount: rentAmount,
          dueDay: rentDay
        })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Could not save rent settings.');
      }

      setAmount(String(result.settings.amount));
      setDueDay(String(result.settings.dueDay));
      setMessage('Rent settings saved successfully.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const ordinal =
    Number(dueDay) === 1 ? '1st' :
    Number(dueDay) === 2 ? '2nd' :
    Number(dueDay) === 3 ? '3rd' :
    `${dueDay}th`;

  return (
    <div>
      <h1>Rent Settings</h1>
      <p className="muted">
        Manage the shop's monthly rent and automatic reminder.
      </p>

      <section className="card">
        <h2>Monthly Rent</h2>

        {loading ? (
          <p>Loading rent settings...</p>
        ) : (
          <form onSubmit={saveSettings}>
            <label htmlFor="rent-amount">Monthly rent amount (KSh)</label>
            <input
              id="rent-amount"
              type="number"
              min="1"
              step="0.01"
              value={amount}
              onChange={event => setAmount(event.target.value)}
              required
            />

            <label htmlFor="rent-due-day">Rent due day (1–31)</label>
            <input
              id="rent-due-day"
              type="number"
              min="1"
              max="31"
              step="1"
              value={dueDay}
              onChange={event => setDueDay(event.target.value)}
              required
            />

            <p>
              Reminder: Every month on the <strong>{ordinal}</strong>,
              at <strong>8:00 AM</strong> (East Africa Time).
            </p>

            <button className="primary" type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Rent Settings'}
            </button>
          </form>
        )}

        {error && <p className="low">{error}</p>}
        {message && <p>{message}</p>}
      </section>

      <section className="card">
        <h2>Automatic Rent Reminder</h2>
        <p>
          The owner receives an in-app notification and a browser push
          notification on the configured rent due date.
        </p>
        <p>
          Current reminder time: <strong>8:00 AM</strong>
        </p>
      </section>
    </div>
  );
}
