// Official Fall 2026 homepage and syllabus, checked 2026-11-29.
// Snapshot only: do not infer submissions or attendance from these dates.
export const scheduleSource = "https://dsc10.com/";
export const scheduleChecked = "2026-11-29";
export const courseTerm = "Fall 2026";
export const scheduledLectures = [
  ["2026-09-25", "Introduction"], ["2026-09-28", "Expressions and Data Types"],
  ["2026-09-30", "Strings and Arrays"], ["2026-10-02", "Arrays and DataFrames"],
  ["2026-10-05", "Querying and Grouping"], ["2026-10-07", "Grouping and Data Visualization"],
  ["2026-10-09", "Distributions and Histograms"], ["2026-10-12", "Functions and Applying"],
  ["2026-10-14", "Grouping on Multiple Columns, Merging"], ["2026-10-16", "Conditional Statements and Iteration"],
  ["2026-10-19", "Probability"], ["2026-10-21", "Simulation"],
  ["2026-10-23", "Distributions and Sampling"], ["2026-10-28", "Bootstrapping and Confidence Intervals"],
  ["2026-10-30", "Confidence Intervals, Center, and Spread"], ["2026-11-02", "Standardization and the Normal Distribution"],
  ["2026-11-04", "The Central Limit Theorem"], ["2026-11-06", "Choosing Sample Sizes, Statistical Models"],
  ["2026-11-09", "Hypothesis Testing"], ["2026-11-13", "Hypothesis Testing and Total Variation Distance"],
  ["2026-11-16", "TVD, Hypothesis Testing, and Permutation Testing"], ["2026-11-18", "Permutation Testing"],
  ["2026-11-20", "Correlation"], ["2026-11-23", "Regression and Least Squares"],
  ["2026-11-30", "Residuals and Inference"],
].map(([date, title], index) => ({ number: index + 1, date, title, source: scheduleSource }));

export type CourseEventKind = "lab" | "homework" | "project" | "quiz" | "exam" | "review";
export interface CourseEvent { id: string; date: string; kind: CourseEventKind; label: string; detail: string; source: string; lectureRange?: [number, number]; }
const event = (date: string, kind: CourseEventKind, label: string, detail: string, lectureRange?: [number, number]): CourseEvent => ({id: `${kind}-${date}`, date, kind, label, detail, source: scheduleSource, lectureRange});
export const courseEvents: CourseEvent[] = [
  event("2026-10-01", "lab", "Lab 0", "Python expressions and types · due 11:59 PM"),
  event("2026-10-06", "lab", "Lab 1", "Arrays and tables · due 11:59 PM"),
  event("2026-10-08", "homework", "HW 1", "Python, arrays and tables · due 11:59 PM"),
  event("2026-10-09", "quiz", "Quiz 1", "Covers Lectures 1–5 · enrolled lab section", [1,5]),
  event("2026-10-13", "lab", "Lab 2", "Plots and functions · due 11:59 PM"),
  event("2026-10-15", "homework", "HW 2", "Tables, plots and functions · due 11:59 PM"),
  event("2026-10-16", "quiz", "Quiz 2", "Covers Lectures 6–9 · enrolled lab section", [6,9]),
  event("2026-10-20", "lab", "Lab 3", "Tables, control flow and probability · due 11:59 PM"),
  event("2026-10-22", "homework", "HW 3", "Tables, control flow and probability · due 11:59 PM"),
  event("2026-10-26", "exam", "Midterm exam", "Covers Lectures 1–12 · enrolled lecture slot"),
  event("2026-10-29", "project", "Midterm project", "Due 11:59 PM"),
  event("2026-11-03", "lab", "Lab 4", "Simulation, samples and bootstrap · due 11:59 PM"),
  event("2026-11-05", "homework", "HW 4", "Simulation, samples and bootstrap · due 11:59 PM"),
  event("2026-11-06", "quiz", "Quiz 3", "Covers Lectures 13–16 · enrolled lab section", [13,16]),
  event("2026-11-10", "lab", "Lab 5", "Variability and normal distributions · due 11:59 PM"),
  event("2026-11-12", "homework", "HW 5", "Normal distributions and CLT · due 11:59 PM"),
  event("2026-11-17", "lab", "Lab 6", "Hypothesis tests · due 11:59 PM"),
  event("2026-11-19", "homework", "HW 6", "Hypothesis and permutation tests · due 11:59 PM"),
  event("2026-11-20", "quiz", "Quiz 4", "Covers Lectures 17–21 · enrolled lab section", [17,21]),
  event("2026-12-01", "lab", "Lab 7", "Regression · due 11:59 PM"),
  event("2026-12-02", "review", "Course review", "Review session; not a numbered lecture"),
  event("2026-12-03", "project", "Final project", "Due 11:59 PM"),
  event("2026-12-04", "review", "Review & career services", "Course wrap-up; not a numbered lecture"),
  event("2026-12-05", "exam", "Final exam", "3–6 PM · cumulative"),
];
export const eventLabels: Record<CourseEventKind, string> = {lab:"Lab", homework:"HW", project:"Project", quiz:"Quiz", exam:"Exam", review:"Review"};
export function courseDate(date: string) { return new Intl.DateTimeFormat("en-US", {month:"short", day:"numeric", timeZone:"America/Los_Angeles"}).format(new Date(`${date}T12:00:00-08:00`)); }
export function eventsAfterLecture(number: number) {
  const lecture = scheduledLectures.find(item => item.number === number);
  const next = scheduledLectures.find(item => item.number === number + 1);
  return lecture ? courseEvents.filter(item => item.date >= lecture.date && (!next || item.date < next.date)) : [];
}
