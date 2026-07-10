import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../api/client';
 
export default function Watch() {
  const { videoId } = useParams();
  const [streamUrl, setStreamUrl] = useState(null);
  const [error, setError] = useState('');
 
  useEffect(() => {
    api.get(`/api/videos/${videoId}/request-access`)
      .then((data) => setStreamUrl(`http://localhost:4000${data.streamUrl}`))
      .catch((err) => setError(err.message));
  }, [videoId]);
 
  return (
    <div className="page">
      <Link to="/courses" className="btn-link">← Back to courses</Link>
      {error && <p className="form-error">{error}</p>}
      {streamUrl && (
        <video controls autoPlay style={{ width: '100%', maxWidth: '900px', marginTop: '1rem' }}>
          <source src={streamUrl} type="video/mp4" />
        </video>
      )}
      {!streamUrl && !error && <p>Loading video…</p>}
    </div>
  );
}