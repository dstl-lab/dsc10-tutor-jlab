import React from 'react';
import { ChartNoAxesColumn, ChevronRight } from 'lucide-react';
const labels = [
  'Edits',
  'Runs',
  'Finished',
  'Errors',
  'Checks',
  'Passed',
  'Failed',
  'Tutor queries'
];
export function ActivityCard({ hw, onClick, activity }) {
  const count = Object.keys(hw).filter(k => k.startsWith('hw2_q')).length;
  const sums = labels.map((_, i) =>
    Object.values(hw).reduce((n, row) => n + row[i], 0)
  );
  return (
    <section className="activity-card">
      <div className="flex">
        <h2>
          <ChartNoAxesColumn />
          Homework 2 activity
        </h2>
        {Object.keys(hw).length > 0 && (
          <button className="link" onClick={onClick}>
            By question <ChevronRight />
          </button>
        )}
      </div>
      {activity ? (
        <p role="status">
          {!activity.ok
            ? 'Could not load saved activity. Reopen the dashboard to retry.'
            : !activity.enabled
              ? 'Recording is off. Only previously saved activity is shown.'
              : Object.keys(hw).length
                ? 'Saved in JupyterLab · ' +
                  count +
                  ' questions with linked activity'
                : 'No HW2 activity saved yet. Reopen the dashboard after working in HW2.'}
        </p>
      ) : (
        <p>Oct 13–15 · {count} of 28 questions with linked activity</p>
      )}
      <div className="counts">
        {labels.map((label, i) => (
          <div key={label}>
            <b>{Object.keys(hw).length ? sums[i] : '—'}</b>
            {label}
          </div>
        ))}
      </div>
      <p className="note">
        {activity ? (
          'Totals include saved unassigned activity and repeat checks. Reopen the dashboard to refresh.'
        ) : (
          <>
            Totals include unassigned activity. Edits and runs were
            reconstructed from notebook structure. Checks include retries.
          </>
        )}
      </p>
    </section>
  );
}
export function ActivityList({ hw, live }) {
  return (
    <>
      {live ? (
        <p>
          Saved HW2 activity. Checks include retries. Events without a question
          ID are shown separately.
        </p>
      ) : (
        <>
          <p>
            October 13–15, Pacific time. These logs cover only part of the
            homework period. Missing activity doesn’t imply a question was
            skipped.
          </p>
          <p>
            Grader IDs identify checks. Edits and runs are estimates. Only
            clear, nonconflicting question references link tutor queries.
            Unassigned events appear separately.
          </p>
        </>
      )}
      {Object.keys(hw)
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
        .map(key => {
          const v = hw[key];
          return (
            <div className="inset" key={key}>
              <h3>
                {key === 'citations'
                  ? 'Citations'
                  : key === 'check_all'
                    ? 'Full notebook check'
                    : key === 'unknown'
                      ? 'Unassigned'
                      : 'Question ' + key.slice(5).replace('_', '.')}
              </h3>
              <p>
                {labels
                  .map((name, i) => v[i] + ' ' + name.toLowerCase())
                  .join(' · ')}
              </p>
              {v[4] > v[5] + v[6] && (
                <span>{v[4] - v[5] - v[6]} checks with unknown outcome</span>
              )}
            </div>
          );
        })}
    </>
  );
}
