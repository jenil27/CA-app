import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
 
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
 
export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
 
  function validate() {
    if (!EMAIL_REGEX.test(email)) return 'Please enter a valid email address, like name@example.com.';
    if (!password) return 'Please enter your password.';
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
      await login(email, password);
      navigate('/courses');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }
 
  return (
    <div className="auth-page">
      <form onSubmit={handleSubmit} noValidate className="auth-form">
        <h1>Log in</h1>
        {error && <p className="form-error">{error}</p>}
        <label>
          Email
          <input type="text" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button type="submit" disabled={submitting}>
          {submitting ? 'Logging in…' : 'Log in'}
        </button>
        <p>
          No account? <Link to="/register">Register</Link>
        </p>
      </form>
    </div>
  );
}