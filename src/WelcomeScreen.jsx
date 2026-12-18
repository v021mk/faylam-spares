import { useEffect, useRef, useState } from 'react';

export default function WelcomeScreen({ onComplete }) {
  const videoRef = useRef(null);
  const [started, setStarted] = useState(false);
  const [error, setError] = useState('');

  async function startVideo() {
    try {
      setError('');
      const video = videoRef.current;
      video.currentTime = 0;
      video.muted = false;
      await video.play();
      setStarted(true);
    } catch {
      setError('Unable to play the video. Please try again.');
    }
  }

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const finish = () => onComplete();
    video.addEventListener('ended', finish);

    return () => video.removeEventListener('ended', finish);
  }, [onComplete]);

  return (
    <div className="welcome-screen">
      <video
        ref={videoRef}
        className="welcome-video"
        src="/faylam-welcome-10s-no-logo-with-sound.mp4"
        playsInline
        preload="auto"
        controls={false}
      />

      {!started && (
        <div className="welcome-overlay">
          <img src="/faylam-logo.png" alt="FAYLAM SPARES" />
          <h1>FAYLAM SPARES</h1>
          <p>Quality Spares. Smooth Rides.</p>
          <button onClick={startVideo}>Enter Website</button>
          {error && <p role="alert">{error}</p>}
        </div>
      )}

      {started && (
        <div className="welcome-skip">
          <button onClick={onComplete}>Skip Intro</button>
        </div>
      )}
    </div>
  );
}
