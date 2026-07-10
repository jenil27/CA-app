import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../api/client';
 
const emptyOption = () => ({ text: '', isCorrect: false });
 
export default function ManageQuiz() {
  const { courseId } = useParams();
  const [quizId, setQuizId] = useState(null);
  const [quizTitle, setQuizTitle] = useState('');
  const [error, setError] = useState('');
  const [creatingQuiz, setCreatingQuiz] = useState(false);
 
  const [questionText, setQuestionText] = useState('');
  const [questionType, setQuestionType] = useState('mcq');
  const [options, setOptions] = useState([emptyOption(), emptyOption()]);
  const [addedCount, setAddedCount] = useState(0);
  const [submittingQuestion, setSubmittingQuestion] = useState(false);
 
  async function handleCreateQuiz(e) {
    e.preventDefault();
    setError('');
    if (!quizTitle.trim()) return setError('Quiz title is required.');
 
    setCreatingQuiz(true);
    try {
      const data = await api.post(`/api/courses/${courseId}/quiz`, { title: quizTitle });
      setQuizId(data.quiz.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setCreatingQuiz(false);
    }
  }
 
  function updateOptionText(index, value) {
    setOptions((prev) => prev.map((o, i) => (i === index ? { ...o, text: value } : o)));
  }
 
  function markCorrect(index) {
    // For MCQ/true-false, exactly one option is correct.
    setOptions((prev) => prev.map((o, i) => ({ ...o, isCorrect: i === index })));
  }
 
  function addOptionField() {
    setOptions((prev) => [...prev, emptyOption()]);
  }
 
  async function handleAddQuestion(e) {
    e.preventDefault();
    setError('');
 
    if (!questionText.trim()) return setError('Question text is required.');
    if (options.some((o) => !o.text.trim())) return setError('Every option needs text.');
    if (!options.some((o) => o.isCorrect)) return setError('Mark one option as correct.');
 
    setSubmittingQuestion(true);
    try {
      await api.post(`/api/quizzes/${quizId}/questions`, {
        questionText,
        questionType,
        orderIndex: addedCount + 1,
        options,
      });
      setAddedCount((c) => c + 1);
      setQuestionText('');
      setOptions([emptyOption(), emptyOption()]);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmittingQuestion(false);
    }
  }
 
  return (
    <div className="page">
      <Link to={`/courses/${courseId}`} className="btn-link">← Back to course</Link>
 
      {!quizId ? (
        <form onSubmit={handleCreateQuiz} noValidate className="auth-form" style={{ marginTop: '1.5rem' }}>
          <h1>Create quiz</h1>
          {error && <p className="form-error">{error}</p>}
          <label>
            Quiz title
            <input type="text" value={quizTitle} onChange={(e) => setQuizTitle(e.target.value)} />
          </label>
          <button type="submit" disabled={creatingQuiz}>
            {creatingQuiz ? 'Creating…' : 'Create quiz (50% to pass, 3 attempts)'}
          </button>
        </form>
      ) : (
        <div style={{ marginTop: '1.5rem' }}>
          <p className="form-success">Quiz created. Questions added so far: {addedCount}</p>
          <form onSubmit={handleAddQuestion} noValidate className="auth-form">
            <h2>Add a question</h2>
            {error && <p className="form-error">{error}</p>}
            <label>
              Question type
              <select value={questionType} onChange={(e) => {
                setQuestionType(e.target.value);
                setOptions(e.target.value === 'true_false' ? [{ text: 'True', isCorrect: false }, { text: 'False', isCorrect: false }] : [emptyOption(), emptyOption()]);
              }}>
                <option value="mcq">Multiple choice</option>
                <option value="true_false">True / False</option>
              </select>
            </label>
            <label>
              Question text
              <input type="text" value={questionText} onChange={(e) => setQuestionText(e.target.value)} />
            </label>
 
            {options.map((opt, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="radio"
                  name="correct-option"
                  checked={opt.isCorrect}
                  onChange={() => markCorrect(i)}
                  title="Mark as correct"
                />
                <input
                  type="text"
                  value={opt.text}
                  onChange={(e) => updateOptionText(i, e.target.value)}
                  placeholder={`Option ${i + 1}`}
                  disabled={questionType === 'true_false'}
                  style={{ flex: 1 }}
                />
              </div>
            ))}
 
            {questionType === 'mcq' && (
              <button type="button" onClick={addOptionField} className="btn-secondary" style={{ alignSelf: 'flex-start' }}>
                + Add option
              </button>
            )}
 
            <button type="submit" disabled={submittingQuestion}>
              {submittingQuestion ? 'Adding…' : 'Add question'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}