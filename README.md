# Auto Insert Parent Note

An Obsidian plugin that allows you to create child notes with automatic parent link insertion in the frontmatter or note body via the context menu.

## Features

- **Context Menu Integration**: Right-click on any markdown note to see "New Child Note" option
- **Automatic Parent Link**: The new child note automatically contains a link to the parent note
- **Flexible Configuration**: Choose where and how the parent link is inserted
- **Folder Control**: Enable for all folders or restrict to specific folders
- **Command Palette**: Also available as "Create child note from active file" command

## Installation

### Manual Installation

1. Download the latest release
2. Extract the files into your vault's `.obsidian/plugins/auto-insert-parent-note/` folder
3. Reload Obsidian
4. Enable the plugin in Settings > Community Plugins

### From Source

1. Clone this repository into your vault's `.obsidian/plugins/` folder
2. Run `npm install` to install dependencies
3. Run `npm run build` to build the plugin
4. Reload Obsidian and enable the plugin

## Usage

1. Right-click on any markdown note in the file explorer
2. Click "New Child Note" (or your custom menu item name)
3. A new note will be created with a link to the parent note

## Settings

### Context Menu

| Setting | Description | Default |
|---------|-------------|---------|
| **Menu item name** | The text displayed in the context menu | "New Child Note" |
| **Menu position** | Where to place the menu item (Top or Bottom) | Top |

### Folder Restrictions

| Setting | Description | Default |
|---------|-------------|---------|
| **Enable for all folders** | If enabled, works in all folders. If disabled, only specific folders. | Enabled |
| **Allowed folders** | List of folder paths where the plugin is active (when not enabled for all) | Empty |

### File Location

| Setting | Description | Default |
|---------|-------------|---------|
| **Create in same folder as parent** | If enabled, child note is created in same folder. If disabled, created in vault root. | Enabled |

### Content Insertion

| Setting | Description | Default |
|---------|-------------|---------|
| **Insert mode** | Where to insert the parent link: Body, Frontmatter, or Both | Frontmatter only |
| **Frontmatter property** | Property name for frontmatter insertion (e.g., "up", "parent") | "up" |
| **Frontmatter value format** | Template for frontmatter value. Use `{{parent}}` as placeholder. | `"[[{{parent}}]]"` |
| **Body text format** | Template for body text. Use `{{parent}}` as placeholder. | `Parent: [[{{parent}}]]` |
| **Body text position** | Where to insert in the body: Top or Bottom | Top |

## Examples

### Default Frontmatter Output

With default settings, creating a child note from "My Parent Note" will create:

```yaml
---
up: "[[My Parent Note]]"
---
```

### Body Text Output

With insert mode set to "Body text only":

```markdown
Parent: [[My Parent Note]]

```

### Both Frontmatter and Body

With insert mode set to "Both":

```yaml
---
up: "[[My Parent Note]]"
---

Parent: [[My Parent Note]]

```

## License

MIT License - see [LICENSE](LICENSE) for details.

## Support

If you find this plugin useful, consider starring the repository!
