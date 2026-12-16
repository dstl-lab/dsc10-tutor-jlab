import { ActivityCard, ActivityList } from './Activity';
import { example } from './examples';
import React, { useState as state, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Sun,
  BookOpen,
  History,
  TrendingUp,
  ArrowRight,
  Clock,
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
import {
  scheduledLectures as lectures,
  courseEvents,
  courseDate
} from './course-schedule';
import { practiceTopics } from './study-practice';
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
const topic = id => practiceTopics.find(t => t.id === id);
const label = id => names[id] || topic(id).label;
const part = i => ids[i][0] + 'abc'[ids[i][2] - 1];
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
function Head({ tag, title, children }) {
  return (
    <div className="head flex">
      <div>
        <small>{tag}</small>
        <h1>{title}</h1>
      </div>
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
      onClick={e => {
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
function App({ profile, activity }) {
  const [page, setPage] = state('Today'),
    [modal, open] = state(''),
    [i, select] = state(5),
    [scores, setScores] = state(inLab ? noGrades : (profile?.scores ?? sample)),
    [hw, setHw] = state(activity?.hw ?? profile?.hw ?? {}),
    [session, setSession] = state(null);
  const [saved, save] = state(() =>
    inLab ? {} : JSON.parse(localStorage.getItem('cs-practice-v1') || '{}')
  );
  const [privateLog, setLog] = state({});
  const maya = scores === sample,
    matched = !!profile && scores === profile.scores,
    first = maya ? 'Maya' : 'there',
    log = maya ? saved : privateLog;
  const history = Object.fromEntries(
    [...new Set([...Object.keys(log), ...Object.keys(maya ? demo : {})])].map(
      t => [t, [...(maya ? demo[t] || [] : []), ...(log[t] || [])]]
    )
  );
  function record(t, v) {
    const updated = {
      [t]: [...(log[t] || []), v].slice(-20),
      ...Object.fromEntries(Object.entries(log).filter(([k]) => k !== t))
    };
    if (maya) {
      save(updated);
      localStorage.setItem('cs-practice-v1', JSON.stringify(updated));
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
  function practice(t, solo = false, q = topics.indexOf(t), queue = []) {
    setSession({ t, solo, q, queue });
    go('Practice');
  }
  const partial = scores.flatMap((s, n) =>
    s != null && s < max[n] ? [n] : []
  );
  const focus = partial.includes(5) ? 5 : (partial[0] ?? 5),
    next =
      partial.find(n => topics[n] !== topics[focus]) ?? (focus === 0 ? 5 : 0);
  const plan = [focus, next].map(n => ({ n, t: topics[n] }));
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
    focus,
    plan,
    first,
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
          <button onClick={() => open('profile')}>
            {inLab
              ? 'JupyterLab'
              : maya
                ? 'Maya Chen'
                : matched
                  ? 'Fall student'
                  : 'Local student'}
            <b className="avatar">{maya ? 'MC' : 'LS'}</b>
          </button>
        </div>
      </header>
      <main>
        {page === 'Today' && <Today {...context} />}
        {(matched || inLab) && ['Today', 'Progress'].includes(page) && (
          <ActivityCard
            activity={activity}
            hw={hw}
            onClick={() => open('activity')}
          />
        )}
        {page === 'Course' && <Course {...context} />}
        {page === 'Review' && <Review {...context} />}
        {page === 'Practice' && (
          <Practice
            key={session.t + session.solo + session.q + session.queue.length}
            {...context}
            {...session}
          />
        )}
        {page === 'Progress' && <Progress {...context} />}
        {modal === 'activity' && (
          <Dialog title="HW2 by question" close={() => open('')}>
            <ActivityList live={inLab} hw={hw} />
          </Dialog>
        )}
        <footer>
          <button onClick={() => open('profile')}>
            {inLab
              ? 'Local notebook activity · Quiz scores unavailable'
              : maya
                ? 'Maya Chen · Demo scores and practice history'
                : matched
                  ? 'Fall 2026 · Matched Quiz 2A and HW2 · Session only'
                  : 'Local scores · Session only'}{' '}
            · Data settings
          </button>
        </footer>
      </main>
      {modal === 'profile' && inLab && (
        <Dialog title="JupyterLab data" close={() => open('')}>
          <p>
            Homework 2 shows saved activity from this Jupyter server. Reopen the
            dashboard to load recent changes.
          </p>
          <p>
            Quiz grades are not connected. Fall 2026 questions and class
            averages are reference material. Practice results last only until
            this dashboard reloads.
          </p>
        </Dialog>
      )}
      {modal === 'profile' && !inLab && (
        <Dialog title="Student data" close={() => open('')}>
          <p>
            Fall 2026 course dates and quiz content. Maya’s scores and starting
            progress are examples. This preview starts on October 19. Only demo
            practice results persist in this browser.
          </p>
          {profile && (
            <>
              <p>
                One de-identified fall record is available. Homework activity
                covers Oct 13–15. Practice and badges reflect only this session.
              </p>
              <button
                className="outline"
                onClick={() => {
                  setScores(profile.scores);
                  setHw(profile.hw);
                  setLog({});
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
        const cols = ids.map(id =>
          header.findIndex(
            h =>
              h.trim().startsWith(id + ':') &&
              h.includes('(' + max[ids.indexOf(id)] + '.0 pts)')
          )
        );
        if (rows.length !== 1 || cols.includes(-1))
          throw Error(
            'Choose a Quiz 2A CSV with the header and exactly one student row.'
          );
        const v = cols.map(c =>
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
          !Object.keys(cells).some(k => k.startsWith('hw2_q')) ||
          Object.values(cells).some(
            a =>
              !Array.isArray(a) ||
              a.length !== 8 ||
              !a.every(n => Number.isSafeInteger(n) && n >= 0)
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
        Load one student’s Gradescope Quiz 2A export and optionally their
        matching HW2 summary. Both stay in memory until refresh.
      </p>
      {['Quiz 2A · CSV', 'HW2 · JSON'].map((s, k) => (
        <label key={s}>
          {s}
          <input
            type="file"
            accept={k ? '.json' : '.csv'}
            onChange={e => read(e.target.files[0], !k)}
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
function Today({ practice, review, go, first, scores, focus, plan }) {
  if (inLab)
    return (
      <>
        <Head tag="DSC 10　/　JupyterLab" title="Your workspace" />
        <section className="hero today flex">
          <div>
            <small>Fall 2026　/　Practice</small>
            <h2>Explore Quiz 2A</h2>
            <p>
              Quiz scores aren’t connected. Choose a question to review or
              practice.
            </p>
            <CTA onClick={() => review(5)}>Browse questions</CTA>
          </div>
          <Graph />
        </section>
      </>
    );
  const exams = courseEvents
    .filter(e => e.date > '2026-10-19' && ['exam', 'quiz'].includes(e.kind))
    .slice(0, 2);
  const t = topics[focus],
    start = () =>
      practice(t, false, focus, [plan[1], { t, solo: true, n: focus }]);
  return (
    <>
      <Head
        tag="Monday, October 19"
        title={
          first === 'there' ? 'Good morning.' : 'Good morning, ' + first + '.'
        }
      >
        <span>Principles of Data Science</span>
      </Head>
      <section className="hero today flex">
        <div>
          <small>Quiz 2　/　Question {part(focus)}</small>
          <h2>{focus === 5 ? 'How tall is the bar?' : titles[focus]}</h2>
          <p>
            {scores[focus] != null
              ? 'You earned ' +
                scores[focus] +
                ' of ' +
                max[focus] +
                ' points on ' +
                titles[focus].toLowerCase() +
                '.'
              : 'No score recorded yet.'}
            <br />
            Try the same idea with a new example.
          </p>
          <div className="actions">
            <CTA onClick={start}>Practice for 3 min</CTA>
            <button onClick={() => review(focus)}>View my quiz</button>
          </div>
        </div>
        {t === 'histograms' ? <Graph /> : <Tile id={t} />}
      </section>
      <div className="home grid">
        <section>
          <div className="flex">
            <h2>Today’s plan</h2>
            <span>
              <Clock />8 min total
            </span>
          </div>
          {plan.map(({ n, t }, j) => (
            <button
              className="row"
              key={n}
              onClick={j ? () => practice(t, false, n) : start}
            >
              <Tile id={t} gold={!!j} />
              <div>
                {n === 0 ? 'Trace a function call' : titles[n]}
                <p>Quiz 2 · Question {part(n)}</p>
              </div>
              3 min
            </button>
          ))}
          <button
            className="row"
            onClick={() =>
              practice(t, true, focus, [{ ...plan[1], solo: true }])
            }
          >
            <Tile icon={CircleCheck} />
            <div>
              Check your understanding<p>Two questions without hints</p>
            </div>
            2 min
          </button>
        </section>
        <section className="upcoming">
          <h2>
            <Calendar />
            Coming up
          </h2>
          {exams.map(e => (
            <button key={e.date} className="row" onClick={() => go('Course')}>
              <DateBox date={e.date} />
              <div>
                {e.label}
                <p>
                  {new Date(e.date + 'T12:00').toLocaleDateString('en-US', {
                    weekday: 'long'
                  })}
                </p>
              </div>
              In{' '}
              {Math.round(
                (Date.parse(e.date) - Date.parse('2026-10-19')) / 86400000
              )}{' '}
              days
            </button>
          ))}
          <button className="link" onClick={() => go('Course')}>
            View course schedule <ChevronRight />
          </button>
        </section>
      </div>
    </>
  );
}
const explanation = n => info[ids[n]];
const connection = n =>
  explanation(n)?.links.find(l => l.id === '4.3') || explanation(n)?.links[0];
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
        explanation(n).links.map(l => {
          const h = fall.hw[l.id],
            s = hw['hw2_q' + l.id.replace('.', '_')];
          return (
            <div className="inset" key={l.id}>
              <h3>Homework 2 · Question {l.id}</h3>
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
            histogramBins.map(b => (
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
        {short ? 'Homework 2 → Quiz 2' : 'Homework 2 · Question ' + c.id}
      </h3>
      <p>
        {n === 5
          ? 'On the homework, you read the bar’s area to estimate a percentage. On the quiz, you used that percentage to find the height.'
          : c.shared}
      </p>
      <button className="link" onClick={() => open('compare')}>
        Compare questions <ChevronRight />
      </button>
    </section>
  );
}
function Review({ i, scores, partial, review, practice, open }) {
  const [mode, change] = state('my'),
    avg = mode === 'class',
    s = avg ? ids.map(id => fall.quiz[id].mean) : scores;
  const missing = s.filter(v => v === null).length,
    full = s.filter((v, k) => v === max[k]).length;
  const other = partial.filter(n => n !== i),
    t = topics[i],
    e = explanation(i);
  return (
    <>
      <Head tag="DSC 10　/　Fall 2026" title="Quiz 2 review">
        <select
          aria-label="Quiz score view"
          value={mode}
          onChange={e => change(e.target.value)}
        >
          <option value="my">Quiz 2A　·　Oct 16</option>
          <option value="class">Class averages</option>
        </select>
      </Head>
      <section className="hero strip">
        <div className="flex">
          <h2>
            {avg
              ? 'Quiz 2A · Class averages'
              : inLab
                ? 'Quiz 2A questions'
                : partial.length +
                  ' question' +
                  (partial.length === 1 ? '' : 's') +
                  ' to revisit'}
          </h2>
          {avg ? (
            <span>219 graded submissions</span>
          ) : inLab ? (
            <span>Quiz scores unavailable</span>
          ) : (
            <span className="legend">
              ● {partial.filter(n => s[n] > 0).length} partial credit　
              {partial.some(n => s[n] === 0) &&
                partial.filter(n => !s[n]).length + ' no credit　'}
              <CircleCheck /> {full} full credit　● {missing} missing
            </span>
          )}
        </div>
        <div className="parts">
          {ids.map((id, n) => (
            <button key={id} aria-pressed={i === n} onClick={() => review(n)}>
              <b>
                {part(n)} {avg ? '' : s[n] === max[n] ? <CircleCheck /> : '•'}
              </b>
              {s[n] == null ? 'No score' : s[n] + ' / ' + max[n]}
            </button>
          ))}
        </div>
      </section>
      <div className="grid">
        <section className="review">
          <div className="flex">
            <small>
              Question {part(i)}　/　Lecture {i === 2 ? 9 : topic(t).lecture}
            </small>
            <button className="link" onClick={() => open('question')}>
              View quiz question <ExternalLink />
            </button>
          </div>
          <h2>
            {titles[i]}{' '}
            <em className={s[i] === max[i] ? 'pass' : ''}>
              {s[i] == null
                ? 'No score'
                : (avg ? 'Mean ' : '') + s[i] + ' of ' + max[i] + ' points'}
            </em>
          </h2>
          <p>
            {i === 5
              ? 'The quiz asked for the tallest bar’s height. The percentage in a bin gives you its area. Divide by the width to find the height.'
              : e.summary}
          </p>
          <div className="inset">
            <small>
              {i === 5 ? 'Worked example　/　New data' : 'How to approach it'}
            </small>
            {i === 5 ? (
              <div className="worked">
                <Graph kind="worked" />
                <div>
                  The middle bin spans 95 to 100.<h3>50% ÷ 5 = 10% per unit</h3>
                  Area ÷ width = height
                </div>
              </div>
            ) : (
              <>
                <ol>
                  {e.steps.map(step => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                {e.keyIdea}
              </>
            )}
          </div>
          <div className="actions">
            <CTA onClick={() => practice(t, false, i)}>Practice this topic</CTA>
            <span>
              <Clock />3 min
            </span>
          </div>
        </section>
        <aside>
          <Connection n={i} open={open} />
          <section>
            <h3>{other.length ? 'Also worth revisiting' : 'More questions'}</h3>
            {(other.length ? other : ids.map((_, n) => n).filter(n => n !== i))
              .slice(0, 3)
              .map(n => (
                <button key={n} className="row" onClick={() => review(n)}>
                  <Tile id={topics[n]} />
                  <div>
                    {titles[n]}
                    <p>
                      Question {part(n)}　·　
                      {s[n] == null ? 'No score' : s[n] + ' / ' + max[n]}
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
function Practice({
  t,
  solo,
  q,
  queue,
  practice,
  record,
  go,
  open,
  history,
  first,
  scores
}) {
  const [before] = state(history[t]?.at(-1));
  const [choice, pick] = state(null),
    [hint, show] = state(false),
    [help, used] = state(false),
    [result, mark] = state(''),
    [follow, respond] = state('');
  const hist = q === 5,
    item = topic(t),
    prev = before;
  const problem =
    example(q, solo) ??
    (hist
      ? {
          prompt: solo
            ? 'The bin from 2 to 6 holds 40% of the data. How tall is the bar?'
            : 'The bin from 2 to 5 holds 60% of the data. How tall is the bar?',
          choices: (solo ? [10, 20, 40, 80] : [60, 30, 20, 12]).map(
            x => x + '% per unit'
          ),
          answer: solo ? 0 : 2,
          hint: solo
            ? '40% is the area. The bar is 4 units wide.'
            : '60% is the area. The bar is 3 units wide.',
          explanation: solo
            ? '40% ÷ (6 − 2) = 10% per unit.'
            : '60% ÷ (5 − 2) = 20% per unit.'
        }
      : item[solo ? 'transfer' : 'diagnostic']);
  const done = result === 'correct';
  function check() {
    if (result === 'wrong') return;
    if (choice === null) {
      mark('empty');
      return;
    }
    const right = choice === problem.answer;
    mark(right ? 'correct' : 'wrong');
    record(t, right ? (help ? 1 : 2) : 0);
  }
  function advance() {
    if (queue.length) {
      const [a, ...rest] = queue;
      practice(a.t, !!a.solo, a.n, rest);
    } else if (!solo) practice(t, true, q);
    else go('Progress');
  }
  return (
    <>
      <Head
        tag={
          inLab
            ? 'Quiz practice'
            : solo
              ? 'Tuesday, October 20'
              : 'Today　/　Practice'
        }
        title={
          solo
            ? first === 'there'
              ? 'One more try.'
              : 'One more try, ' + first + '.'
            : label(t)
        }
      >
        <span>
          <Clock />
          {solo
            ? 'Solo practice　·　2 min'
            : queue.length === 2
              ? '1 of 3　·　3 min'
              : queue.length === 1
                ? '2 of 3　·　3 min'
                : '3 min'}
        </span>
      </Head>
      <div className="practice grid">
        <section>
          <div className="flex">
            <small>
              {solo
                ? 'A new example'
                : q >= 0
                  ? 'Quiz 2　/　Question ' + part(q)
                  : 'Topic practice'}
            </small>
            <span>Lecture {q === 2 ? 9 : item.lecture}</span>
          </div>
          <h2>{problem.prompt}</h2>
          {hist && (
            <div className="inset plot">
              <Graph kind={solo ? 'solo' : 'base'} />
              Percentage of observations per bin
            </div>
          )}
          <div className="answers">
            {problem.choices.map((c, n) => (
              <button
                key={n}
                disabled={done}
                aria-pressed={choice === n}
                className={choice === n ? result : ''}
                onClick={() => {
                  pick(n);
                  mark('');
                }}
              >
                <b>{'ABCD'[n]}</b>
                {c}
              </button>
            ))}
          </div>
          <div aria-live="polite">
            {result && (
              <p className="feedback">
                {done
                  ? (help ? 'Solved with a hint. ' : 'Solved solo! ') +
                    problem.explanation
                  : result === 'empty'
                    ? 'Choose an answer first.'
                    : 'Try again. Choose a different answer or ask for a hint.'}
              </p>
            )}
          </div>
          <div className="actions">
            {done ? (
              <>
                <CTA onClick={advance}>
                  {queue.length
                    ? 'Next question'
                    : solo
                      ? 'View progress'
                      : 'Try on your own'}
                </CTA>
                {!solo && (
                  <button onClick={() => practice(t, true, q)}>
                    Preview tomorrow
                  </button>
                )}
              </>
            ) : (
              <>
                <CTA onClick={check}>Check answer</CTA>
                <button
                  className="link"
                  onClick={() => {
                    show(!hint);
                    used(true);
                  }}
                >
                  <MessageCircle />
                  {hint ? 'Hide hint' : 'Ask for a hint'}
                </button>
              </>
            )}
          </div>
        </section>
        <aside>
          {hint ? (
            <section className="mint">
              <small>
                <MessageCircle />
                Tutor hint
              </small>
              <h3>
                {hist
                  ? '“Why isn’t ' + (solo ? '40' : '60') + '% the answer?”'
                  : 'Think it through'}
              </h3>
              <p>{problem.hint}</p>
              {hist && (
                <>
                  <div className="units">
                    {Array.from({ length: solo ? 4 : 3 }, (_, n) => (
                      <div key={n}>
                        ?<span>{n + 2}</span>
                      </div>
                    ))}
                  </div>
                  <b>How much falls in one unit?</b>
                </>
              )}
              {follow && <p role="status">{follow}</p>}
              <form
                onSubmit={e => {
                  e.preventDefault();
                  const input = e.target.elements.ask;
                  respond(
                    hist
                      ? /width|wide/.test(input.value.toLowerCase())
                        ? 'Subtract the left edge (2) from the right edge (' +
                          (solo ? 6 : 5) +
                          ').'
                        : 'Split the percentage evenly across the ' +
                          (solo ? 4 : 3) +
                          ' units. Multiply your answer by the width to check it.'
                      : problem.explanation
                  );
                  input.value = '';
                }}
              >
                <input
                  name="ask"
                  required
                  aria-label="Ask a follow-up"
                  placeholder="Ask a follow-up"
                />
                <button aria-label="Show another hint">
                  <ArrowRight />
                </button>
              </form>
              <p className="note">Guided hints · Offline</p>
            </section>
          ) : (
            <section className="mint">
              <small>
                <CircleCheck />
                {solo ? 'Latest practice' : 'Practice tip'}
              </small>
              <h2>
                {solo && prev !== undefined
                  ? prev === 1
                    ? 'Solved with a hint'
                    : statuses[prev]
                  : 'Try it on your own'}
              </h2>
              <p>
                Work through the question first. You can ask for a hint anytime.
              </p>
            </section>
          )}
          {!solo && connection(q) ? (
            <Connection n={q} open={open} short />
          ) : (
            <section>
              <h3>{label(t)}</h3>
              {q >= 0 && (
                <div className="row">
                  <Tile icon={ClipboardList} gold />
                  Quiz 2 ·{' '}
                  {scores[q] == null
                    ? 'No score'
                    : scores[q] + '/' + max[q] + ' points'}
                </div>
              )}
              {prev !== undefined && (
                <div className="row">
                  <Tile icon={MessageCircle} />
                  Previous　 {statuses[prev]}
                </div>
              )}
              <div className="row">
                <Tile id={t} />
                Today　{' '}
                {done
                  ? help
                    ? 'With help'
                    : 'Solved solo'
                  : help
                    ? 'Guided practice'
                    : 'Solo practice'}
              </div>
              <button className="link" onClick={() => go('Progress')}>
                View all progress <ChevronRight />
              </button>
            </section>
          )}
        </aside>
      </div>
    </>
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
const monday = date => days(date, -((new Date(date).getUTCDay() + 6) % 7));
function Course({ practice, review }) {
  const [start, week] = state('2026-10-19'),
    [stage, setStage] = state(null),
    [detail, show] = state(null);
  const end = days(start, 6),
    list = [
      ...lectures.map(l => ({
        ...l,
        label: l.title,
        kind: 'lecture',
        detail: 'Lecture ' + l.number
      })),
      ...courseEvents
    ]
      .filter(e => e.date >= start && e.date <= end)
      .sort((a, b) => a.date.localeCompare(b.date));
  const current =
    list.find(e => e.number)?.number ||
    lectures.filter(l => l.date <= start).at(-1)?.number ||
    1;
  return (
    <>
      <Head tag="DSC 10　/　Fall 2026" title="Principles of Data Science">
        <a className="outline" href={url} target="_blank" rel="noreferrer">
          Course website <ExternalLink />
        </a>
      </Head>
      <section className="hero road">
        <div className="flex">
          <h2>Course roadmap</h2>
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
                Lectures {a}–{b}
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
              {[-1, 1].map(d => (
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
          {list.map(e => (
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
              <div>
                {e.label.replace('HW ', 'Homework ')}
                <p>{e.detail.split(' · due')[0]}</p>
              </div>
              {!inLab && e.date === '2026-10-19' ? (
                <em className="pass">Today</em>
              ) : e.detail.includes(' · due') ? (
                <strong>Due 11:59 PM</strong>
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
                <small>{inLab ? 'Fall 2026' : 'In 7 days'}</small>
                <h2>Midterm exam</h2>Monday, Oct 26　·　Lectures 1–12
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
              Review for midterm
            </CTA>
          </section>
          <section>
            <h3>Course information</h3>
            {[
              [
                'Syllabus & grading',
                'Policies and grade breakdown',
                'syllabus',
                FileText
              ],
              [
                'Class schedule',
                'Lecture, discussion and lab times',
                'calendar',
                Calendar
              ],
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
                  <p>{text}</p>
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
            .filter(t =>
              detail.number
                ? t.lecture === detail.number
                : detail.label.startsWith('Midterm') && t.lecture <= 12
            )
            .sort((a, b) => a.lecture - b.lecture)
            .map(t => (
              <button className="row" key={t.id} onClick={() => practice(t.id)}>
                Lecture {t.lecture}　{label(t.id)}
                <ChevronRight />
              </button>
            ))}
          <a className="link" href={url} target="_blank" rel="noreferrer">
            Course website <ExternalLink />
          </a>
        </Dialog>
      )}
    </>
  );
}
function Progress({ history, log, practice }) {
  const [expanded, toggle] = state(false),
    [filter, change] = state('term');
  const data = filter === 'term' ? history : log,
    keys = Object.keys(data),
    solved = keys.filter(t => data[t].includes(2)).length;
  const level = 1 + Math.floor(solved / 2),
    goal = Math.min(level * 2, 26),
    challenge =
      keys.find(t => data[t].at(-1) === 1) ||
      practiceTopics.find(t => !data[t]?.includes(2))?.id ||
      'histograms';
  const badges = [
    ['First solve', keys.some(t => data[t].some(Boolean)), Target],
    [
      'Comeback',
      keys.some(t =>
        data[t].some((x, i) => x && data[t].slice(0, i).includes(0))
      ),
      Repeat
    ],
    ['Solo six', solved >= 6, Star]
  ];
  return (
    <>
      <Head tag="DSC 10　/　Fall 2026" title="Your progress">
        <select
          aria-label="Progress history"
          value={filter}
          onChange={e => change(e.target.value)}
        >
          <option value="term">This term</option>
          <option value="local">My attempts</option>
        </select>
      </Head>
      <section className="hero progress flex">
        <div className="actions">
          <div className="medal">
            <Star />
          </div>
          <div>
            <small>Level {level}</small>
            <h2>
              {level < 3
                ? 'Data learner'
                : level === 3
                  ? 'Data explorer'
                  : 'Data analyst'}
            </h2>
            {keys.length} of {practiceTopics.length} topics practiced
          </div>
        </div>
        <div>
          <div className="flex">
            <h3>Topics solved solo</h3>
            <b>
              {solved} of {goal}
            </b>
          </div>
          <div className="meter">
            {Array.from({ length: goal }, (_, n) => (
              <i key={n} className={n < solved ? 'lit' : ''} />
            ))}
          </div>
          {solved === 26
            ? 'All topics solved solo!'
            : 'Solve ' +
              (goal - solved === 1 ? 'one more topic' : 'two more topics') +
              ' without a hint to reach Level ' +
              (level + 1) +
              '.'}
        </div>
      </section>
      <div className="grid">
        <section>
          <div className="flex">
            <h2>Practice by topic</h2>
            {keys.length > 5 && (
              <button className="link" onClick={() => toggle(!expanded)}>
                {expanded ? 'Show less' : 'View all ' + keys.length}
                <ChevronRight />
              </button>
            )}
          </div>
          <div className="table">
            <small>Topic</small>
            <small>Previous</small>
            <small>Latest</small>
          </div>
          {!keys.length && (
            <p>Start a challenge to see your first result here.</p>
          )}
          {keys.slice(0, expanded ? undefined : 5).map(t => {
            const values = data[t],
              last = values.at(-1);
            return (
              <button
                className="row table"
                key={t}
                onClick={() => practice(t, last === 1)}
              >
                <div className="actions">
                  <Tile id={t} />
                  <div>
                    {label(t)}
                    <p>Lecture {topic(t).lecture}</p>
                  </div>
                </div>
                <span>{statuses[values.at(-2)] || '—'}</span>
                <em className={['neutral', '', 'pass'][last]}>
                  {statuses[last]}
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
                Daily challenge
              </small>
              <span>
                <Clock />2 min
              </span>
            </div>
            <h2>{label(challenge)}</h2>
            <p>
              {data[challenge]?.at(-1) === 1
                ? 'You solved one with a hint. Try a new question on your own.'
                : 'Try this topic on your own to practice without hints.'}
            </p>
            <CTA onClick={() => practice(challenge, true)}>Start challenge</CTA>
          </section>
          <section>
            <div className="flex">
              <h3>Badges</h3>
              <span>{badges.filter(b => b[1]).length} of 3 earned</span>
            </div>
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
            <center>
              {solved < 6
                ? 'Solve 6 topics solo to earn Solo six.'
                : 'Solo six earned!'}
            </center>
          </section>
        </aside>
      </div>
    </>
  );
}
const root = createRoot(document.getElementById('root'));
if (document.documentElement.dataset.fall) {
  fetch('/profile', { headers: { 'X-Workspace': 'fall' }, cache: 'no-store' })
    .then(r => {
      if (!r.ok) throw Error();
      return r.json();
    })
    .then(profile => root.render(<App profile={profile} />))
    .catch(() =>
      root.render(
        <main>Fall profile unavailable. Reload the local preview.</main>
      )
    );
} else if (inLab) {
  fetch('../summaries?assignment=hw2', { cache: 'no-store' })
    .then(async r => {
      if (!r.ok) throw Error();
      const data = await r.json();
      if (!data?.ok || !data.hw) throw Error();
      root.render(<App activity={data} />);
    })
    .catch(() => root.render(<App activity={{ ok: false, hw: {} }} />));
} else root.render(<App />);
