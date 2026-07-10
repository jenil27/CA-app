import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
 
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
 
export default function Register() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();
 
  function validate() {
    if (!fullName.trim()) return 'Please enter your full name.';
    if (!EMAIL_REGEX.test(email)) return 'Please enter a valid email address, like name@example.com.';
    if (password.length < 6) return 'Password must be at least 6 characters.';
    return '';
  }
 
  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
 
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
 
    setSubmitting(true);
    try {
      await register(fullName, email, password);
      setSuccess(true);
      setTimeout(() => navigate('/login'), 1200);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }
 
  return (
    <div className="auth-page">
      <form onSubmit={handleSubmit} noValidate className="auth-form">
        <h1>Create account</h1>
        {error && <p className="form-error">{error}</p>}
        {success && <p className="form-success">Account created — redirecting to login…</p>}
        <label>
          Full name
          <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </label>
        <label>
          Email
          <input type="text" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button type="submit" disabled={submitting}>
          {submitting ? 'Creating…' : 'Create account'}
        </button>
        <p>
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </form>
    </div>
  );
}