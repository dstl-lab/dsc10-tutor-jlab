export interface HomeworkLink {
  id: string; relationship: "Direct component" | "Partial connection" | "Related reasoning";
  shared: string; difference: string;
}
export interface ItemExplanation {
  title: string; summary: string; steps: string[]; gap?: string; reflection: string; keyIdea: string;
  links: HomeworkLink[];
}

export const homeworkSummaries: Record<string, string> = {
  "1.6": "Calculate average numerical statistics for each category.",
  "1.8": "Add a computed strength column and order the rows.",
  "2.1": "Parse year strings with a function and transform a column.",
  "2.3": "Count categories and keep the five most common.",
  "2.4": "Make an ordered horizontal bar chart from category counts.",
  "3.2": "Apply a dictionary-lookup function to replace a column.",
  "3.4": "Apply a word-count function and organize the resulting table.",
  "3.7": "Filter brands, calculate grouped averages, and plot them.",
  "4.1": "Distinguish a frequency histogram from a density histogram.",
  "4.2": "Reason about a density histogram after rescaling observations.",
  "4.3": "Estimate the fraction of observations in a histogram interval.",
};

export const itemExplanations: Record<string, ItemExplanation> = {
  "1.1": {
    title: "Apply a function and add a column", summary: "Transform elevations into categories and retain the original table columns.",
    steps: ["Choose a Series", "Apply a scalar function", "Assign the result"],
    reflection: "Why must the function accept one value, even though the result is a whole column?",
    keyIdea: "Applying a scalar function repeats the same transformation for each Series value. Assigning the resulting Series attaches those outputs to the table.",
    links: [
      { id: "1.8", relationship: "Direct component", shared: "Both tasks attach values computed from a scalar function to a DataFrame.", difference: "The homework also orders rows. The quiz supplies its categorization function rather than asking you to derive a strength formula." },
      { id: "2.1", relationship: "Partial connection", shared: "Both use a scalar transformation to produce a new column of values.", difference: "The homework includes parsing and defining a function; the quiz already provides the function's behavior." },
      { id: "3.2", relationship: "Direct component", shared: "Both connect a function's per-value output to an entire column.", difference: "The homework replaces values using a lookup; the quiz adds a categorical column while preserving existing columns." },
      { id: "3.4", relationship: "Direct component", shared: "Both apply a scalar function and attach its results to the table.", difference: "Word counting and table organization are extra homework steps, not the quiz's elevation-categorization task." },
    ],
  },
  "1.2": {
    title: "Trace rows, grouped averages, and a bar plot", summary: "Follow consecutive positional selections, then determine what grouped means the plot shows.",
    steps: ["Select rows", "Select again", "Group and average", "Interpret the plot"],
    gap: "The linked homework does not isolate consecutive positional selections. The second selection acts on the already-reduced table, not the original rows.",
    reflection: "If rows are removed before taking each group's mean, could the mean change? Explain why.",
    keyIdea: "A mean depends on which observations remain in the group. Trace the rows first; then calculate summaries. A bar plot represents those summaries, not the original rows.",
    links: [
      { id: "1.6", relationship: "Direct component", shared: "Both calculate a numerical average separately for each category. The reusable idea is grouping rows before taking their mean.", difference: "The homework averages the available rows of each category. The quiz first changes which rows remain, so you must trace those selections before averaging." },
      { id: "2.3", relationship: "Partial connection", shared: "Both reduce rows to one summary per category.", difference: "The homework uses counts and ranks categories. A count is not a mean, and it does not determine the quiz's bar heights." },
      { id: "2.4", relationship: "Direct component", shared: "Both associate categories with numerical bar heights.", difference: "The homework constructs a horizontal count plot. The quiz asks you to identify a plot of averages after row selection." },
      { id: "3.7", relationship: "Partial connection", shared: "Both combine choosing data, grouped averages, and a categorical plot.", difference: "The homework filters brands and orders a horizontal plot. The quiz's positional selections change the observations before grouping." },
    ],
  },
  "2.1": {
    title: "Group by two columns", summary: "Aggregate using combinations of two column values as the group keys.",
    steps: ["Choose two keys", "Form key pairs", "Aggregate each pair"],
    gap: "Homework 2 groups on individual columns. A string describing several genres is still one column value, not grouping by multiple columns.",
    reflection: "How would grouping by a pair of columns split rows differently from grouping by just one?",
    keyIdea: "Two rows belong together only when both grouping values match. Revisit Lecture 9 and work through a small two-key table.", links: [],
  },
  "2.2": {
    title: "Merge with unique matching keys", summary: "Predict how a merge changes row count when the right table has unique keys.",
    steps: ["Inspect keys", "Count matches", "Count output rows"],
    gap: "There is no direct merge-cardinality question in Homework 2. Its absence is a coverage gap, not evidence that homework practice was missing.",
    reflection: "What happens to a left-hand row if it has no matching key? What if it has two?",
    keyIdea: "For an inner merge, count the matching right-hand rows for each left-hand row. One match produces one output row; no match produces none. Revisit Lecture 9.", links: [],
  },
  "2.3": {
    title: "Merge with repeated matching keys", summary: "Account for multiple matches when keys repeat in the right table.",
    steps: ["Inspect repeated keys", "Count matching pairs", "Sum the output rows"],
    gap: "Homework 2 does not directly test merge row multiplication. Revisit Lecture 9 rather than treating a different homework operation as equivalent.",
    reflection: "Why can merging two tables produce more rows than either input?",
    keyIdea: "A repeated key can produce several matching row pairs. Count pairs for each key, then add them; a merge is not simply attaching one value to every original row.", links: [],
  },
  "3.1": {
    title: "Calculate histogram density", summary: "Relate the fraction of observations in a bin to its width and density height.",
    steps: ["Find the bin fraction", "Find the bin width", "Calculate density"],
    reflection: "If a bin has the same observation fraction but twice the width, what happens to its height?",
    keyIdea: "Density height is fraction divided by width. Equal fractions can have different heights; the area, not height alone, represents the fraction.",
    links: [
      { id: "4.1", relationship: "Related reasoning", shared: "Both distinguish density from an unnormalized frequency height.", difference: "Choosing histogram code does not itself demonstrate the numerical bin-height calculation required on the quiz." },
      { id: "4.2", relationship: "Related reasoning", shared: "Both connect a change in width to the height needed to preserve area.", difference: "The homework rescales an axis; the quiz calculates a particular density height from observations and bin edges." },
      { id: "4.3", relationship: "Related reasoning", shared: "Both rely on a bin's area representing an observation fraction.", difference: "The homework estimates fractions from a plot. The quiz works in the other direction to obtain a height." },
    ],
  },
  "3.2": {
    title: "Recover a missing histogram height", summary: "Use total area and unequal bin widths to find an unknown density height.",
    steps: ["Calculate known areas", "Find remaining area", "Divide by bin width"],
    reflection: "Why is adding the displayed bar heights not enough to recover the missing value?",
    keyIdea: "Density areas sum to one. Multiply each known height by its own width, subtract their sum from one, then divide the remaining area by the missing bin's width.",
    links: [
      { id: "4.2", relationship: "Related reasoning", shared: "Both use preservation of total area when histogram widths change.", difference: "The quiz uses unequal-width bins and an unknown height rather than rescaling all observations." },
      { id: "4.3", relationship: "Related reasoning", shared: "Both interpret areas as fractions of observations.", difference: "The quiz requires exact area accounting and a missing-height calculation rather than estimating a visible interval's fraction." },
    ],
  },
  "3.3": {
    title: "Turn histogram area into a count", summary: "Translate an interval's observation fraction into an expected number of observations.",
    steps: ["Find interval area", "Interpret as a fraction", "Multiply by total count"],
    reflection: "What extra information do you need to convert a histogram fraction into a number of observations?",
    keyIdea: "Multiply the interval's fraction by the total number of observations. Density height alone is not that fraction; account for the interval width first.",
    links: [{ id: "4.3", relationship: "Related reasoning", shared: "Both interpret histogram interval areas as observation fractions.", difference: "The quiz adds a conversion from fraction to count and shares histogram context with its earlier parts." }],
  },
};

