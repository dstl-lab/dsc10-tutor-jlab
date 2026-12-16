import { coursePractice } from "./course-practice";

export type PracticeConceptId = "filtering" | "indexing" | "aggregation" | "study-design" | "expressions" | "arrays" | "visualization" | "histograms" | "functions" | "merging" | "iteration" | "probability" | "simulation" | "sampling" | "bootstrap" | "intervals" | "standardization" | "clt" | "sample-size" | "hypotheses" | "tvd" | "test-decisions" | "permutation" | "correlation" | "regression" | "residuals";

export interface PracticeQuestion {
  id: string;
  prompt: string;
  choices: string[];
  answer: number;
  hint: string;
  explanation: string;
}

export interface PracticeTopic {
  id: PracticeConceptId;
  label: string;
  lecture: number;
  diagnostic: PracticeQuestion;
  transfer: PracticeQuestion;
}

// Authored examples, not a real DSC 10 assessment or a validated mastery measure.
export const practiceTopics: PracticeTopic[] = [
  {
    "id": "filtering",
    "lecture": 5,
    "label": "Filtering rows",
    "diagnostic": {
      "id": "filtering-challenge-1",
      "prompt": "A table has rows (id, score, attempts): (A, 80, 1), (B, 65, 3), (C, 90, 4), (D, 70, 2). Keep rows where score >= 70 AND attempts <= 2. Then sort by score descending. Which ordered IDs remain?",
      "choices": [
        "A, D",
        "C, A, D",
        "D, A",
        "A"
      ],
      "answer": 0,
      "hint": "Evaluate both conditions on each row before sorting. Passing just one condition is insufficient.",
      "explanation": "A and D satisfy both conditions. C fails the attempts condition and B fails the score condition. Descending scores put A (80) before D (70)."
    },
    "transfer": {
      "id": "filtering-challenge-2",
      "prompt": "Rows (id, score, attempts) are (P, 72, 3), (Q, 60, 1), (R, 85, 4), (S, 70, 2). Keep rows where (score >= 70 OR attempts == 1) AND attempts < 4. What fraction of the original rows remains?",
      "choices": [
        "1/2",
        "3/4",
        "1",
        "1/4"
      ],
      "answer": 1,
      "hint": "Apply the parenthesized OR first, then the final AND.",
      "explanation": "P, Q, and S pass; R fails attempts < 4. Three of the original four rows remain, giving 3/4."
    }
  },
  {
    "id": "indexing",
    "lecture": 4,
    "label": "Indexing and bounds",
    "diagnostic": {
      "id": "indexing-challenge-1",
      "prompt": "A DataFrame has row labels [10, 20, 30] and scores [40, 90, 70] in that order. After sorting scores descending, what score does .get('score').iloc[1] return?",
      "choices": [
        "90",
        "70",
        "40",
        "An error because label 1 is missing"
      ],
      "answer": 1,
      "hint": "iloc selects a zero-based position in the current ordering, not an index label.",
      "explanation": "Sorting gives scores [90, 70, 40], with labels [20, 30, 10]. Position 1 is the second row, whose score is 70."
    },
    "transfer": {
      "id": "indexing-challenge-2",
      "prompt": "Rows (label, score) are (101, 55), (205, 95), (309, 75), (412, 85). Filter score >= 75, then sort score ascending. Which pair describes the row at .iloc[1]: (label, score)?",
      "choices": [
        "(309, 75)",
        "(205, 95)",
        "(412, 85)",
        "(1, 85)"
      ],
      "answer": 2,
      "hint": "Filtering preserves labels; sorting changes positions.",
      "explanation": "The retained rows in ascending order are (309,75), (412,85), (205,95). Position 1 selects (412,85); the label does not become 1."
    }
  },
  {
    "id": "aggregation",
    "lecture": 5,
    "label": "Grouping and aggregation",
    "diagnostic": {
      "id": "aggregation-challenge-1",
      "prompt": "Section A has 2 students with mean score 90. Section B has 8 students with mean score 60. A student averages the two section means and reports 75 as the overall mean. What is the correct overall mean, and why?",
      "choices": [
        "75; each section contributes equally",
        "66; weight each mean by its student count",
        "60; choose the larger section",
        "150; add the section means"
      ],
      "answer": 1,
      "hint": "Reconstruct each section's total score before dividing by the total number of students.",
      "explanation": "The total score is 2×90 + 8×60 = 660 across 10 students, so the mean is 66. An unweighted mean of means incorrectly gives equal influence to unequal groups."
    },
    "transfer": {
      "id": "aggregation-challenge-2",
      "prompt": "Workshop A has 3 participants with mean completion time 20 minutes. Workshop B has 7 participants with mean 40 minutes. Two new participants, each taking 10 minutes, join A. What is the new overall mean across both workshops?",
      "choices": [
        "25 minutes",
        "30 minutes",
        "35 minutes",
        "28 minutes"
      ],
      "answer": 1,
      "hint": "Update the total time and participant count, not just the average of group averages.",
      "explanation": "Original total time is 3×20 + 7×40 = 340. Add 20 minutes for two new participants: 360 minutes across 12 people, giving 30 minutes."
    }
  }
  , ...coursePractice
];

