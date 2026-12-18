import type { Meta, StoryObj } from "@storybook/react-vite";
import { Field, FieldDescription, FieldError, FieldLabel } from "../components/field";
import { Input, PasswordInput, Textarea } from "../components/input";
import { OTPInput } from "../components/otp-input";

const meta: Meta = { title: "Components/Input" };
export default meta;

export const All: StoryObj = {
    name: "Input",
    render: () => (
        <div className="grid max-w-220 items-start gap-8 md:grid-cols-2">
            <Field name="project">
                <FieldLabel>Project name</FieldLabel>
                <Input placeholder="Billing platform" />
                <FieldDescription>Your team sees this name.</FieldDescription>
            </Field>
            <Field name="email" invalid>
                <FieldLabel>Email, invalid</FieldLabel>
                <Input type="email" defaultValue="amina@" />
                <FieldError>Enter a full email address.</FieldError>
            </Field>
            <Field name="workspace" disabled>
                <FieldLabel>Workspace, disabled</FieldLabel>
                <Input defaultValue="Atlas Énergie" />
            </Field>
            <Field name="password">
                <FieldLabel>Password</FieldLabel>
                <PasswordInput
                    defaultValue="correct horse"
                    showLabel="Show password"
                    showText="Show"
                    hideText="Hide"
                />
            </Field>
            <Field name="summary">
                <FieldLabel>Summary</FieldLabel>
                <Textarea rows={4} placeholder="What does this document cover?" />
            </Field>
            <Field name="code">
                <FieldLabel>Code</FieldLabel>
                <OTPInput defaultValue="4820" />
            </Field>
        </div>
    ),
};
