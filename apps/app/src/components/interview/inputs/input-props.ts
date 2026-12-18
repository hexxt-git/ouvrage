import type { AnswerValues, InputOf, QuestionType } from "@ouvrage/shared";

export type InputProps<Type extends QuestionType> = {
    input: InputOf<Type>;
    value: AnswerValues[Type];
    onChange: (value: AnswerValues[Type]) => void;
    /** Id of the question, which names the control. */
    labelledBy: string;
};
