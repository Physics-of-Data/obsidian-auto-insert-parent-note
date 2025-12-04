import { Plugin, TFile, TFolder, PluginSettingTab, Setting, App, Menu, Notice } from 'obsidian';

interface ChildNoteSettings {
	enableForAllFolders: boolean;
	allowedFolders: string[];
	insertMode: 'body' | 'frontmatter' | 'both';
	frontmatterProperty: string;
	frontmatterFormat: string;
	bodyFormat: string;
	bodyPosition: 'top' | 'bottom';
	menuItemName: string;
	menuPosition: 'top' | 'bottom';
	createInSameFolder: boolean;
}

const DEFAULT_SETTINGS: ChildNoteSettings = {
	enableForAllFolders: true,
	allowedFolders: [],
	insertMode: 'frontmatter',
	frontmatterProperty: 'up',
	frontmatterFormat: '"[[{{parent}}]]"',
	bodyFormat: 'Parent: [[{{parent}}]]',
	bodyPosition: 'top',
	menuItemName: 'New Child Note',
	menuPosition: 'top',
	createInSameFolder: true
}

export default class ChildNotePlugin extends Plugin {
	settings: ChildNoteSettings;

	async onload() {
		await this.loadSettings();

		// Add settings tab
		this.addSettingTab(new ChildNoteSettingTab(this.app, this));

		// Register file context menu event
		this.registerEvent(
			this.app.workspace.on('file-menu', (menu: Menu, file: TFile | TFolder) => {
				if (file instanceof TFile && file.extension === 'md') {
					this.addContextMenuItem(menu, file);
				}
			})
		);

		// Add command for creating child note
		this.addCommand({
			id: 'create-child-note',
			name: 'Create child note from active file',
			checkCallback: (checking: boolean) => {
				const activeFile = this.app.workspace.getActiveFile();
				if (activeFile && activeFile.extension === 'md') {
					if (!checking) {
						this.createChildNote(activeFile);
					}
					return true;
				}
				return false;
			}
		});
	}

	addContextMenuItem(menu: Menu, file: TFile) {
		// Check if this folder is allowed
		const parentFolder = file.parent;
		if (!parentFolder || !this.isFolderAllowed(parentFolder.path)) {
			return;
		}

		// Store reference for use in setTimeout
		const menuItemName = this.settings.menuItemName;
		const menuPosition = this.settings.menuPosition;
		const createChildNote = () => this.createChildNote(file);

		if (menuPosition === 'top') {
			// For top position: add item only (no separator before it)
			menu.addItem((item) => {
				item
					.setTitle(menuItemName)
					.setIcon('file-plus')
					.onClick(createChildNote);
			});

			// Move our item to the top after DOM is ready
			const checkAndMove = () => {
				const menuDom = (menu as any).dom as HTMLElement;
				if (!menuDom) return false;

				// Find our menu item by title
				const allItems = menuDom.querySelectorAll('.menu-item');
				let ourMenuItem: Element | null = null;

				for (let i = 0; i < allItems.length; i++) {
					const titleEl = allItems[i].querySelector('.menu-item-title');
					if (titleEl && titleEl.textContent === menuItemName) {
						ourMenuItem = allItems[i];
						break;
					}
				}

				if (ourMenuItem && menuDom.firstChild !== ourMenuItem) {
					// Create a new separator and place it after our item
					const separator = document.createElement('div');
					separator.className = 'menu-separator';

					// Move menu item to top
					menuDom.prepend(ourMenuItem);
					// Insert separator after our menu item
					ourMenuItem.after(separator);
					return true;
				}
				return false;
			};

			// Try multiple times with increasing delays
			const attempts = [0, 10, 50, 100, 200];
			attempts.forEach(delay => {
				setTimeout(checkAndMove, delay);
			});
		} else {
			// For bottom: add separator then item (default behavior)
			menu.addSeparator();
			menu.addItem((item) => {
				item
					.setTitle(menuItemName)
					.setIcon('file-plus')
					.onClick(createChildNote);
			});
		}
	}

