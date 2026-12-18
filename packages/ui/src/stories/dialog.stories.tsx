import type { Meta, StoryObj } from "@storybook/react-vite";
import {
    AlertDialog,
    AlertDialogBackdrop,
    AlertDialogClose,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "../components/alert-dialog";
import { Button, buttonClass } from "../components/button";
import {
    Dialog,
    DialogBackdrop,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogTitle,
    DialogTrigger,
} from "../components/dialog";
import { Field, FieldLabel } from "../components/field";
import { Input } from "../components/input";

const meta: Meta = { title: "Components/Dialog" };
export default meta;

/** A dialog for a task, an alert dialog to confirm something hard to undo. */
export const All: StoryObj = {
    name: "Dialog",
    render: () => (
        <div className="flex gap-4">
            <Dialog>
                <DialogTrigger className={buttonClass("primary")}>New project</DialogTrigger>
                <DialogBackdrop />
                <DialogContent>
                    <div className="flex flex-col gap-2">
                        <DialogTitle>New project</DialogTitle>
                        <DialogDescription>Documents and people are kept per project.</DialogDescription>
                    </div>
                    <Field name="name">
                        <FieldLabel>Project name</FieldLabel>
                        <Input placeholder="Billing platform" />
                    </Field>
                    <div className="flex gap-3">
                        <Button size="lg">Create</Button>
                        <DialogClose className="h-12">Cancel</DialogClose>
                    </div>
                </DialogContent>
            </Dialog>
            <AlertDialog>
                <AlertDialogTrigger className={buttonClass("danger")}>Delete project</AlertDialogTrigger>
                <AlertDialogBackdrop />
                <AlertDialogContent>
                    <AlertDialogTitle>Delete “Billing platform”?</AlertDialogTitle>
                    <AlertDialogDescription>
                        Its documents are deleted for everyone. This can’t be undone.
                    </AlertDialogDescription>
                    <div className="mt-3 flex justify-end gap-3">
                        <AlertDialogClose value="cancel">Cancel</AlertDialogClose>
                        <AlertDialogClose
                            value="confirm"
                            variant="danger"
                            data-agent-confirm="Delete the project"
                        >
                            Delete project
                        </AlertDialogClose>
                    </div>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    ),
};
