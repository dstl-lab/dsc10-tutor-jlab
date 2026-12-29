import TutorSettings from "./TutorSettings";
import { homeworkByTopic } from './homework';
import { ActivityCard, ActivityList } from './Activity';
import bank from './bank.json';
import { nextReview, nextRecord, grade } from './review-plan';
import { resources, questionFor, hints } from './practice-content';
import PracticeVisuals from './PracticeVisuals';
import React, { useState as state, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Sun,
  BookOpen,
  History,
  TrendingUp,
  ArrowRight,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ExternalLink,
  ChartNoAxesColumn,
  Code,
  Table,
  Filter,
  GitMerge,
  CircleCheck,
  Calendar,
  Layers,
  Compass,
  Shuffle,
  Activity,
  SquareCheck,
  FileText,
  MapPin,
  PenLine,
  MessageCircle,
  Link,
  Star,
  Zap,
  Target,
  Repeat,
  Lock,
  X,
  Check,
  ClipboardList
} from 'lucide-react';
import Papa from 'papaparse';
import '@fontsource-variable/inter';
import './style.css';
import './practice.css';
import {
  scheduledLectures as lectures,
  courseEvents,
  courseDate
} from './course-schedule';
import { practiceTopics } from './practice-content';
import { itemExplanations as info, homeworkSummaries } from './links';
import { quizQuestions, histogramBins } from './quiz-questions';
import fall from './fall.json';

const ids = Object.keys(quizQuestions),
  max = [7, 3, 6, 2, 2, 3, 4, 3],
  sample = [5, 1.5, 6, 2, 1, 1, 4, null];
const topics = [
  'functions',
  'visualization',
  'aggregation',
  'merging',
  'merging',
  'histograms',
  'histograms',
  'histograms'
];
const titles = [
  'Applying functions',
  'Grouping and bar plots',
  'Grouping by two columns',
  'Matching unique keys',
  'Merging repeated keys',
  'Histogram density',
  'Missing bar height',
  'Counting observations'
];
const names = {
  histograms: 'Histogram density',
  functions: 'Applying functions',
  indexing: 'Table indexing',
  arrays: 'Arrays',
  visualization: 'Grouping and bar plots'
};
const icons = {
  histograms: ChartNoAxesColumn,
  arrays: Table,
  functions: Code,
  indexing: Table,
  filtering: Filter,
  merging: GitMerge
};
const topic = (id) => practiceTopics.find((t) => t.id === id);
const label = (id) => names[id] || topic(id).label;
const part = (i) => ids[i][0] + 'abc'[ids[i][2] - 1];
const statuses = ['Try again', 'With help', 'Solved solo'];
const demo = {
  histograms: [0, 1],
  arrays: [0, 2],
  functions: [1, 1],
  indexing: [1, 0],
  filtering: [2, 2],
  expressions: [0, 2],
  aggregation: [1, 2],
  visualization: [0, 2]
};
const url = 'https://dsc-courses.github.io/dsc10-2026-fa/';
const nav = {
  Today: Sun,
  Course: BookOpen,
  Review: History,
  Progress: TrendingUp
};
function Tile({ id, icon: Icon = icons[id] || ChartNoAxesColumn, gold }) {
  return (
    <span className={'tile ' + (gold ? 'gold' : '')}>
      <Icon />
    </span>
  );
}
function Head({ title, children }) {
  return (
    <div className="head flex">
      <h1>{title}</h1>
      {children}
    </div>
  );
}
function CTA({ children, ...props }) {
  return (
    <button className="cta" {...props}>
      {children}
      <ArrowRight />
    </button>
  );
}
function Graph({ kind = 'base' }) {
  const [edges, values] =
    kind === 'worked'
      ? [
          [90, 95, 100, 105],
          [20, 50, 30]
        ]
      : kind === 'solo'
        ? [
            [0, 2, 6, 8],
            [30, 40, 30]
          ]
        : [
            [0, 2, 5, 6],
            [30, 60, 10]
          ];
  const density = values.map((v, i) => v / (edges[i + 1] - edges[i]));
  return (
    <div
      className="graph"
      aria-label="Bin labels show percentages of observations"
    >
      {values.map((v, i) => (
        <div
          key={i}
          style={{
            flex: edges[i + 1] - edges[i],
            height: (density[i] * 100) / Math.max(...density) + '%'
          }}
        >
          {v}%<span>{edges[i]}</span>
          {i === 2 && <span className="end">{edges[3]}</span>}
        </div>
      ))}
    </div>
  );
}
function DateBox({ date, week = false, active = false }) {
  return (
    <div className={'date ' + (active ? 'active' : '')}>
      {new Date(date + 'T12:00').toLocaleString(
        'en-US',
        week ? { weekday: 'short' } : { month: 'short' }
      )}
      <b>{+date.slice(-2)}</b>
    </div>
  );
}
function Dialog({ title, close, children }) {
  const ref = React.useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <article>
        <div className="flex">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </article>
    </dialog>
  );
}
const inLab = document.documentElement.dataset.jlab === 'true';
const noGrades = ids.map(() => null);
function demoData(key) {
  if (inLab) return {};
  try {
    return JSON.parse(localStorage.getItem(key) || '{}') || {};
  } catch {
    return {};
  }
}
function xsrfHeaders() {
  const token = document.cookie.split('; ').find(c => c.startsWith('_xsrf='));
  return { 'X-XSRFToken': decodeURIComponent(token?.slice(6) || '') };
}

