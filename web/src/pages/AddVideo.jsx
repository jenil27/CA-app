import { useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { api } from '../api/client';
 
export default function AddVideo() {
  const { courseId } = useParams();
  const [title, setTitle] = useState('');
  const [storageKey, setStorageKey] = useState('');
  const [orderIndex, setOrderIndex] = useState('0');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
 
  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess(false);
 
    if (!title.trim()) return setError('Title is required.');
    if (!storageKey.trim()) return setError('Storage key is required (e.g. test-videos/lecture1.mp4).');
 
    setSubmitting(true);
    try {
      await api.post(`/api/courses/${courseId}/videos`, {
        title,
        storageKey,
        orderIndex: Number(orderIndex) || 0,
      });
      setSuccess(true);
      setTitle('');
      setStorageKey('');
      setOrderIndex('0');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }
 
  return (
    <div className="page">
      <Link to={`/courses/${courseId}`} className="btn-link">← Back to course</Link>
      <form onSubmit={handleSubmit} noValidate className="auth-form" style={{ marginTop: '1.5rem' }}>
        <h1>Add video</h1>
        {error && <p className="form-error">{error}</p>}
        {success && <p className="form-success">Video added. Add another, or go back to the course.</p>}
        <label>
          Title
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label>
          Storage key (file path on server)
          <input type="text" value={storageKey} onChange={(e) => setStorageKey(e.target.value)} placeholder="test-videos/lecture1.mp4" />
        </label>
        <label>
          Order
          <input type="number" min="0" value={orderIndex} onChange={(e) => setOrderIndex(e.target.value)} />
        </label>
        <button type="submit" disabled={submitting}>
          {submitting ? 'Adding…' : 'Add video'}
        </button>
      </form>
      <button onClick={() => navigate(`/courses/${courseId}`)} className="btn-secondary" style={{ marginTop: '1rem' }}>
        Done adding videos
      </button>
    </div>
  );
}