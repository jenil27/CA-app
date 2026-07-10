import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
 
export default function Courses() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { user, logout } = useAuth();
 
  useEffect(() => {
    api.get('/api/courses', { auth: false })
      .then((data) => setCourses(data.courses))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);
 
  return (
    <div className="page">
      <header className="page-header">
        <h1>Courses</h1>
        <div className="page-header-right">
          <span>{user?.fullName} ({user?.role})</span>
          {(user?.role === 'faculty' || user?.role === 'admin') && (
            <Link to="/faculty/new-course" className="btn-secondary">+ New course</Link>
          )}
          <button onClick={logout} className="btn-link">Log out</button>
        </div>
      </header>
 
      {loading && <p>Loading courses…</p>}
      {error && <p className="form-error">{error}</p>}
 
      <div className="course-grid">
        {courses.map((course) => (
          <Link to={`/courses/${course.id}`} key={course.id} className="course-card">
            <h2>{course.title}</h2>
            <p>{course.description}</p>
            <p className="course-price">₹{(course.price_in_paise / 100).toFixed(0)}</p>
          </Link>
        ))}
        {!loading && courses.length === 0 && <p>No courses available yet.</p>}
      </div>
    </div>
  );
}