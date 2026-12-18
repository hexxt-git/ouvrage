import { Skeleton } from "@ouvrage/ui/skeleton";
import { Loading } from "@/components/common/loading";

/** The invitation while it is looked up: a title, its card, and the buttons. */
export function InviteSkeleton() {
    return (
        <Loading className="flex w-full max-w-110 flex-col gap-8 short:gap-4">
            <div className="flex flex-col gap-3">
                <Skeleton className="h-10 w-4/5" />
                <Skeleton className="h-5 w-3/5" />
            </div>
            <Skeleton className="h-36 rounded-panel" />
            <Skeleton className="h-12 rounded-button" />
        </Loading>
    );
}
