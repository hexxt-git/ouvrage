import type { Meta, StoryObj } from "@storybook/react-vite";
import { Skeleton } from "../components/skeleton";

const meta: Meta = { title: "Components/Skeleton" };
export default meta;

export const All: StoryObj = {
    name: "Skeleton",
    render: () => (
        <div className="flex w-80 items-center gap-3">
            <Skeleton className="size-10 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="w-3/5" />
                <Skeleton className="h-3 w-4/5" />
            </div>
            <Skeleton className="h-7 w-16 rounded-full" />
        </div>
    ),
};
