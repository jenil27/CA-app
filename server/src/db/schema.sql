-- CA Education Platform — MVP schema
-- Milestone 1 (Foundation + auth). More tables (courses, payments, quizzes)
-- get added in later milestones, in separate migration files.

CREATE EXTENSION IF NOT EXISTS pgcrypto; -- gives us gen_random_uuid()

CREATE TABLE IF NOT EXISTS users (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name          VARCHAR(255) NOT NULL,
  email              VARCHAR(255) UNIQUE NOT NULL,
  password_hash      VARCHAR(255) NOT NULL,
  role               VARCHAR(20)  NOT NULL DEFAULT 'student', -- student | faculty | admin

  -- Device-limit login: this column holds the ID (jti) of the ONE token
  -- that is currently allowed to be treated as "logged in". Every login
  -- overwrites it, which silently invalidates whatever token was issued
  -- to a previous device — that's the whole mechanism.
  active_session_id  UUID,

  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- ============================================================
-- Milestone 2: Courses, videos, payments, enrollments
-- ============================================================

CREATE TABLE IF NOT EXISTS courses (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title            VARCHAR(255) NOT NULL,
  description      TEXT,
  price_in_paise   INTEGER NOT NULL, -- Razorpay works in the smallest currency unit (paise for INR)
  created_by       UUID NOT NULL REFERENCES users(id),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS videos (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id        UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title            VARCHAR(255) NOT NULL,

  -- storage_key is NOT a public URL. It's an internal reference (e.g. an
  -- S3 object key, or a local file path in dev) that only the server
  -- knows how to resolve. This is what makes "no permanently shareable
  -- video links" possible — the client never sees this value directly.
  storage_key      VARCHAR(500) NOT NULL,

  order_index      INTEGER NOT NULL DEFAULT 0,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_videos_course_id ON videos(course_id);

CREATE TABLE IF NOT EXISTS payments (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID NOT NULL REFERENCES users(id),
  course_id             UUID NOT NULL REFERENCES courses(id),
  razorpay_order_id     VARCHAR(100) NOT NULL,
  razorpay_payment_id   VARCHAR(100),
  amount_in_paise       INTEGER NOT NULL,

  -- created: order made, checkout not completed yet
  -- paid: confirmed paid (via webhook OR client-side verify)
  -- failed: checkout failed or was abandoned
  status                VARCHAR(20) NOT NULL DEFAULT 'created',

  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payments_razorpay_order_id ON payments(razorpay_order_id);
CREATE INDEX IF NOT EXISTS idx_payments_user_id ON payments(user_id);

CREATE TABLE IF NOT EXISTS enrollments (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(id),
  course_id     UUID NOT NULL REFERENCES courses(id),
  payment_id    UUID REFERENCES payments(id),
  enrolled_at   TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- A student can only be enrolled in a given course once, no matter how
  -- many times a payment webhook might fire for the same order.
  UNIQUE (user_id, course_id)
);

CREATE TABLE IF NOT EXISTS quizzes (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id          UUID NOT NULL UNIQUE REFERENCES courses(id) ON DELETE CASCADE, -- one quiz per course
  title              VARCHAR(255) NOT NULL,
  pass_percentage    INTEGER NOT NULL DEFAULT 50,
  max_attempts       INTEGER NOT NULL DEFAULT 3,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS quiz_questions (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id            UUID NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  question_text      TEXT NOT NULL,
  question_type      VARCHAR(20) NOT NULL DEFAULT 'mcq', -- mcq | true_false
  order_index        INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS quiz_options (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id        UUID NOT NULL REFERENCES quiz_questions(id) ON DELETE CASCADE,
  option_text        VARCHAR(500) NOT NULL,
  is_correct         BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS quiz_attempts (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            UUID NOT NULL REFERENCES users(id),
  quiz_id            UUID NOT NULL REFERENCES quizzes(id),
  attempt_number     INTEGER NOT NULL,
  score_percentage   INTEGER NOT NULL,
  passed             BOOLEAN NOT NULL,
  submitted_at       TIMESTAMPTZ NOT NULL DEFAULT now(),

  UNIQUE (user_id, quiz_id, attempt_number)
);

CREATE INDEX IF NOT EXISTS idx_quiz_questions_quiz_id ON quiz_questions(quiz_id);
CREATE INDEX IF NOT EXISTS idx_quiz_options_question_id ON quiz_options(question_id);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user_quiz ON quiz_attempts(user_id, quiz_id);

CREATE TABLE IF NOT EXISTS quiz_answers (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id         UUID NOT NULL REFERENCES quiz_attempts(id) ON DELETE CASCADE,
  question_id        UUID NOT NULL REFERENCES quiz_questions(id),
  selected_option_id UUID NOT NULL REFERENCES quiz_options(id),
  is_correct         BOOLEAN NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_quiz_answers_attempt_id ON quiz_answers(attempt_id);