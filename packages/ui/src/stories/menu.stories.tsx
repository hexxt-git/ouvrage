import type { Meta, StoryObj } from "@storybook/react-vite";
import { buttonClass } from "../components/button";
import { Icon } from "../components/icon";
import {
    Menu,
    MenuContent,
    MenuGroupLabel,
    MenuItem,
    MenuRadioGroup,
    MenuRadioItem,
    MenuSeparator,
    MenuSub,
    MenuSubContent,
    MenuSubTrigger,
    MenuTrigger,
} from "../components/menu";

const meta: Meta = { title: "Components/Menu" };
export default meta;

export const All: StoryObj = {
    name: "Menu",
    render: () => (
        <Menu>
            <MenuTrigger className={buttonClass("outline")}>Open menu</MenuTrigger>
            <MenuContent sideOffset={4}>
                <MenuItem value="settings">
                    <Icon name="setting" />
                    Settings
                </MenuItem>
                <MenuItem value="move" disabled>
                    <Icon name="building" />
                    Move
                </MenuItem>
                <MenuSub>
                    <MenuSubTrigger>
                        <Icon name="document-text" />
                        Export as
                    </MenuSubTrigger>
                    <MenuSubContent>
                        <MenuItem value="pdf">PDF</MenuItem>
                        <MenuItem value="word">Word</MenuItem>
                    </MenuSubContent>
                </MenuSub>
                <MenuSeparator />
                <MenuRadioGroup name="workspace" defaultValue="atlas">
                    <MenuGroupLabel>Workspaces</MenuGroupLabel>
                    <MenuRadioItem value="atlas">Atlas Énergie</MenuRadioItem>
                    <MenuRadioItem value="northwind">Northwind</MenuRadioItem>
                </MenuRadioGroup>
                <MenuSeparator />
                <MenuItem value="delete" destructive>
                    Delete
                </MenuItem>
            </MenuContent>
        </Menu>
    ),
};
