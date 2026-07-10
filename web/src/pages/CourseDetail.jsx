import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
 
export default function CourseDetail() {
  const { courseId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [enrolling, setEnrolling] = useState(false);
 
  function loadCourse() {
    api.get(`/api/courses/${courseId}`, { auth: !!user })
      .then(setData)
      .catch((err) => setError(err.message));
  }
 
  useEffect(() => {
    loadCourse();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId]);
 
  async function handleEnroll() {
    if (!user) {
      navigate('/login');
      return;
    }
 
    setEnrolling(true);
    setError('');
    try {
      const order = await api.post('/api/payments/create-order', { courseId });
 
      const razorpayOptions = {
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amountInPaise,
        currency: order.currency,
        name: 'CA Education Platform',
        description: data.course.title,
        handler: async (response) => {
          try {
            await api.post('/api/payments/verify', {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            loadCourse();
          } catch (err) {
            setError('Payment verification failed: ' + err.message);
          }
        },
        theme: { color: '#2b5d5a' },
      };
 
      const rzp = new window.Razorpay(razorpayOptions);
      rzp.open();
    } catch (err) {
      setError(err.message);
    } finally {
      setEnrolling(false);
    }
  }
 
  if (error) return <div className="page"><p className="form-error">{error}</p></div>;
  if (!data) return <div className="page"><p>Loading…</p></div>;
 
  const { course, isEnrolled, videos } = data;
  const isFacultyOwner = user && (user.role === 'faculty' || user.role === 'admin');
 
  return (
    <div className="page">
      <Link to="/courses" className="btn-link">← Back to courses</Link>
      <h1 style={{ marginTop: '1rem' }}>{course.title}</h1>
      <p>{course.description}</p>
      {!isEnrolled && <p className="course-price">₹{(course.price_in_paise / 100).toFixed(0)}</p>}
 
      {!isEnrolled && (
        <button onClick={handleEnroll} disabled={enrolling} className="btn-primary">
          {enrolling ? 'Opening checkout…' : 'Enroll now'}
        </button>
      )}
 
      {isFacultyOwner && (
        <div style={{ display: 'flex', gap: '0.75rem', margin: '1rem 0' }}>
          <Link to={`/faculty/courses/${courseId}/add-video`} className="btn-secondary">+ Add video</Link>
          <Link to={`/faculty/courses/${courseId}/quiz`} className="btn-secondary">+ Manage quiz</Link>
        </div>
      )}
 
      <h2>Videos</h2>
      <ul className="video-list">
        {videos.map((video) => (
          <li key={video.id || video.title}>
            {isEnrolled ? (
              <a onClick={() => navigate(`/watch/${video.id}`)} className="video-link">
                ▶ {video.title}
              </a>
            ) : (
              <span className="video-locked">🔒 {video.title}</span>
            )}
          </li>
        ))}
        {videos.length === 0 && <li>No videos added yet.</li>}
      </ul>
 
      {isEnrolled && (
        <div style={{ marginTop: '1.5rem' }}>
          <Link to={`/courses/${courseId}/quiz`} className="btn-primary" style={{ textDecoration: 'none', display: 'inline-block' }}>
            Take the quiz
          </Link>
        </div>
      )}
    </div>
  );
}