import type { Question } from "@ouvrage/shared";
import { RichText } from "@/components/common/rich-text/rich-text";
import { AmountInput } from "./amount-input";
import { ChipsInput } from "./chips-input";
import { ChoiceInput } from "./choice-input";
import { FilesInput } from "./files-input";
import { MatrixInput } from "./matrix-input";
import { ProposalsInput } from "./proposals-input";
import { QuantitiesInput } from "./quantities-input";
import { RankingInput } from "./ranking-input";
import { SharesInput } from "./shares-input";
import { TimelineInput } from "./timeline-input";
import { TradeoffInput } from "./tradeoff-input";

/** The control for a question, whatever its type. `value` has the shape `AnswerValues` gives that type. */
export function QuestionInput({
    question: { input, prompt },
    value,
    onChange,
    labelledBy,
}: {
    question: Question;
    value: unknown;
    onChange: (value: unknown) => void;
    labelledBy: string;
}) {
    const shared = { value: value as never, onChange, labelledBy };
    switch (input.type) {
        case "text":
            return (
                <RichText
                    single
                    labelledBy={labelledBy}
                    placeholder={input.placeholder}
                    value={value as string}
                    onValueChange={onChange}
                />
            );
        case "longText":
            return (
                <RichText
                    labelledBy={labelledBy}
                    placeholder={input.placeholder}
                    value={value as string}
                    onValueChange={onChange}
                    className="max-h-80 min-h-40"
                />
            );
        case "choice":
            return <ChoiceInput input={input} {...shared} />;
        case "chips":
            return <ChipsInput input={input} {...shared} />;
        case "amount":
            return <AmountInput input={input} {...shared} />;
        case "timeline":
            return <TimelineInput input={input} {...shared} />;
        case "ranking":
            return <RankingInput value={value as never} onChange={onChange} label={prompt} />;
        case "tradeoff":
            return <TradeoffInput input={input} {...shared} />;
        case "quantities":
            return <QuantitiesInput input={input} {...shared} />;
        case "matrix":
            return <MatrixInput input={input} {...shared} />;
        case "shares":
            return <SharesInput input={input} {...shared} />;
        case "proposals":
            return <ProposalsInput input={input} {...shared} />;
        case "files":
            return <FilesInput input={input} {...shared} />;
    }
}
