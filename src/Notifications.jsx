
import { useEffect, useState } from 'react';
import { Bell, CheckCheck, RefreshCw } from 'lucide-react';
import { useStore, time } from './store';

export default function Notifications() {
  const store = useStore();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function refreshNotifications() {
    setBusy(true);
    setMessage('');

    try {
      await store.loadNotifications();
    } catch (error) {
      setMessage(error.message || 'Could not load notifications.');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    refreshNotifications();
  }, []);

  async function markAsRead(id) {
    try {
      await store.markNotificationRead(id);
    } catch (error) {
      setMessage(error.message || 'Could not update notification.');
    }
  }

  async function handlePushToggle() {
    setBusy(true);
    setMessage('');

    try {
      if (store.pushPermission === 'granted') {
        await store.disablePushNotifications();
        setMessage('Phone notifications disabled on this device.');
      } else {
        await store.enablePushNotifications();
        setMessage('Phone notifications enabled on this device.');
      }
    } catch (error) {
      setMessage(error.message || 'Could not update phone notifications.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="line">
        <div>
          <h1>Notifications</h1>
          <p>
            {store.unreadNotifications} unread notification(s)
          </p>
        </div>

        <button
          type="button"
          onClick={refreshNotifications}
          disabled={busy}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      <section className="card">
        <h2>Phone notifications</h2>

        <p>
          {!store.pushSupported
            ? 'This browser does not support push notifications.'
            : store.pushPermission === 'granted'
              ? 'Notifications are enabled on this device.'
              : store.pushPermission === 'denied'
                ? 'Notifications are blocked. Change the site permission in browser settings.'
                : 'Enable notifications to receive FAYLAM SPARES alerts on this device.'}
        </p>

        {store.pushSupported && store.pushPermission !== 'denied' && (
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={handlePushToggle}
          >
            {busy
              ? 'Please wait...'
              : store.pushPermission === 'granted'
                ? 'Disable Phone Notifications'
                : 'Enable Phone Notifications'}
          </button>
        )}
      </section>

      {message && (
        <p role="status">{message}</p>
      )}

      <section className="card">
        <div className="line">
          <h2>Notification history</h2>
          <strong>{store.notifications.length} total</strong>
        </div>

        {!store.notifications.length ? (
          <div style={{ textAlign: 'center', padding: '30px 10px' }}>
            <Bell size={32} />
            <p>No notifications yet.</p>
          </div>
        ) : (
          store.notifications.map(notification => (
            <div
              key={notification.id}
              style={{
                padding: '14px 0',
                borderBottom: '1px solid #e5e7eb',
                opacity: notification.is_read ? 0.7 : 1
              }}
            >
              <div className="line">
                <strong>{notification.title}</strong>

                {!notification.is_read && (
                  <span style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    color: '#2563EB'
                  }}>
                    NEW
                  </span>
                )}
              </div>

              <p style={{ margin: '6px 0' }}>
                {notification.message}
              </p>

              <div className="line">
                <small>{time(notification.created_at)}</small>

                {!notification.is_read && (
                  <button
                    type="button"
                    onClick={() => markAsRead(notification.id)}
                  >
                    <CheckCheck size={16} />
                    Mark as read
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </section>
    </>
  );
}
