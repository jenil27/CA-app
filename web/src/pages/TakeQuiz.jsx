import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../api/client';
 
export default function TakeQuiz() {
  const { courseId } = useParams();
  const [quizId, setQuizId] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [attemptsRemaining, setAttemptsRemaining] = useState(null);
  const [passPercentage, setPassPercentage] = useState(null);
  const [answers, setAnswers] = useState({});
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
 
  useEffect(() => {
    async function load() {
      try {
        const quizRef = await api.get(`/api/courses/${courseId}/quiz`);
        const quizFull = await api.get(`/api/quizzes/${quizRef.quiz.id}`);
        setQuizId(quizRef.quiz.id);
        setQuestions(quizFull.questions);
        setAttemptsRemaining(quizFull.attemptsRemaining);
        setPassPercentage(quizFull.quiz.passPercentage);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [courseId]);
 
  function selectOption(questionId, optionId) {
    setAnswers((prev) => ({ ...prev, [questionId]: optionId }));
  }
 
  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
 
    if (Object.keys(answers).length < questions.length) {
      setError('Please answer every question before submitting.');
      return;
    }
 
    setSubmitting(true);
    try {
      const payload = {
        answers: Object.entries(answers).map(([questionId, selectedOptionId]) => ({
          questionId,
          selectedOptionId,
        })),
      };
      const data = await api.post(`/api/quizzes/${quizId}/submit`, payload);
      setResult(data.attempt);
      setAttemptsRemaining(data.attemptsRemaining);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }
 
  if (loading) return <div className="page"><p>Loading quiz…</p></div>;
 
  if (error && !questions.length) {
    return (
      <div className="page">
        <Link to={`/courses/${courseId}`} className="btn-link">← Back to course</Link>
        <p className="form-error" style={{ marginTop: '1rem' }}>{error}</p>
      </div>
    );
  }
 
  return (
    <div className="page">
      <Link to={`/courses/${courseId}`} className="btn-link">← Back to course</Link>
      <h1 style={{ marginTop: '1rem' }}>Quiz</h1>
      <p>Pass mark: {passPercentage}% · Attempts remaining: {attemptsRemaining}</p>
 
      {result ? (
        <div className={result.passed ? 'form-success' : 'form-error'} style={{ padding: '1rem', borderRadius: '8px' }}>
          <h2 style={{ margin: '0 0 0.5rem 0' }}>{result.passed ? 'Passed!' : 'Not quite — try again'}</h2>
          <p style={{ margin: 0 }}>Score: {result.scorePercentage}%</p>
          {!result.passed && attemptsRemaining > 0 && (
            <button onClick={() => { setResult(null); setAnswers({}); }} className="btn-secondary" style={{ marginTop: '1rem' }}>
              Retake quiz
            </button>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate>
          {error && <p className="form-error">{error}</p>}
          {questions.map((q, idx) => (
            <div key={q.id} className="auth-form" style={{ marginBottom: '1rem' }}>
              <p style={{ fontWeight: 600 }}>{idx + 1}. {q.questionText}</p>
              {q.options.map((opt) => (
                <label key={opt.id} style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
                  <input
                    type="radio"
                    name={`question-${q.id}`}
                    checked={answers[q.id] === opt.id}
                    onChange={() => selectOption(q.id, opt.id)}
                  />
                  {opt.option_text}
                </label>
              ))}
            </div>
          ))}
          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? 'Submitting…' : 'Submit quiz'}
          </button>
        </form>
      )}
    </div>
  );
}