	async createChildNote(parentFile: TFile) {
		try {
			const parentFolder = parentFile.parent;
			if (!parentFolder) {
				new Notice('Cannot create child note: parent folder not found');
				return;
			}

			// Get the parent file name without extension
			const parentName = parentFile.basename;

			// Determine target folder based on setting
			const targetFolderPath = this.settings.createInSameFolder
				? parentFolder.path
				: '';

			// Generate a unique file name
			let newFileName = `Untitled`;
			let counter = 1;
			let newFilePath = targetFolderPath
				? `${targetFolderPath}/${newFileName}.md`
				: `${newFileName}.md`;

			while (this.app.vault.getAbstractFileByPath(newFilePath)) {
				newFileName = `Untitled ${counter}`;
				newFilePath = targetFolderPath
					? `${targetFolderPath}/${newFileName}.md`
					: `${newFileName}.md`;
				counter++;
			}

			// Create the content for the new file
			let content = this.generateContent(parentName);

			// Create the new file
			const newFile = await this.app.vault.create(newFilePath, content);

			// Open the new file
			await this.app.workspace.getLeaf().openFile(newFile);

			new Notice(`Created child note: ${newFileName}`);
		} catch (error) {
			console.error('Child Note: Error creating child note', error);
			new Notice('Error creating child note');
		}
	}

	generateContent(parentName: string): string {
		let content = '';

		// Handle frontmatter insertion
		if (this.settings.insertMode === 'frontmatter' || this.settings.insertMode === 'both') {
			const formattedValue = this.replacePlaceholders(this.settings.frontmatterFormat, parentName);
			content = `---\n${this.settings.frontmatterProperty}: ${formattedValue}\n---\n`;
		}

		// Handle body text insertion
		if (this.settings.insertMode === 'body' || this.settings.insertMode === 'both') {
			const bodyText = this.replacePlaceholders(this.settings.bodyFormat, parentName);

			if (this.settings.insertMode === 'both') {
				content = this.settings.bodyPosition === 'top'
					? `${content}\n${bodyText}\n\n`
					: `${content}\n\n${bodyText}`;
			} else {
				content = this.settings.bodyPosition === 'top'
					? `${bodyText}\n\n`
					: `\n\n${bodyText}`;
			}
		}

		return content;
	}

	replacePlaceholders(template: string, parentName: string): string {
		return template.replace(/\{\{parent\}\}/g, parentName);
	}

	isFolderAllowed(folderPath: string): boolean {
		// If enabled for all folders, allow everything
		if (this.settings.enableForAllFolders) {
			return true;
		}

		// Check if the folder or any parent folder is in the allowed list
		const normalizedPath = folderPath.replace(/\\/g, '/');

		return this.settings.allowedFolders.some(allowedFolder => {
			const normalizedAllowed = allowedFolder.replace(/\\/g, '/');
			// Check if current folder matches or is a subfolder of an allowed folder
			return normalizedPath === normalizedAllowed ||
				   normalizedPath.startsWith(normalizedAllowed + '/');
		});
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}
}

class ChildNoteSettingTab extends PluginSettingTab {
	plugin: ChildNotePlugin;

