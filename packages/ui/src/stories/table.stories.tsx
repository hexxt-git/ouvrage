import type { Meta, StoryObj } from "@storybook/react-vite";
import { Input } from "../components/input";
import {
    Avatar,
    Badge,
    Table,
    TableCard,
    TableCell,
    TableFooter,
    TableHead,
    TableHeader,
    TableRow,
    TableSortHeader,
    TableToolbar,
} from "../components/table";

const meta: Meta = { title: "Components/Table" };
export default meta;

const DOCUMENTS = [
    ["Billing platform", "Amina Haddad", "positive", "Approved"],
    ["Field maintenance app", "Karim Belaïd", "waiting", "In review"],
    ["Supplier portal", "Claire Dubois", "neutral", "Draft"],
    ["Archive migration", "Yacine Mansouri", "negative", "Rejected"],
] as const;

export const All: StoryObj = {
    name: "Table",
    render: () => (
        <TableCard>
            <TableToolbar>
                <Input
                    type="search"
                    aria-label="Search documents"
                    placeholder="Search documents"
                    className="h-11 max-w-80 border-table-line text-sm"
                />
            </TableToolbar>
            <Table>
                <TableHead>
                    <tr>
                        <TableSortHeader className="w-1/2" direction="asc" onSort={() => {}}>
                            Document
                        </TableSortHeader>
                        <TableSortHeader direction={null} onSort={() => {}}>
                            Owner
                        </TableSortHeader>
                        <TableHeader>Status</TableHeader>
                    </tr>
                </TableHead>
                <tbody>
                    {DOCUMENTS.map(([title, owner, tone, status]) => (
                        <TableRow key={title}>
                            <TableCell className="font-semibold">{title}</TableCell>
                            <TableCell>
                                <span className="flex items-center gap-3">
                                    <Avatar name={owner} email={`${owner}@example.com`} />
                                    {owner}
                                </span>
                            </TableCell>
                            <TableCell>
                                <Badge tone={tone} dot>
                                    {status}
                                </Badge>
                            </TableCell>
                        </TableRow>
                    ))}
                </tbody>
            </Table>
            <TableFooter>
                <p className="font-display text-sm font-medium text-muted">4 documents</p>
            </TableFooter>
        </TableCard>
    ),
};
