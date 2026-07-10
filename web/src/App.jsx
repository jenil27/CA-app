import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Register from './pages/Register';
import Courses from './pages/Courses';
import CourseDetail from './pages/CourseDetail';
import Watch from './pages/Watch';
import NewCourse from './pages/NewCourse';
import AddVideo from './pages/AddVideo';
import ManageQuiz from './pages/ManageQuiz';
import TakeQuiz from './pages/TakeQuiz';
 
function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) return <p style={{ padding: '2rem' }}>Loading…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/courses" replace />;
  return children;
}
 
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/courses" element={<Courses />} />
      <Route path="/courses/:courseId" element={<CourseDetail />} />
      <Route
        path="/watch/:videoId"
        element={
          <ProtectedRoute>
            <Watch />
          </ProtectedRoute>
        }
      />
      <Route
        path="/courses/:courseId/quiz"
        element={
          <ProtectedRoute>
            <TakeQuiz />
          </ProtectedRoute>
        }
      />
      <Route
        path="/faculty/new-course"
        element={
          <ProtectedRoute roles={['faculty', 'admin']}>
            <NewCourse />
          </ProtectedRoute>
        }
      />
      <Route
        path="/faculty/courses/:courseId/add-video"
        element={
          <ProtectedRoute roles={['faculty', 'admin']}>
            <AddVideo />
          </ProtectedRoute>
        }
      />
      <Route
        path="/faculty/courses/:courseId/quiz"
        element={
          <ProtectedRoute roles={['faculty', 'admin']}>
            <ManageQuiz />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/courses" replace />} />
    </Routes>
  );
}