	constructor(app: App, plugin: ChildNotePlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		containerEl.createEl('h2', { text: 'Auto Insert Parent Note Settings' });

		// --- Context Menu Settings ---
		containerEl.createEl('h3', { text: 'Context Menu' });

		new Setting(containerEl)
			.setName('Menu item name')
			.setDesc('The text displayed in the context menu (default: "New Child Note")')
			.addText(text => text
				.setPlaceholder('New Child Note')
				.setValue(this.plugin.settings.menuItemName)
				.onChange(async (value) => {
					this.plugin.settings.menuItemName = value || 'New Child Note';
					await this.plugin.saveSettings();
				}));

		new Setting(containerEl)
			.setName('Menu position')
			.setDesc('Where to place the menu item in the context menu')
			.addDropdown(dropdown => dropdown
				.addOption('top', 'Top')
				.addOption('bottom', 'Bottom')
				.setValue(this.plugin.settings.menuPosition)
				.onChange(async (value) => {
					this.plugin.settings.menuPosition = value as 'top' | 'bottom';
					await this.plugin.saveSettings();
				}));

		// --- Folder Settings ---
		containerEl.createEl('h3', { text: 'Folder Restrictions' });

		new Setting(containerEl)
			.setName('Enable for all folders')
			.setDesc('If enabled, the context menu option will appear for notes in all folders. If disabled, only specific folders will show the option.')
			.addToggle(toggle => toggle
				.setValue(this.plugin.settings.enableForAllFolders)
				.onChange(async (value) => {
					this.plugin.settings.enableForAllFolders = value;
					await this.plugin.saveSettings();
					this.display(); // Refresh to show/hide folder list
				}));

		// Only show folder list if not enabled for all folders
		if (!this.plugin.settings.enableForAllFolders) {
			new Setting(containerEl)
				.setName('Allowed folders')
				.setDesc('Enter folder paths (one per line) where the context menu option should appear. Subfolders are automatically included.')
				.addTextArea(text => text
					.setPlaceholder('Projects\nWork/Notes\nPersonal')
					.setValue(this.plugin.settings.allowedFolders.join('\n'))
					.onChange(async (value) => {
						this.plugin.settings.allowedFolders = value
							.split('\n')
							.map(f => f.trim())
							.filter(f => f.length > 0);
						await this.plugin.saveSettings();
					})
					.then(textArea => {
						textArea.inputEl.rows = 8;
						textArea.inputEl.cols = 30;
					}));
		}

		// --- File Location Settings ---
		containerEl.createEl('h3', { text: 'File Location' });

		new Setting(containerEl)
			.setName('Create in same folder as parent')
			.setDesc('If enabled, the child note will be created in the same folder as the parent note. If disabled, it will be created in the vault root.')
			.addToggle(toggle => toggle
				.setValue(this.plugin.settings.createInSameFolder)
				.onChange(async (value) => {
					this.plugin.settings.createInSameFolder = value;
					await this.plugin.saveSettings();
				}));

		// --- Insert Settings ---
		containerEl.createEl('h3', { text: 'Content Insertion' });

		new Setting(containerEl)
			.setName('Insert mode')
			.setDesc('Choose where to insert the parent link: in the note body, frontmatter, or both.')
			.addDropdown(dropdown => dropdown
				.addOption('body', 'Body text only')
				.addOption('frontmatter', 'Frontmatter only')
				.addOption('both', 'Both body and frontmatter')
				.setValue(this.plugin.settings.insertMode)
				.onChange(async (value) => {
					this.plugin.settings.insertMode = value as 'body' | 'frontmatter' | 'both';
					await this.plugin.saveSettings();
					this.display(); // Refresh to show/hide relevant settings
				}));

		// Frontmatter settings (only show if mode includes frontmatter)
		if (this.plugin.settings.insertMode === 'frontmatter' || this.plugin.settings.insertMode === 'both') {
			new Setting(containerEl)
				.setName('Frontmatter property')
				.setDesc('The property name to use in frontmatter (e.g., "up", "parent", "source").')
				.addText(text => text
					.setPlaceholder('up')
					.setValue(this.plugin.settings.frontmatterProperty)
					.onChange(async (value) => {
						this.plugin.settings.frontmatterProperty = value || 'up';
						await this.plugin.saveSettings();
					}));

			new Setting(containerEl)
				.setName('Frontmatter value format')
				.setDesc('Format for the frontmatter value. Use {{parent}} as placeholder for the parent note name. Examples: "[[{{parent}}]]", "{{parent}}"')
				.addText(text => text
					.setPlaceholder('"[[{{parent}}]]"')
					.setValue(this.plugin.settings.frontmatterFormat)
					.onChange(async (value) => {
						this.plugin.settings.frontmatterFormat = value || '"[[{{parent}}]]"';
						await this.plugin.saveSettings();
					}));
		}

		// Body settings (only show if mode includes body)
		if (this.plugin.settings.insertMode === 'body' || this.plugin.settings.insertMode === 'both') {
			new Setting(containerEl)
				.setName('Body text format')
				.setDesc('Text to insert in body. Use {{parent}} as placeholder for the parent note name.')
				.addText(text => text
					.setPlaceholder('Parent: [[{{parent}}]]')
					.setValue(this.plugin.settings.bodyFormat)
					.onChange(async (value) => {
						this.plugin.settings.bodyFormat = value || 'Parent: [[{{parent}}]]';
						await this.plugin.saveSettings();
					}));

			new Setting(containerEl)
				.setName('Body text position')
				.setDesc('Where to insert the parent link in the note body')
				.addDropdown(dropdown => dropdown
					.addOption('top', 'Top of note (after frontmatter if present)')
					.addOption('bottom', 'Bottom of note')
					.setValue(this.plugin.settings.bodyPosition)
					.onChange(async (value) => {
						this.plugin.settings.bodyPosition = value as 'top' | 'bottom';
						await this.plugin.saveSettings();
					}));
		}
	}
}
