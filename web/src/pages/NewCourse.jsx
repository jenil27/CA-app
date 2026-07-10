import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../api/client';
 
export default function NewCourse() {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priceInRupees, setPriceInRupees] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
 
  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
 
    if (!title.trim()) return setError('Title is required.');
    if (!priceInRupees || Number(priceInRupees) <= 0) return setError('Enter a valid price.');
 
    setSubmitting(true);
    try {
      const data = await api.post('/api/courses', {
        title,
        description,
        priceInRupees: Number(priceInRupees),
      });
      navigate(`/courses/${data.course.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }
 
  return (
    <div className="page">
      <Link to="/courses" className="btn-link">← Back to courses</Link>
      <form onSubmit={handleSubmit} noValidate className="auth-form" style={{ marginTop: '1.5rem' }}>
        <h1>New course</h1>
        {error && <p className="form-error">{error}</p>}
        <label>
          Title
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label>
          Description
          <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <label>
          Price (₹)
          <input type="number" min="0" value={priceInRupees} onChange={(e) => setPriceInRupees(e.target.value)} />
        </label>
        <button type="submit" disabled={submitting}>
          {submitting ? 'Creating…' : 'Create course'}
        </button>
      </form>
    </div>
  );
}