async function practiceRequest(method = 'GET', event) {
  const response = await fetch('../practice', {
    method, cache: 'no-store', keepalive: method !== 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...xsrfHeaders()
    },
    body: JSON.stringify(event)
  });
  if (!response.ok) throw Error();
  return response.json();
}

function App({ profile, activity, initialPractice }) {
  const [offline, setOffline] = state(inLab && !initialPractice?.reviews);
  const queue = React.useRef(Promise.resolve());
  function forget() {
    if (!window.confirm('Clear all saved DSC 10 practice progress?')) return;
    queue.current = queue.current.then(() => practiceRequest('DELETE')).then(() => {
      setLog({});
      setReviews({});
      setOffline(false);
      go('Today');
    }).catch(() => window.alert('Could not clear history. Please try again.'));
  }
  const [page, setPage] = state('Today'),
    [modal, open] = state(''),
    [i, select] = state(5),
    [scores, setScores] = state(inLab ? noGrades : (profile?.scores ?? sample)),
    [hw, setHw] = state(activity?.hw ?? profile?.hw ?? {}),
    [session, setSession] = state(null);
  const [saved, save] = state(() => demoData('cs-practice-v1'));
  const [privateLog, setLog] = state(initialPractice?.log || {});
  const maya = scores === sample,
    matched = !!profile && scores === profile.scores,
    log = maya ? saved : privateLog;
  const [demoReviews, saveReviews] = state(() => demoData('cs-review-v1'));
  const [sessionReviews, setReviews] = state(initialPractice?.reviews || {});
  const reviews = maya ? demoReviews : sessionReviews;
  const homework = homeworkByTopic(hw);
  const suggestion = nextReview(bank, reviews, homework);
  const history = Object.fromEntries(
    [...new Set([...Object.keys(log), ...Object.keys(maya ? demo : {})])].map(
      (t) => [t, [...(maya ? demo[t] || [] : []), ...(log[t] || [])]]
    )
  );
  function record(t, v, id) {
    if (inLab && !offline) {
      const token = Array.from(crypto.getRandomValues(new Uint8Array(8)),
        b => b.toString(16).padStart(2, '0')).join('');
      queue.current = queue.current
        .then(() => practiceRequest('POST', { topic: t, id, score: v, token }))
        .catch(() => setOffline(true));
    }
    const updatedReviews = { ...reviews, [t]: nextRecord(reviews[t], id, v) };
    if (maya) {
      saveReviews(updatedReviews);
      try {
        localStorage.setItem('cs-review-v1', JSON.stringify(updatedReviews));
      } catch {
        /* Storage disabled. Continue in memory. */
      }
    } else setReviews(updatedReviews);

    const updated = {
      [t]: [...(log[t] || []), v].slice(-20),
      ...Object.fromEntries(Object.entries(log).filter(([k]) => k !== t))
    };
    if (maya) {
      save(updated);
      try {
        localStorage.setItem('cs-practice-v1', JSON.stringify(updated));
      } catch {
        /* Storage disabled. Continue in memory. */
      }
    } else setLog(updated);
  }
  function go(p) {
    open('');
    setPage(p);
    window.scrollTo(0, 0);
  }
  function review(n) {
    select(n);
    go('Review');
  }
  function practice(t, solo = false, q = -1, previous = null, width = false) {
    const problem = questionFor(t, q, solo, previous || reviews[t]?.id, width);
    setSession({ t, q, solo, problem });

    go('Practice');
  }
  const partial = scores.flatMap((s, n) =>
    s != null && s < max[n] ? [n] : []
  );
  const active = page === 'Practice' ? 'Today' : page;
  const context = {
    go,
    review,
    practice,
    open,
    history,
    log,
    scores,
    partial,
    suggestion,
    homework,
    reviews,
    record,
    i
  };
  return (
    <>
      <header>
        <div className="bar flex">
          <button onClick={() => go('Today')} className="brand">
            ChatSight<span>DSC 10</span>
          </button>
          <nav>
            {Object.entries(nav).map(([p, Icon]) => (
              <button
                key={p}
                aria-current={active === p ? 'page' : undefined}
                onClick={() => go(p)}
              >
                <Icon />
                {p}
              </button>
            ))}
          </nav>
          <button title="Data settings" onClick={() => open('profile')}>
            {inLab
              ? (offline ? 'Session only' : 'JupyterLab')
              : maya
                ? 'Maya · Demo'
                : matched
                  ? 'Fall student'
                  : 'Local student'}
            <b className="avatar">{maya ? 'MC' : 'LS'}</b>
          </button>
        </div>
      </header>
      <main>
        {page === 'Today' && <Today {...context} />}
        {page === 'Course' && <Course {...context} />}
        {page === 'Review' && <Review {...context} />}
        {page === 'Practice' && (
          <Practice key={session.problem.id} {...context} {...session} />
        )}
        {page === 'Progress' && (
          <>
            <Progress {...context} />
            {(matched || inLab) && (
              <details className="hw-details">
                <summary>HW2 activity</summary>
                <ActivityCard
                  activity={activity}
                  hw={hw}
                  onClick={() => open('activity')}
                />
              </details>
            )}
          </>
        )}
        {modal === 'activity' && (
          <Dialog title="HW2 by question" close={() => open('')}>
            <ActivityList live={inLab} hw={hw} />
          </Dialog>
        )}
      </main>
      {modal === 'profile' && inLab && (
        <Dialog title="Customize your tutor" close={() => open('')}>
          <TutorSettings headers={xsrfHeaders} />
          <details><summary>Practice data</summary><p>{offline ? 'New practice won’t be saved.' : 'Last 20 results per topic saved in your Jupyter home.'}</p>
          <button onClick={forget}>Clear practice history</button>
          <p>
            Quiz grades are disconnected. Class averages are from Fall 2026.
          </p></details>
        </Dialog>
      )}
      {modal === 'profile' && !inLab && (
        <Dialog title="Student data" close={() => open('')}>
          <p>
            Fall 2026 demo. Maya’s scores are examples. Demo practice stays in
            this browser.
          </p>
          {profile && (
            <>
              <p>De-identified HW2 activity covers Oct 13–15.</p>
              <button
                className="outline"
                onClick={() => {
                  setScores(profile.scores);
                  setHw(profile.hw);
                  setLog({});
                  setReviews({});
                  select(5);
                  go('Today');
                }}
              >
                Load fall student
              </button>
            </>
          )}
          <Settings
            apply={(values, data) => {
              setScores(values);
              setHw(data);
              setLog({});
              setReviews({});
              select(5);
              go('Today');
            }}
          />
          <button
            className="outline"
            onClick={() => {
              setScores(sample);
              setHw({});
              select(5);
              go('Today');
            }}
          >
            Use Maya’s demo
          </button>
        </Dialog>
      )}
      {['question', 'compare'].includes(modal) && (
        <Details
          n={page === 'Practice' ? session.q : i}
          hw={hw}
          matched={matched}
          compare={modal === 'compare'}
          close={() => open('')}
        />
      )}
    </>
  );
}
function Settings({ apply }) {
  const [values, set] = state(null),
    [data, update] = state({}),
    [error, warn] = state('');
  async function read(file, quiz) {
    if (!file) {
      if (quiz) set(null);
      else update({});
      return;
    }
    try {
      const raw = await file.text();
      if (quiz) {
        const [header, ...rows] = Papa.parse(raw, {
          skipEmptyLines: 'greedy'
        }).data;
        const cols = ids.map((id) =>
          header.findIndex(
            (h) =>
              h.trim().startsWith(id + ':') &&
              h.includes('(' + max[ids.indexOf(id)] + '.0 pts)')
          )
        );
        if (rows.length !== 1 || cols.includes(-1))
          throw Error(
            'Choose a Quiz 2A CSV with the header and exactly one student row.'
          );
        const v = cols.map((c) =>
          rows[0][c]?.trim() === '' ? null : Number(rows[0][c])
        );
        if (
          v.some(
            (s, n) => s !== null && (!Number.isFinite(s) || s < 0 || s > max[n])
          )
        )
          throw Error('Check the eight part scores.');
        set(v);
      } else {
        const cells = JSON.parse(raw).all_cells;
        if (
          !cells ||
          !Object.keys(cells).some((k) => k.startsWith('hw2_q')) ||
          Object.values(cells).some(
            (a) =>
              !Array.isArray(a) ||
              a.length !== 8 ||
              !a.every((n) => Number.isSafeInteger(n) && n >= 0)
          )
        )
          throw Error('Choose a HW2 all_cells summary.');
        update(cells);
      }
      warn('');
    } catch (e) {
      if (quiz) set(null);
      else update({});
      warn(e.message);
    }
  }
  return (
    <>
      <p>
        Import one student’s Quiz 2A scores. HW2 is optional. Imports clear on
        refresh.
      </p>
      {['Quiz 2A · CSV', 'HW2 · JSON'].map((s, k) => (
        <label key={s}>
          {s}
          <input
            type="file"
            accept={k ? '.json' : '.csv'}
            onChange={(e) => read(e.target.files[0], !k)}
          />
        </label>
      ))}
      <p role="alert">{error}</p>
      <button
        className="cta"
        disabled={!values || !!error}
        onClick={() => apply(values, data)}
      >
        Use local scores
      </button>{' '}
    </>
  );
}
function Today({ practice, review, suggestion }) {
  const { t, reason } = suggestion;
  return (
    <div className="simple-home">
      <section className="hero focus-card">
        <small>Up next</small>
        <h2>{label(t)}</h2>
        {reason && <p>{reason}</p>}
        <CTA onClick={() => practice(t)}>Practice</CTA>
      </section>
      <div className="shortcuts">
        <button onClick={() => review(5)}>
          Review Quiz 2 <ChevronRight />
        </button>
        <TopicPicker practice={practice} />
      </div>
    </div>
  );
}
const explanation = (n) => info[ids[n]];
const connection = (n) =>
  explanation(n)?.links.find((l) => l.id === '4.3') || explanation(n)?.links[0];
