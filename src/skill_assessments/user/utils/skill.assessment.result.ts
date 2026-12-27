interface AssessmentAnswerForScoring {
  selectedOption: {
    isCorrect: boolean;
  };
}

const TOTAL_QUESTIONS = 25;
const POINTS_PER_QUESTION = 4;
const PASSING_SCORE = 75;

export const calculateAssessmentResult = (
  answers: AssessmentAnswerForScoring[],
) => {
  const correctCount = answers.filter(
    (answer) => answer.selectedOption.isCorrect,
  ).length;

  const incorrectCount = TOTAL_QUESTIONS - correctCount;

  const score = correctCount * POINTS_PER_QUESTION;

  const isPassed = score >= PASSING_SCORE;

  return {
    correctCount,
    incorrectCount,
    score,
    isPassed,
  };
};
