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
import { Field, FieldDescription, FieldError, FieldLabel } from "../components/field";
import { Input, PasswordInput, Textarea } from "../components/input";
import { SegmentedControl, SegmentedControlItem } from "../components/segmented-control";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/select";

const meta: Meta = { title: "Design system/Controls" };
export default meta;

export const Buttons: StoryObj = {
    render: () => (
        <div className="flex flex-wrap gap-3">
            <Button>Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Danger</Button>
            <Button disabled>Disabled</Button>
            <Button onClick={() => new Promise((resolve) => setTimeout(resolve, 1500))}>
                Pending on press
            </Button>
        </div>
    ),
};

export const Fields: StoryObj = {
    render: () => (
        <form className="flex max-w-sm flex-col gap-4" onSubmit={(event) => event.preventDefault()}>
            <Field name="title">
                <FieldLabel>Title</FieldLabel>
                <Input required />
                <FieldDescription>Shown in the document list.</FieldDescription>
                <FieldError />
            </Field>
            <Field name="password">
                <FieldLabel>Password</FieldLabel>
                <PasswordInput required showLabel="Show password" hideLabel="Hide" />
            </Field>
            <Field name="brief">
                <FieldLabel>Brief</FieldLabel>
                <Textarea />
            </Field>
            <Field>
                <FieldLabel>Type</FieldLabel>
                <Select name="kind" defaultValue="prd">
                    <SelectTrigger>
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="prd">Product requirements (PRD)</SelectItem>
                        <SelectItem value="brd">Business requirements (BRD)</SelectItem>
                    </SelectContent>
                </Select>
            </Field>
            <Button type="submit">Submit</Button>
        </form>
    ),
};

export const Segmented: StoryObj = {
    render: () => (
        <SegmentedControl aria-label="Theme" defaultValue="system">
            <SegmentedControlItem value="light">Light</SegmentedControlItem>
            <SegmentedControlItem value="dark">Dark</SegmentedControlItem>
            <SegmentedControlItem value="system">System</SegmentedControlItem>
        </SegmentedControl>
    ),
};

export const ConfirmDialog: StoryObj = {
    render: () => (
        <AlertDialog>
            <AlertDialogTrigger className={buttonClass("danger")}>Delete document</AlertDialogTrigger>
            <AlertDialogBackdrop />
            <AlertDialogContent>
                <AlertDialogTitle>Delete “Checkout PRD”?</AlertDialogTitle>
                <AlertDialogDescription>The document is deleted for good.</AlertDialogDescription>
                <div className="flex justify-end gap-2">
                    <AlertDialogClose>Cancel</AlertDialogClose>
                    <AlertDialogClose value="confirm" variant="danger">
                        Delete forever
                    </AlertDialogClose>
                </div>
            </AlertDialogContent>
        </AlertDialog>
    ),
};
