import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from './store';

export default function Login() {
  const [role, setRole] = useState('cashier');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login, connection } = useStore();
  const navigate = useNavigate();

  async function submit(e) {
    e.preventDefault();
    setError('');

    if (!password.trim()) {
      setError('Enter your password.');
      return;
    }

    setSubmitting(true);

    try {
      await login(role, { password });

      navigate(role === 'owner' ? '/owner' : '/pos', {
        replace: true
      });
    } catch (err) {
      setError(err.message || 'Login failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function changeRole(nextRole) {
    setRole(nextRole);
    setPassword('');
    setError('');
  }

  return (
    <div className="login">
      <form className="card" onSubmit={submit}>
        <img
          src="/faylam-logo.png"
          alt="FAYLAM SPARES Logo"
          style={{
            width: '110px',
            height: '110px',
            objectFit: 'contain',
            display: 'block',
            margin: '0 auto 12px'
          }}
        />

        <h1>FAYLAM SPARES</h1>

        <p>Motorcycle and Tuk-Tuk spare parts, 0715574662</p>

        <div className="row">
          <button
            type="button"
            className={role === 'owner' ? 'on' : ''}
            onClick={() => changeRole('owner')}
          >
            Owner
          </button>

          <button
            type="button"
            className={role === 'cashier' ? 'on' : ''}
            onClick={() => changeRole('cashier')}
          >
            Cashier
          </button>
        </div>

        <label>
          {role === 'owner' ? 'Owner password' : 'Cashier password'}
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Enter password"
            required
          />
        </label>

        {error && <p className="low">{error}</p>}

        {connection === 'offline' && (
          <p className="low">
            Server unavailable. Check that the backend is running.
          </p>
        )}

        <button
          className="primary"
          type="submit"
          disabled={submitting}
        >
          {submitting ? 'Signing in...' : 'Log in'}
        </button>

        <small>
          {role === 'owner'
            ? 'Enter your owner password to access the management dashboard.'
            : 'Enter the shared cashier password set by the owner.'}
        </small>
      </form>
    </div>
  );
}
