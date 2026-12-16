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
export function ActivityCard({ hw, onClick }) {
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
        <button className="link" onClick={onClick}>
          By question <ChevronRight />
        </button>
      </div>
      <p>Oct 13–15 · {count} of 28 questions with linked activity</p>
      <div className="counts">
        {labels.map((label, i) => (
          <div key={label}>
            <b>{Object.keys(hw).length ? sums[i] : '—'}</b>
            {label}
          </div>
        ))}
      </div>
      <p className="note">
        Totals include unassigned activity. Edits and runs were reconstructed
        from notebook structure. Checks include retries.
      </p>
    </section>
  );
}
export function ActivityList({ hw }) {
  return (
    <>
      <p>
        October 13–15, Pacific time. These logs cover only part of the homework
        period. Missing activity doesn’t imply a question was skipped.
      </p>
      <p>
        Grader IDs identify checks. Edits and runs are estimates. Only clear,
        nonconflicting question references link tutor queries. Unassigned events
        appear separately.
      </p>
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
