export interface QuizQuestionContent {
  prompt: string;
  code?: string;
  choices?: string[];
  dataTable?: boolean;
  categories?: boolean;
  charts?: boolean;
  histogram?: boolean;
}

// Condensed question restatements, not solutions. Public source: Fall 2026 Quiz 2A.
export const quizQuestions: Record<string, QuizQuestionContent> = {
  "1.1": {
    prompt: "Create oct3_cat by adding Elevation_Category to oct3 using the supplied elevation_category function.",
    categories: true,
  },
  "1.2": {
    prompt: "Identify which chart, A–D, this code produces.",
    code: `(oct3_cat
 .drop(columns=['Coastal'])
 .take(2 * np.arange(3) + 1)
 .take(np.arange(2))
 .groupby('Elevation_Category')
 .mean()
 .plot(kind='bar', y='Temp'))`,
    dataTable: true, categories: true, charts: true,
  },
  "2.1": {
    prompt: "Return a DataFrame of mean Temp for each (Elevation_Category, Coastal) combination.",
    categories: true,
  },
  "2.2": {
    prompt: "Determine this expression's output.",
    code: `legend = bpd.DataFrame().assign(
    Elevation_Category=['low', 'medium', 'high'],
    Color=['yellow', 'orange', 'red'])
oct3_cat.merge(legend, on='Elevation_Category').shape[0]`,
    choices: ["3", "9", "10", "13", "30"], dataTable: true, categories: true,
  },
  "2.3": {
    prompt: "Determine this expression's output.",
    code: `legend2 = bpd.DataFrame().assign(
    Elevation_Category=['low', 'medium', 'medium', 'high'],
    Color=['yellow', 'orange', 'red', 'maroon'])
oct3_cat.merge(legend2, on='Elevation_Category').shape[0]`,
    choices: ["10", "12", "14", "16", "20"], dataTable: true, categories: true,
  },
  "3.1": {
    prompt: "For a density histogram of oct3's Temp values with bins=np.arange(90,110,5), find the tallest bar's height.",
    dataTable: true,
  },
  "3.2": {
    prompt: "For 200 locations, all within [80,110], find X in this density histogram.",
    histogram: true,
  },
  "3.3": {
    prompt: "Using this histogram of 200 locations, how many have Temp in [90,100)?",
    histogram: true,
  },
};

export const histogramBins = [
  { interval: "[80, 90)", height: "0.02" },
  { interval: "[90, 95)", height: "0.04" },
  { interval: "[95, 100)", height: "0.06" },
  { interval: "[100, 110]", height: "X" },
];
