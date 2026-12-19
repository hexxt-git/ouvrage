import type { Meta, StoryObj } from "@storybook/react-vite";
import { Skeleton } from "../components/skeleton";

const meta: Meta = { title: "Components/Skeleton" };
export default meta;

export const All: StoryObj = {
    name: "Skeleton",
    render: () => (
        <div className="flex w-80 items-center gap-3">
            <Skeleton className="size-10 rounded-full" />
            <div className="flex-1">
                <Skeleton className="h-6 w-4/5" />
            </div>
            <Skeleton className="h-7 w-16 rounded-full" />
        </div>
    ),
};