function Details({ n, hw, compare, close, matched }) {
  const q = quizQuestions[ids[n]],
    a = fall.quiz[ids[n]];
  return (
    <Dialog title={'Quiz 2A · Question ' + part(n)} close={close}>
      <p>{q.prompt}</p>
      {inLab && compare && (
        <p>
          Saved HW2 activity from JupyterLab. Class totals are from Fall 2026.
        </p>
      )}
      {matched && compare && (
        <p>
          Oct 13–15 · Edits and runs are reconstructed. Tutor counts include
          only questions with clear references. Class check totals cover the
          wider fall dataset.
        </p>
      )}
      {compare ? (
        explanation(n).links.map((l) => {
          const h = fall.hw[l.id],
            s = hw['hw2_q' + l.id.replace('.', '_')];
          return (
            <div className="inset" key={l.id}>
              <h3>HW2 · Q{l.id}</h3>
              <p>{homeworkSummaries[l.id]}</p>
              <b>{l.shared}</b>
              <p>{l.difference}</p>
              {s && (
                <p>
                  Your summary · {s[0]} edits · {s[1]} runs · {s[2]} finished ·{' '}
                  {s[3]} errors · {s[4]} checks ({s[5]} passed, {s[6]} failed,{' '}
                  {s[4] - s[5] - s[6]} unknown) · {s[7]} tutor queries
                </p>
              )}
              {!s && (matched || inLab) && <p>No linked activity available.</p>}
              {h && (
                <span>
                  Fall class · {h.passed.toLocaleString()} of{' '}
                  {h.n.toLocaleString()} recorded checks passed, including
                  retries
                </span>
              )}
            </div>
          );
        })
      ) : (
        <>
          {q.categories && (
            <p>
              Elevation categories are assigned by the supplied
              elevation_category function.
            </p>
          )}
          {(q.dataTable || q.categories) && (
            <img
              src="./course-materials/quiz2a-data.png"
              alt="October 3 temperature table"
            />
          )}
          {q.code && <pre>{q.code}</pre>}
          {q.choices?.join('　·　')}
          {q.charts && (
            <img
              src="./course-materials/quiz2a-bar-choices.png"
              alt="Four possible bar charts"
            />
          )}
          {q.histogram &&
            histogramBins.map((b) => (
              <div className="row" key={b.interval}>
                {b.interval}　 Height {b.height}
              </div>
            ))}
          <p>
            Fall class average · {a.mean} of {max[n]} points across {a.n} graded
            submissions
          </p>
          <a
            href="https://practice.dsc10.com/fa26-quiz2/index.html"
            target="_blank"
            rel="noreferrer"
          >
            Open original quiz <ExternalLink />
          </a>
        </>
      )}
    </Dialog>
  );
}
function Connection({ n, open, short }) {
  const c = connection(n);
  if (!c)
    return (
      <section className="mint">
        <h3>
          <BookOpen />
          Key idea
        </h3>
        <p>{explanation(n).keyIdea}</p>
      </section>
    );
  return (
    <section className={short ? '' : 'mint'}>
      <h3>
        {short ? <Link /> : <BookOpen />}
        {short ? 'Homework 2 → Quiz 2' : 'HW2 · Q' + c.id}
      </h3>
      <p>{n === 5 ? 'HW2 asks for area. Quiz 2 asks for height.' : c.shared}</p>
      <button className="link" onClick={() => open('compare')}>
        Compare <ChevronRight />
      </button>
    </section>
  );
}
function Review({ i, scores, partial, review, practice, open }) {
  const [mode, change] = state('my'),
    avg = mode === 'class',
    s = avg ? ids.map((id) => fall.quiz[id].mean) : scores;
  const other = partial.filter((n) => n !== i),
    t = topics[i],
    e = explanation(i);
  return (
    <>
      <Head title="Quiz 2A">
        <select
          aria-label="Quiz score view"
          value={mode}
          onChange={(e) => change(e.target.value)}
        >
          <option value="my">{inLab ? 'Questions' : 'My scores'}</option>
          <option value="class">Class averages</option>
        </select>
      </Head>
      <section className="hero strip">
        {avg ? (
          <span>219 submissions</span>
        ) : inLab ? (
          <span>Grades unavailable</span>
        ) : (
          <span>{partial.length} to revisit</span>
        )}
        <div className="parts">
          {ids.map((id, n) => (
            <button key={id} aria-pressed={i === n} onClick={() => review(n)}>
              <b>
                {part(n)} {avg ? '' : s[n] === max[n] ? <CircleCheck /> : '•'}
              </b>
              {s[n] == null ? '—' : s[n] + ' / ' + max[n]}
            </button>
          ))}
        </div>
      </section>
      <div className="grid">
        <section className="review">
          <div className="flex">
            <small>
              {part(i)}　/　Lecture {i === 2 ? 9 : topic(t).lecture}
            </small>
            <button className="link" onClick={() => open('question')}>
              View question <ExternalLink />
            </button>
          </div>
          <h2>{titles[i]}</h2>
          {i !== 5 && <p>{e.summary}</p>}
          <div className="inset">
            <small>{i === 5 ? 'Example' : 'Steps'}</small>
            {i === 5 ? (
              <div className="worked">
                <Graph kind="worked" />
                <div>
                  <h3>50% ÷ 5 = 10% per unit</h3>
                  Area ÷ width = height
                </div>
              </div>
            ) : (
              <>
                <ol>
                  {e.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                {e.keyIdea}
              </>
            )}
          </div>
          <div className="actions">
            <CTA onClick={() => practice(t, false, i)}>Practice</CTA>
          </div>
        </section>
        <aside>
          <Connection n={i} open={open} />
          <section>
            <h3>{other.length ? 'Revisit' : 'More questions'}</h3>
            {(other.length
              ? other
              : ids.map((_, n) => n).filter((n) => n !== i)
            )
              .slice(0, 3)
              .map((n) => (
                <button key={n} className="row" onClick={() => review(n)}>
                  <Tile id={topics[n]} />
                  <div>
                    {titles[n]}
                    <p>
                      {part(n)}　·　
                      {s[n] == null ? '—' : s[n] + ' / ' + max[n]}
                    </p>
                  </div>
                  <ChevronRight />
                </button>
              ))}
          </section>
        </aside>
      </div>
    </>
  );
}
function TopicPicker({ practice }) {
  const [show, setShow] = state(false);
  return (
    <div className="bank">
      <button className="link" onClick={() => setShow(true)}>
        All topics <ChevronRight />
      </button>
      {show && (
        <Dialog title="Topics" close={() => setShow(false)}>
          <button
            className="row"
            onClick={() => practice('sample-size', false, -1, null, true)}
          >
            Confidence intervals · Width <ChevronRight />
          </button>
          {[...practiceTopics]
            .sort((a, b) => a.lecture - b.lecture)
            .map((t) => (
              <button className="row" key={t.id} onClick={() => practice(t.id)}>
                {t.label} <ChevronRight />
              </button>
            ))}
        </Dialog>
      )}
    </div>
  );
}

// Only allowlisted, pre-rendered fragments from the local course snapshot.
// No learner content or live HTML goes through this component.
function Material({ html }) {
  return (
    <div
      className="source-material"
      onClick={(e) => {
        if (e.target.tagName === 'IMG') e.target.classList.toggle('expanded');
      }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
function Practice({ t, solo, q, problem, practice, record, go, open }) {
  const [selected, setSelected] = state([]),
    [text, setText] = state(''),
    [done, finish] = state(false),
    [hint, show] = state(false),
    [help, used] = state(false),
    [invalid, warn] = state(false);
  const { mode, choices, answer, id } = problem;
  const { lecture, source } = resources(topic(t), problem);
  const status = grade(problem, selected, text);
  const multi = mode === 'checkbox';
  function reveal() {
    if (done) return;
    if (status === 'invalid') {
      warn(true);
      return;
    }
    finish(true);
    if (status !== null) record(t, status ? (help ? 1 : 2) : 0, id);
  }
  return (
    <div className="exam-page">
      <section>
        <div className="flex exam-meta">
          <small>{q >= 0 ? 'Quiz 2 · ' + part(q) : 'Practice'}</small>
          <a
            className="lecture-source"
            href={source}
            target="_blank"
            rel="noreferrer"
          >
            {id === '18.10' ? 'Confidence intervals' : topic(t).label}
            <span>
              Lecture {lecture} · {lecture === 11 ? 'Practice' : 'Course notes'}{' '}
              ↗
            </span>
          </a>
        </div>
        <div className="exam-paper">
          <h1>
            <a href={problem.original} target="_blank" rel="noreferrer">
              {problem.source}
              {id.includes(':') ? ' · Part ' + id.split(':')[1] : ''}
            </a>
          </h1>
          {problem.context && (
            <details className="data-context">
              <summary>Data description</summary>
              <Material html={problem.context} />
            </details>
          )}
          <Material html={problem.body} />
          {choices.length > 0 ? (
            <div
              className={
                'exam-choices ' +
                (choices.some((c) => c.replace(/<[^>]+>/g, '').length > 30)
                  ? 'long'
                  : choices.length === 6
                    ? 'six'
                    : '')
              }
              role={multi ? 'group' : 'radiogroup'}
              aria-label="Answer choices"
            >
              {choices.map((c, i) => {
                const right = done && answer.includes(i);
                return (
                  <label
                    key={i}
                    className={
                      right
                        ? 'right'
                        : done && selected.includes(i)
                          ? 'incorrect'
                          : ''
                    }
                  >
                    <input
                      type={mode}
                      checked={selected.includes(i)}
                      disabled={done}
                      name="answer"
                      onChange={(e) =>
                        setSelected(
                          multi
                            ? e.target.checked
                              ? [...selected, i]
                              : selected.filter((j) => j !== i)
                            : [i]
                        )
                      }
                    />
                    {right && <Check aria-label="Correct answer" />}
                    <Material html={c} />
                  </label>
                );
              })}
            </div>
          ) : mode === 'number' ? (
            <input
              aria-label="Your answer"
              className="number-entry"
              placeholder="Your answer"
              value={text}
              disabled={done}
              onChange={(e) => {
                setText(e.target.value);
                warn(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') reveal();
              }}
            />
          ) : (
            <textarea
              className="written"
              aria-label="Your response"
              placeholder="Your response"
              rows={3}
              value={text}
              disabled={done}
              onChange={(e) => setText(e.target.value)}
            />
          )}
        </div>
        {invalid && <p role="alert">Enter a number or fraction.</p>}
        {!done ? (
          <>
            <div className="exam-tools">
              <button className="reveal" onClick={reveal}>
                Show answer <ArrowRight />
              </button>
              <button
                className="link"
                aria-expanded={hint}
                onClick={() => {
                  show(!hint);
                  used(true);
                }}
              >
                <MessageCircle />
                {hint ? 'Hide hint' : 'Hint'}
              </button>
            </div>
            {hint && <p className="exam-hint">{hints[t]}</p>}
          </>
        ) : (
          <>
            <div
              role="status"
              className={'outcome ' + (status === false ? 'missed' : '')}
            >
              {status === null
                ? mode === 'written'
                  ? 'Compare your response'
                  : 'Answer'
                : status
                  ? help
                    ? 'Correct with a hint'
                    : 'Correct'
                  : 'Try again'}
              {mode === 'number' &&
                ' · ' +
                  (id === '25.10:2' ? '1/3' : id === '11.3' ? '2/3' : answer)}
            </div>
            <PracticeVisuals id={id} />
            <details
              open={mode === 'written' || undefined}
              className="official"
            >
              <summary>Official solution</summary>
              <Material html={problem.solution} />
            </details>
            <div className="exam-tools">
              <button
                className="reveal"
                onClick={() =>
                  solo ? go('Progress') : practice(t, true, q, id)
                }
              >
                {solo ? 'View progress' : 'Next question'} <ArrowRight />
              </button>
              {q >= 0 && connection(q) && (
                <button className="link" onClick={() => open('compare')}>
                  Compare
                </button>
              )}
            </div>
          </>
        )}
      </section>
      <div className="exam-tools">
        <a className="link" target="_blank" rel="noreferrer" href={problem.url}>
          DSC 10 Practice <ExternalLink />
        </a>
        <button className="link" onClick={() => go('Progress')}>
          My progress <ChevronRight />
        </button>
      </div>
    </div>
  );
}
const units = [
  ['Foundations', 1, 5, Layers],
  ['Exploration', 6, 10, Compass],
  ['Simulation', 11, 13, Shuffle],
  ['Inference', 14, 18, Activity],
  ['Testing', 19, 22, SquareCheck],
  ['Prediction & review', 23, 25, TrendingUp]
];
const days = (start, n) =>
  new Date(Date.parse(start) + 86400000 * n).toISOString().slice(0, 10);
const monday = (date) => days(date, -((new Date(date).getUTCDay() + 6) % 7));
function Course({ practice, review }) {
  const [start, week] = state('2026-10-19'),
    [stage, setStage] = state(null),
    [detail, show] = state(null);
  const end = days(start, 6),
    list = [
      ...lectures.map((l) => ({
        ...l,
        label: l.title,
        kind: 'lecture',
        detail: 'Lecture ' + l.number
      })),
      ...courseEvents
    ]
      .filter((e) => e.date >= start && e.date <= end)
      .sort((a, b) => a.date.localeCompare(b.date));
  const current =
    list.find((e) => e.number)?.number ||
    lectures.filter((l) => l.date <= start).at(-1)?.number ||
    1;
  return (
    <>
      <Head title="Fall 2026">
        <a className="outline" href={url} target="_blank" rel="noreferrer">
          Course site <ExternalLink />
        </a>
      </Head>
      <section className="hero road">
        <div className="flex">
          <h2>Roadmap</h2>
          <span>Lecture {stage || current} of 25</span>
        </div>
        <div className="track">
          {units.map(([title, a, b, Icon]) => (
            <button
              key={a}
              aria-pressed={stage ? stage === a : current >= a && current <= b}
              onClick={() => {
                setStage(a);
                week(monday(lectures[a - 1].date));
              }}
            >
              <i className={current > b ? 'past' : ''}>
                <Icon />
              </i>
              {title}
              <span>
                {a}–{b}
              </span>
            </button>
          ))}
        </div>
      </section>
      <div className="grid">
        <section>
          <div className="flex">
            <h2>
              {!inLab && start === '2026-10-19' ? 'This week' : 'Week of'}{' '}
              <span>
                {courseDate(start)}–
                {start.slice(5, 7) === end.slice(5, 7)
                  ? +end.slice(8)
                  : courseDate(end)}
              </span>
            </h2>
            <div className="actions">
              {[-1, 1].map((d) => (
                <button
                  key={d}
                  className="outline"
                  disabled={
                    d < 0 ? start === '2026-09-21' : start === '2026-11-30'
                  }
                  aria-label={d < 0 ? 'Previous week' : 'Next week'}
                  onClick={() => {
                    setStage(null);
                    week(days(start, d * 7));
                  }}
                >
                  {d < 0 ? <ChevronLeft /> : <ChevronRight />}
                </button>
              ))}
            </div>
          </div>
          {list.map((e) => (
            <button
              className="row"
              key={e.date + e.kind}
              onClick={() => show(e)}
            >
              <DateBox
                date={e.date}
                week
                active={!inLab && e.date === '2026-10-19'}
              />
              <Tile
                gold={e.kind !== 'lecture'}
                icon={
                  e.kind === 'lecture'
                    ? BookOpen
                    : e.kind === 'lab'
                      ? Code
                      : PenLine
                }
              />
              <div>{e.label.replace('HW ', 'Homework ')}</div>
              {!inLab && e.date === '2026-10-19' ? (
                <em className="pass">Today</em>
              ) : e.detail.includes(' · due') ? (
                <strong>11:59 PM</strong>
              ) : null}
              <ChevronRight />
            </button>
          ))}
        </section>
        <aside>
          <section className="mint">
            <div className="actions">
              <DateBox date="2026-10-26" />
              <div>
                <h2>Midterm</h2>Lectures 1–12
              </div>
            </div>
            <CTA
              onClick={() =>
                show({
                  label: 'Midterm review',
                  detail: 'Choose a topic from lectures 1–12.'
                })
              }
            >
              Review topics
            </CTA>
          </section>
          <section>
            <h3>Resources</h3>
            {[
              ['Syllabus & grading', null, 'syllabus', FileText],
              ['Class schedule', '', 'calendar', Calendar],
              ['Office hours', 'HDSI Building, Room 155', 'calendar', MapPin]
            ].map(([name, text, path, Icon]) => (
              <a
                className="row"
                target="_blank"
                rel="noreferrer"
                key={name}
                href={url + path}
              >
                <Icon />
                <div>
                  {name}
                  {text && <p>{text}</p>}
                </div>
                <ChevronRight />
              </a>
            ))}
          </section>
        </aside>
      </div>
      {detail && (
        <Dialog title={detail.label} close={() => show(null)}>
          <p>
            {detail.date && courseDate(detail.date) + ' · '}
            {detail.detail}
          </p>
          {detail.label === 'Quiz 2' && (
            <CTA onClick={() => review(5)}>Review Quiz 2A</CTA>
          )}
          {practiceTopics
            .filter((t) =>
              detail.number
                ? t.lecture === detail.number
                : detail.label.startsWith('Midterm') && t.lecture <= 12
            )
            .sort((a, b) => a.lecture - b.lecture)
            .map((t) => (
              <button className="row" key={t.id} onClick={() => practice(t.id)}>
                Lecture {t.lecture}　{label(t.id)}
                <ChevronRight />
              </button>
            ))}
          <a className="link" href={url} target="_blank" rel="noreferrer">
            Course site <ExternalLink />
          </a>
        </Dialog>
      )}
    </>
  );
}
function Progress({ history, log, practice, suggestion, reviews, homework }) {
  const [expanded, toggle] = state(false),
    [filter, change] = state('term');
  const data = filter === 'term' ? history : log,
    linked = filter === 'term' ? homework : {},
    keys = [...new Set([...Object.keys(data), ...Object.keys(linked)])],
    solved = keys.filter((t) => data[t]?.includes(2)).length;
  const challenge = suggestion.t;
  const badges = [
    ['First solve', keys.some((t) => data[t]?.some(Boolean)), Target],
    [
      'Comeback',
      keys.some((t) =>
        data[t]?.some((x, i) => x && data[t].slice(0, i).includes(0))
      ),
      Repeat
    ],
    ['Solo six', solved >= 6, Star]
  ];
  return (
    <>
      <Head title="Progress">
        <select
          aria-label="Progress history"
          value={filter}
          onChange={(e) => change(e.target.value)}
        >
          <option value="term">This term</option>
          <option value="local">My attempts</option>
        </select>
      </Head>
      <div className="grid progress-layout">
        <section>
          <div className="flex">
            <h2>
              {keys.length} {keys.length === 1 ? 'topic' : 'topics'} · {solved}{' '}
              solo
            </h2>
            {keys.length > 5 && (
              <button className="link" onClick={() => toggle(!expanded)}>
                {expanded ? 'Show less' : 'View all'}
                <ChevronRight />
              </button>
            )}
          </div>
          <div className="table">
            <small>Topic</small>
            <small>Previous</small>
            <small>Latest practice</small>
          </div>
          {!keys.length && <p>No attempts yet.</p>}
          {keys.slice(0, expanded ? undefined : 5).map((t) => {
            const values = data[t] || [],
              last = values.at(-1);
            return (
              <button className="row table" key={t} onClick={() => practice(t)}>
                <div className="actions">
                  <Tile id={t} />
                  <div>
                    {label(t)}
                    {linked[t] && (
                      <p>
                        HW2 · {linked[t].questions.map(q => q.id).join(', ')}
                        {linked[t].queries > 0 && ' · Tutor ×' + linked[t].queries}
                      </p>
                    )}
                    {reviews[t] && (
                      <p>
                        {reviews[t].due <= Date.now()
                          ? 'Review now'
                          : 'Review ' +
                            new Date(reviews[t].due).toLocaleDateString(
                              'en-US',
                              { month: 'short', day: 'numeric' }
                            )}
                      </p>
                    )}
                  </div>
                </div>
                <span>{statuses[values.at(-2)] || '—'}</span>
                <em className={['neutral', '', 'pass'][last] || ''}>
                  {statuses[last] || '—'}
                </em>
                <ChevronRight />
              </button>
            );
          })}
        </section>
        <aside>
          <section className="mint">
            <div className="flex">
              <small>
                <Zap />
                Up next
              </small>
            </div>
            <h2>{label(challenge)}</h2>

            <div className="exam-tools">
              <CTA onClick={() => practice(challenge)}>Practice</CTA>
              <TopicPicker practice={practice} />
            </div>
          </section>
          <section>
            <details>
              <summary>Badges · {badges.filter((b) => b[1]).length}/3</summary>
              <div className="badges">
                {badges.map(([name, on, Icon]) => (
                  <div key={name}>
                    <i className={on ? 'earned' : ''}>
                      {on ? <Icon /> : <Lock />}
                    </i>
                    {name}
                  </div>
                ))}
              </div>
            </details>
          </section>
        </aside>
      </div>
    </>
  );
}
const root = createRoot(document.getElementById('root'));
if (document.documentElement.dataset.fall) {
  fetch('/profile', { headers: { 'X-Workspace': 'fall' }, cache: 'no-store' })
    .then((r) => {
      if (!r.ok) throw Error();
      return r.json();
    })
    .then((profile) => root.render(<App profile={profile} />))
    .catch(() =>
      root.render(
        <main>Fall profile unavailable. Reload the local preview.</main>
      )
    );
} else if (inLab) {
  Promise.all([
    fetch('../summaries?assignment=hw2', { cache: 'no-store', headers: xsrfHeaders() })
      .then(r => r.ok ? r.json() : null)
      .catch(() => null),
    practiceRequest().catch(() => null)
  ]).then(([data, practice]) => root.render(
    <App activity={data?.ok && data.hw ? data : { ok: false, hw: {} }} initialPractice={practice} />
  ));
} else root.render(<App />);
