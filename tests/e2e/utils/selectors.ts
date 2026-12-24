/**
 * Page Selectors
 *
 * Centralized selectors for E2E tests.
 * Organized by feature area for easy maintenance.
 */

/**
 * Navigation selectors
 */
export const navSelectors = {
  /** Main navigation container */
  nav: '[data-testid="main-nav"]',
  /** Project selector dropdown */
  projectSelector: '[data-testid="project-selector"]',
  /** Board view tab */
  boardTab: '[data-testid="nav-board"]',
  /** List view tab */
  listTab: '[data-testid="nav-list"]',
  /** Documents view tab */
  documentsTab: '[data-testid="nav-documents"]',
  /**
   * View Mode Switcher (MDT-131/MDT-206): four dedicated buttons —
   * Board (flat), Epics (swimlanes), List, Documents. The old merged
   * Board|List toggle (`board-list-toggle`) no longer exists.
   */
  boardModeFlatToggle: '[data-testid="board-mode-flat-toggle"]',
  /** Epics (swimlane) mode button (MDT-206) */
  boardModeEpicsToggle: '[data-testid="board-mode-epics-toggle"]',
  /** List mode button */
  viewModeListToggle: '[data-testid="view-mode-list-toggle"]',
  /** Documents button (MDT-131) */
  documentsButton: '[data-testid="documents-button"]',
  /** View mode switcher container (MDT-131) */
  viewModeSwitcher: '[data-testid="view-mode-switcher"]',
} as const

/**
 * Board view selectors
 */
export const boardSelectors = {
  /** Board container */
  board: '[data-testid="kanban-board"]',
  /** Status column by status name */
  columnByStatus: (status: string) => `[data-testid="column-${status}"]`,
  /** Ticket card in board (note: space-separated with ticket-{code}) */
  ticketCard: '[data-testid~="ticket-card"]',
  /** Ticket card by code (note: space-separated with ticket-card) */
  ticketByCode: (code: string) => `[data-testid~="ticket-${code}"]`,
  /** Drag handle on ticket */
  dragHandle: '[data-testid="drag-handle"]',
  /** Drop zone indicator */
  dropZone: '[data-testid="drop-zone"]',
  /** Resolution dialog shown when dropping into Done */
  resolutionDialog: '[data-testid="resolution-dialog"]',
  /** Resolution option button by status */
  resolutionOption: (status: string) => `[data-testid="resolution-option-${status.toLowerCase().replace(/ /g, '-')}"]`,
  /** Cancel button for resolution dialog */
  resolutionCancel: '[data-testid="resolution-cancel"]',
  /** Filter controls container */
  filterControls: '[data-testid="filter-controls"]',
  /** Search input field */
  searchInput: '[data-testid="search-input"]',
  /** Mobile column switcher trigger button */
  mobileColumnSwitcherTrigger: '[data-testid="mobile-column-switcher-trigger"]',
  /** Mobile column dropdown option by column name */
  mobileColumnOption: (columnName: string) => `[data-testid="mobile-column-option-${columnName.toLowerCase().replace(/\s+/g, '-')}"]`,
  /** MDT-200 U5: cloud-projected stub card (read-only, non-draggable) */
  projectedStub: '[data-testid~="cloud-projection-stub"]',
  /** MDT-200 U5: cloud-projected stub card by code (space-separated) */
  projectedStubByCode: (code: string) => `[data-testid~="cloud-projection-stub-${code}"]`,
  /** MDT-200 U5: the muted "cloud" label/badge on a projected stub */
  cloudBadge: '[data-testid="cloud-badge"]',
} as const

/** MDT-206 — Epic swimlane board selectors */
export const swimlaneSelectors = {
  /** Board mode toggle that switches between flat and epic swimlane layouts */
  modeToggle: '[data-testid="board-mode-epics-toggle"]',
  /** Flat board mode control */
  flatModeToggle: '[data-testid="board-mode-flat-toggle"]',
  /** Swimlane board container */
  board: '[data-testid="swimlane-board"]',
  /** Swimlane toolbar */
  toolbar: '[data-testid="swimlane-toolbar"]',
  /** Hide empty lanes toggle */
  hideEmptyToggle: '[data-testid="swimlane-hide-empty"]',
  /** MDT-206 BR-6.1 — toolbar ticket search input (title / ticket key only) */
  search: '[data-testid="swimlane-search"]',
  /** MDT-206 BR-6.1 — toolbar search clear button */
  searchClear: '[data-testid="swimlane-search-clear"]',
  /** Show ticket-card badges toggle */
  showBadgesToggle: '[data-testid="swimlane-show-badges"]',
  /** Show closed (Implemented) epic lanes toggle */
  showClosedToggle: '[data-testid="swimlane-show-closed"]',
  /** Collapse all lanes action */
  collapseAll: '[data-testid="swimlane-collapse-all"]',
  /** Expand all lanes action */
  expandAll: '[data-testid="swimlane-expand-all"]',
  /** Number of child cards in one lane label */
  laneChildCount: '.swimlane-board__count-pill',
  /** Lane count text */
  laneCount: '[data-testid="swimlane-lane-count"]',
  /** Any swimlane lane */
  lane: '[data-testid="swimlane-lane"]',
  /** Lane by key */
  laneByKey: (key: string) => `[data-testid="swimlane-lane"][data-lane-key="${key}"]`,
  /** Lane body by key */
  laneBodyByKey: (key: string) => `[data-testid="swimlane-lane-body"][data-lane-key="${key}"]`,
  /** Lane progress bar by key */
  laneProgressByKey: (key: string) => `[data-testid="swimlane-progress"][data-lane-key="${key}"]`,
  /** Lane lifecycle action by key */
  laneActionByKey: (key: string) => `[data-testid="swimlane-lifecycle-action"][data-lane-key="${key}"]`,
  /** Lane epic ticket open action by key */
  laneOpenEpicByKey: (key: string) => `[data-testid="swimlane-open-epic"][data-lane-key="${key}"]`,
  /** Lane collapse button by key */
  laneCollapseByKey: (key: string) => `[data-testid="swimlane-collapse"][data-lane-key="${key}"]`,
  /** Whole-label collapse toggle by key (role=button container) */
  laneLabelByKey: (key: string) => `[data-testid="swimlane-lane-label"][data-lane-key="${key}"]`,
  /** Clickable epic key (opens the epic ticket) by key */
  laneKeyByKey: (key: string) => `[data-testid="swimlane-lane-key"][data-lane-key="${key}"]`,
  /** Lane column by lane key and status */
  laneColumn: (key: string, status: string) => `[data-testid="swimlane-lane-col"][data-lane-key="${key}"][data-status="${status}"]`,
  /** Column collapse chevron in the swimlane header, by primary status */
  colCollapseByStatus: (status: string) => `[data-testid="swimlane-col-collapse"][data-status="${status}"]`,
  /** Collapsed column expand rail in the swimlane header, by primary status */
  colExpandByStatus: (status: string) => `[data-testid="swimlane-col-expand"][data-status="${status}"]`,
  /** Collapsed-column lane cell strip (no drop zone), by lane key and status */
  laneColRail: (key: string, status: string) => `[data-testid="swimlane-lane-col-rail"][data-lane-key="${key}"][data-status="${status}"]`,
  /** MDT-246 — lane currently carrying the transient focused-arrival highlight */
  focusedLaneByKey: (key: string) => `[data-testid="swimlane-lane"][data-lane-key="${key}"][data-focused]`,
} as const

/**
 * Ticket selectors
 */
export const ticketSelectors = {
  /** Ticket detail panel */
  detailPanel: '[data-testid="ticket-detail"]',
  /** Ticket title */
  title: '[data-testid="ticket-title"]',
  /** Ticket code/ID */
  code: '[data-testid="ticket-code"]',
  /** Ticket status badge */
  statusBadge: '[data-testid="ticket-status"]',
  /** Ticket type badge */
  typeBadge: '[data-testid="ticket-type"]',
  /** Ticket priority badge */
  priorityBadge: '[data-testid="ticket-priority"]',
  /** Reader metadata disclosure, collapsed by default */
  detailsToggle: '[data-testid="reader-details-toggle"]',
  /** Ticket content area */
  content: '[data-testid="ticket-content"]',
  /** Close detail button */
  closeDetail: '[data-testid="close-detail"]',
  /** Status dropdown for changing status */
  statusDropdown: '[data-testid="status-dropdown"]',
  /** MDT-246 — "Epics →" CTA in the epic ticket detail header */
  epicBoardAction: '[data-testid="epic-board-action"]',
  /** MDT-246 — split-chip action zone on the epic ContextBadge (detail surfaces) */
  epicBadgeAction: 'button.badge-action',
  /** MDT-246 — identity-zone key link inside the split chip */
  epicBadgeKeyLink: '.badge--split [data-link-type="ticket"]',
} as const

/**
 * Common UI selectors
 */
export const commonSelectors = {
  /** Loading spinner */
  loading: '[data-testid="loading"]',
  /** Error message */
  error: '[data-testid="error-message"]',
  /** Toast notification */
  toast: '[data-testid="toast"]',
  /** Modal dialog */
  modal: '[data-testid="modal"]',
  /** Confirm button */
  confirmButton: '[data-testid="confirm-button"]',
  /** Cancel button */
  cancelButton: '[data-testid="cancel-button"]',
} as const

/**
 * Project info selectors
 */
export const projectSelectors = {
  /** Project code */
  projectCode: '[data-testid="project-code"]',
  /** Ticket count badge */
  ticketCount: '[data-testid="ticket-count"]',
  /** Hamburger menu button */
  hamburgerMenu: '[data-testid="hamburger-menu"]',
  /** Theme light button in hamburger menu */
  themeLight: '[data-testid="theme-light"]',
  /** Theme dark button in hamburger menu */
  themeDark: '[data-testid="theme-dark"]',
  /** Theme system button in hamburger menu */
  themeSystem: '[data-testid="theme-system"]',
  /** Add project button in navigation */
  addProjectButton: '[data-testid="add-project-button"]',
  /** Edit project button in navigation */
  editProjectButton: '[data-testid="edit-project-button"]',
  /** Add project modal */
  addProjectModal: '[data-testid="add-project-modal"]',
  /** Edit project modal */
  editProjectModal: '[data-testid="edit-project-modal"]',
  /** Project name input field */
  projectNameInput: '[data-testid="project-name-input"]',
  /** Project code input field */
  projectCodeInput: '[data-testid="project-code-input"]',
  /** Project path input field */
  projectPathInput: '[data-testid="project-path-input"]',
  /** Submit button for project creation */
  projectSubmitButton: '[data-testid="project-submit-button"]',
  /** Cancel button for project creation */
  projectCancelButton: '[data-testid="project-cancel-button"]',
  /** Browse button for project path */
  projectPathBrowseButton: '[data-testid="project-path-browse-button"]',
  /** Folder browser modal */
  folderBrowserModal: '[data-testid="folder-browser-modal"]',
  /** Current path shown in folder browser */
  folderBrowserCurrentPath: '[data-testid="folder-browser-current-path"]',
  /** Folder browser directory items */
  folderBrowserItem: '[data-testid="folder-browser-item"]',
  /** Folder browser confirm button */
  folderBrowserSelectButton: '[data-testid="folder-browser-select-button"]',
  /** Confirmation dialog for project creation */
  confirmCreationDialog: '[data-testid="confirm-creation-dialog"]',
  /** Confirm button in confirmation dialog */
  confirmCreationButton: '[data-testid="confirm-creation-button"]',
  /** Success dialog after project creation */
  successDialog: '[data-testid="success-dialog"]',
  /** Done button in success dialog */
  successDoneButton: '[data-testid="success-done-button"]',
  /** Project selector in navigation (by code) - matches both card (active) and chip (inactive) */
  projectSelector: (code: string) => `[data-testid="project-selector-card-${code}"], [data-testid="project-selector-chip-${code}"]`,
  /** Active project card (by code) */
  projectSelectorCard: (code: string) => `[data-testid="project-selector-card-${code}"]`,
  /** Inactive project chip (by code) */
  projectSelectorChip: (code: string) => `[data-testid="project-selector-chip-${code}"]`,
  /** Project option in panel (by code) - alias for projectSelectorCard for panel selections */
  projectOption: (code: string) => `[data-testid="project-browser-panel"] [data-testid="project-browser-card-${code}"]`,
  /** Project name display - currently shown in active project card */
  projectName: '[data-testid="project-selector-rail-active"] [data-testid="project-selector-card"]',
} as const

/**
 * Browser auth session selectors (MDT-176)
 */
export const authSelectors = {
  /** Locked-session unlock panel */
  unlockPanel: '[data-testid="auth-unlock-panel"]',
  /** Password-style owner token input */
  tokenInput: '[data-testid="auth-token-input"]',
  /** Unlock submit button */
  unlockSubmit: '[data-testid="auth-unlock-submit"]',
  /** Generic invalid unlock error */
  unlockError: '[data-testid="auth-unlock-error"]',
  /** Session status indicator */
  statusChip: '[data-testid="auth-status-chip"]',
  /** Lock/logout action */
  lockButton: '[data-testid="auth-lock-button"]',
  /** Header hamburger menu trigger */
  menuButton: '[data-testid="hamburger-menu"]',
  /** Small auth access indicator dot on hamburger menu */
  accessIndicator: '[data-testid="auth-access-indicator"]',
  /** MDT-172-compatible public-empty state */
  noPublicProjectsState: '[data-testid="auth-no-public-projects"]',
  /** Unlock affordance outside the locked auth panel */
  unlockAffordance: '[data-testid="auth-unlock-affordance"]',
} as const

/**
 * Read-access sharing selectors (MDT-177)
 */
export const sharingSelectors = {
  /** Settings button in the hamburger menu */
  settingsButton: '[data-testid="settings-button"]',
  /** Settings modal container */
  settingsModal: '[data-testid="settings-modal"]',
  /** Projects destination; retained legacy selector export name. */
  settingsSharingTab: '[data-testid="settings-category-projects"]',
  /** Named read-access management section */
  namedAccessSection: '[data-testid="sharing-named-access-section"]',
  /** Human-readable named access label input */
  namedAccessNameInput: '[data-testid="sharing-named-access-name-input"]',
  /** Optional expiry input for named read access */
  namedAccessExpiryInput: '[data-testid="sharing-named-access-expiry-input"]',
  /** Project scope checkbox for named read access */
  namedAccessProjectCheckbox: (code: string) => `[data-testid="sharing-named-access-project-${code}"]`,
  /** Create named read access button */
  createNamedAccessButton: '[data-testid="sharing-create-named-access"]',
  /** One-time creation result panel */
  creationResult: '[data-testid="sharing-creation-result"]',
  /** Dismiss one-time creation result button */
  dismissCreationResultButton: '[data-testid="sharing-dismiss-creation-result"]',
  /** Named read-access list */
  namedAccessList: '[data-testid="sharing-named-access-list"]',
  /** Named read-access row by human-readable name */
  namedAccessRow: (name: string) => `[data-testid="sharing-named-access-row"][data-access-name="${name}"]`,
  /** Persistent raw token display, which should never remain visible */
  rawPersistentToken: '[data-testid="sharing-raw-persistent-token"]',
  /** Invite generation action within a named read-access row */
  inviteButton: '[data-testid="sharing-generate-invite"]',
  /** Revoke action within a named read-access row */
  revokeButton: '[data-testid="sharing-revoke-named-access"]',
  /** Generated invite URL field */
  inviteUrl: '[data-testid="sharing-invite-url"]',
  /** Generated share URL field */
  shareUrl: '[data-testid="settings-share-url"]',
  /** Explanation shown when current origin cannot be used */
  linkOriginFallbackNotice: '[data-testid="sharing-link-origin-fallback-notice"]',
  /** Generic invite exchange error */
  inviteError: '[data-testid="sharing-invite-error"]',
  /** Read-only session indicator */
  readOnlyBadge: '[data-testid="sharing-readonly-badge"]',
  /** Read-only owner unlock action */
  ownerUnlockButton: '[data-testid="sharing-owner-unlock-button"]',
  /** Read-only owner unlock dialog */
  ownerUnlockDialog: '[data-testid="sharing-owner-unlock-dialog"]',
  /** Cancel button in the read-only owner unlock dialog */
  ownerUnlockCancelButton: '[data-testid="sharing-owner-unlock-cancel"]',
  /** Generic owner-token error inside read-only owner unlock */
  ownerUnlockError: '[data-testid="sharing-owner-unlock-error"]',
} as const

/**
 * List view selectors
 */
export const listSelectors = {
  /** Ticket list container (mobile cards) */
  ticketList: '[data-testid="ticket-list-mobile"]',
  /** Ticket table container (desktop) */
  ticketTable: '[data-testid="ticket-table"]',
  /** Any ticket item (desktop row or mobile card) */
  ticketItem: '[data-testid^="ticket-row-"], [data-testid^="ticket-card-"]',
  /** Ticket item by code (desktop row or mobile card) */
  itemByCode: (code: string) => `[data-testid="ticket-row-${code}"], [data-testid="ticket-card-${code}"]`,
  /** Ticket card in list (mobile card-based layout) */
  ticketCard: '[data-testid^="ticket-card-"]',
  /** Ticket row in table (desktop) */
  ticketRow: '[data-testid^="ticket-row-"]',
  /** Ticket card by code */
  cardByCode: (code: string) => `[data-testid="ticket-card-${code}"]`,
  /** Ticket row by code */
  rowByCode: (code: string) => `[data-testid="ticket-row-${code}"]`,
  /** Sort controls container */
  sortControls: '[data-testid="sort-controls"]',
  /** SortMenu attribute trigger (collapsed sort control) */
  sortMenuTrigger: '[data-testid="sort-menu-trigger"]',
  /** SortMenu direction segment (variants a/b) */
  sortMenuDirection: '[data-testid="sort-menu-direction"]',
  /** SortMenu popover rows; data-value carries attribute or direction name */
  sortMenuOption: (value: string) => `[data-testid="sort-menu-option"][data-value="${value}"]`,
  /** Sort button for column */
  sortButton: (column: string) => `[data-testid="sort-${column}"]`,
  /** Table header */
  tableHeader: '[data-testid="table-header"]',
  /** Sort indicator */
  sortIndicator: '[data-testid="sort-indicator"]',
} as const

/**
 * Document view selectors
 */
export const documentSelectors = {
  /** Document tree container */
  documentTree: '[data-testid="document-tree"]',
  /** Document tree scroll area */
  documentTreeScrollArea: '[data-testid="document-tree-scroll-area"]',
  /** Document item */
  documentItem: '[data-testid="document-item"]',
  /** Folder item */
  folderItem: '[data-testid="folder-item"]',
  /** File content viewer */
  fileViewer: '[data-testid="file-viewer"]',
  /** Tree filter input */
  filterInput: '[data-testid="document-filter-input"]',
  /** Collapse all folders button */
  collapseAllButton: '[data-testid="collapse-document-tree-button"]',
  /** Scroll to active document button */
  scrollToActiveButton: '[data-testid="scroll-to-active-document-button"]',
  /** Resizable navigation panel (react-resizable-panels sets data-testid="<id>") */
  navigationPanel: '[data-testid="documents-navigation"]',
  /** Resizable preview panel */
  previewPanel: '[data-testid="documents-preview"]',
  /** Panel-group resize handle (Separator renders a bare data-separator attribute) */
  panelResizeHandle: '.documents-view__layout [data-separator]',
  /** Pinned root shortcut, retained to assert the old unmanaged UX is absent */
  pinnedRoot: '[data-testid="document-pinned-root"]',
  /** Recent document shortcut */
  recentDocument: '[data-testid="document-recent-item"]',
  /** Recent document section toggle */
  recentToggle: '[data-testid="document-recent-toggle"]',
  /** Recent document shortcut list */
  recentList: '[data-testid="document-recent-list"]',
  /** Favs section toggle */
  favsToggle: '[data-testid="document-favs-toggle"]',
  /** Favs shortcut list */
  favsList: '[data-testid="document-favs-list"]',
  /** Favs show all/show less action */
  favsShowAll: '[data-testid="document-favs-show-all"]',
  /** Fav shortcut row */
  favItem: '[data-testid="document-fav-item"]',
  /** Fav shortcut row by document path */
  favItemByPath: (path: string) => `[data-testid="document-fav-item"][data-document-path="${path}"]`,
  /** Active fav row star */
  favStar: '[data-testid="document-fav-star"]',
  /** Tree row fav star */
  treeFavStar: '[data-testid="document-tree-fav-star"]',
  /** Tree row fav star by document path */
  treeFavStarByPath: (path: string) => `[data-testid="document-tree-fav-star"][data-document-path="${path}"]`,
  /** Located folder row by document path */
  locatedFolderByPath: (path: string) => `[data-testid="folder-item"][data-document-path="${path}"][data-located="true"]`,
  /** Scoped root breadcrumb, retained to assert the old unmanaged UX is absent */
  scopedBreadcrumb: '[data-testid="document-scope-breadcrumb"]',
  /** Automatic exclusion notice */
  exclusionNotice: '[data-testid="document-exclusion-notice"]',
  /** Filename tab list for grouped markdown variants */
  filenameTabList: '[data-testid="document-filename-tabs"]',
  /** Filename tab by variant key */
  filenameTab: (key: string) => `[data-testid="document-filename-tab-${key}"]`,
} as const

/**
 * Path selector selectors (for document configuration modal)
 */
export const pathSelectorSelectors = {
  /** Configure paths button in documents view header */
  configureButton: '[data-testid="configure-paths-button"]',
  /** Configure paths button in the no-paths empty state */
  emptyStateConfigureButton: '[data-testid="configure-paths-empty-button"]',
  /** Path selector modal container */
  pathSelector: '[data-testid="path-selector"]',
  /** Path selector tree */
  tree: '[data-testid="path-selector-tree"]',
  /** Expand all button */
  expandAllButton: '[data-testid="path-selector-expand-all"]',
  /** Collapse all button */
  collapseAllButton: '[data-testid="path-selector-collapse-all"]',
  /** Info tooltip trigger */
  infoButton: '[data-testid="path-selector-info"]',
  /** Info tooltip content */
  infoTooltip: '[data-testid="path-selector-info-tooltip"]',
  /** Max depth metadata */
  maxDepth: '[data-testid="path-selector-max-depth"]',
  /** Editable document depth and exclusion fields (existing picker controls). */
  maxDepthInput: '[data-testid="path-selector-max-depth-input"]',
  excludeFoldersInput: '[data-testid="path-selector-exclude-folders-input"]',
  /**
   * Checkbox for a specific path (use with path, e.g., path-checkbox-docs)
   * Special cases: 'root' for ./, other paths have / replaced with -
   */
  pathCheckbox: (path: string) => {
    // Map path to the safe testid format used in the component
    const safeTestId = path === './'
      ? 'root'
      : path.replace(/\//g, '-').replace(/^\./, 'root')
    return `[data-testid="path-checkbox-${safeTestId}"]`
  },
  /** Folder expand/collapse toggle for a specific path */
  pathToggle: (path: string) => {
    const safeTestId = path === './'
      ? 'root'
      : path.replace(/\//g, '-').replace(/^\./, 'root')
    return `[data-testid="path-toggle-${safeTestId}"]`
  },
  /** Cancel button */
  cancelButton: '[data-testid="path-selector-cancel"]',
  /** Save button */
  saveButton: '[data-testid="path-selector-save"]',
  /** Selected count display */
  count: '[data-testid="path-selector-count"]',
} as const

/**
 * Project selector selectors (MDT-129)
 */
export const selectorSelectors = {
  /** Active project card (any code) */
  activeProjectCard: '[data-testid^="project-selector-card-"]',
  /** Inactive project chip (any code) */
  inactiveProjectCard: '[data-testid^="project-selector-chip-"]',
  /** Any project card or chip */
  anyProjectCard: '[data-testid^="project-selector-card-"], [data-testid^="project-selector-chip-"]',
  /** Active project card trigger that opens the full project panel */
  panelTrigger: '[data-testid="project-selector-rail-active"] [data-testid^="project-selector-card-"]',
  /** Backwards-compatible alias for older tests that still call this the launcher */
  launcher: '[data-testid="project-selector-rail-active"] [data-testid^="project-selector-card-"]',
  /** Full project browser panel */
  projectPanel: '[data-testid="project-browser-panel"]',
  /** Project card in panel (any code) */
  projectPanelCard: '[data-testid^="project-browser-card-"]',
  /** Project selector rail container */
  rail: '[data-testid="project-selector-rail"]',
  /** Favorite star button (uses aria-label) */
  favoriteButton: 'button[aria-label="Toggle favorite"]',
  /** Active project card by specific code */
  activeProjectCardByCode: (code: string) => `[data-testid="project-selector-card-${code}"]`,
  /** Inactive project chip by specific code */
  inactiveProjectCardByCode: (code: string) => `[data-testid="project-selector-chip-${code}"]`,
} as const

/**
 * Sub-document navigation selectors
 *
 * @testid subdoc-content — content area displaying the currently selected sub-document
 * @testid subdoc-preloading — initial loading state when a document is selected but content not yet loaded
 * @testid subdoc-loading — loading indicator shown while sub-document content is fetching
 * @testid subdoc-error — error message shown when sub-document content fails to load
 */
export const subdocSelectors = {
  /** Content area for the selected sub-document */
  content: '[data-testid="subdoc-content"]',
  /** Preloading indicator when a document is selected but content not yet loaded */
  preloading: '[data-testid="subdoc-preloading"]',
  /** Loading indicator during content fetch */
  loading: '[data-testid="subdoc-loading"]',
  /** Error message when content fails to load */
  error: '[data-testid="subdoc-error"]',
} as const

/**
 * Markdown rendering selectors
 */
export const markdownSelectors = {
  /** Nested list item rendered under a parent list item */
  nestedListItem: 'ul > li > ul > li',
  /** Mermaid diagram container */
  mermaidContainer: '.mermaid-container',
  /** Mermaid fullscreen control added after rendering */
  mermaidFullscreenButton: '.mermaid-container .mermaid-fullscreen-btn',
  /** Rendered markdown table */
  table: 'table',
  /** Rendered blockquote */
  blockquote: 'blockquote',
  /** Rendered fenced code block */
  codeBlock: 'pre code',
} as const

/** MDT-221 — HTML sandboxed preview selectors */
export const htmlSandboxSelectors = {
  /** The iframe element rendering the HTML preview */
  iframe: '.html-sandbox-viewer__frame',
  /** The fullscreen expand/collapse control on the preview wrapper (r3) */
  fullscreenToggle: '[data-testid="html-fullscreen-toggle"]',
  /** The unsupported-kind placeholder */
  unsupportedViewer: '[data-testid="unsupported-viewer"]',
} as const

/**
 * Quick Search selectors (MDT-136)
 *
 * @testid quick-search-modal — modal overlay container
 * @testid quick-search-input — search input field
 * @testid quick-search-results — results list container
 * @testid quick-search-result-item — individual result item
 * @testid quick-search-no-results — no results message
 */
export const quickSearchSelectors = {
  documentResult: '[data-testid="document-result-item"]',
  documentRetry: '[data-testid="quick-search-document-retry"]',
  /** Modal overlay container */
  modal: '[data-testid="quick-search-modal"]',
  allProjects: '[data-testid="quick-search-all-projects"]',
  footer: '[data-testid="quick-search-footer"]',
  keyboardHelp: '[data-testid="quick-search-keyboard-help"]',
  /** Search input field */
  input: '[data-testid="quick-search-input"]',
  /** Results list container */
  results: '[data-testid="quick-search-results"]',
  /** Individual result item */
  resultItem: '[data-testid="quick-search-result-item"], [data-testid="quick-search-cross-project-result-item"]',
  /** Selected/highlighted result item */
  selectedResult: '[data-testid="quick-search-results"] .search-result[data-selected="true"]',
  /** Result item by ticket code */
  resultByCode: (code: string) => `[data-testid="quick-search-result-item-${code}"]`,
  /** No results message */
  noResults: '[data-testid="quick-search-no-results"]',
} as const

/** MDT-252: shared external reference links and non-navigating details. */
export const externalReferenceSelectors = {
  group: '[data-testid="external-reference-group"]',
  link: '[data-testid="external-reference-link"]',
  unavailable: '[data-testid="external-reference-unavailable"]',
  detailsTrigger: '[data-testid="external-reference-details-trigger"]',
  details: '[data-testid="external-reference-details"]',
} as const

/**
 * Density menu selectors (MDT-236)
 *
 * @testid density-menu — two-axis density panel (SIZE/SPACE)
 * @testid density-menu-trigger — header trigger button
 * @testid density-menu-size-{value} — SIZE axis option (compact|regular|comfortable)
 * @testid density-menu-space-{value} — SPACE axis option (tight|normal|relaxed)
 * @testid density-menu-reset — reset to regular · normal
 */
export const densitySelectors = {
  /** Density menu panel */
  menu: '[data-testid="density-menu"]',
  /** Trigger button in the secondary header */
  trigger: '[data-testid="density-menu-trigger"]',
  /** SIZE axis option by value */
  sizeOption: (value: string) => `[data-testid="density-menu-size-${value}"]`,
  /** SPACE axis option by value */
  spaceOption: (value: string) => `[data-testid="density-menu-space-${value}"]`,
  /** Reset button */
  reset: '[data-testid="density-menu-reset"]',
} as const

/**
 * Ticket side reading pane selectors (MDT-248)
 *
 * @testid ticket-side-pane — the pane (aside) while visible
 * @testid ticket-side-pane-title — document title in the pane header
 * @testid ticket-side-pane-path — mono document path in the pane header
 * @testid ticket-side-pane-back — pane history back
 * @testid ticket-side-pane-forward — pane history forward
 * @testid ticket-side-pane-close — discard session (×)
 * @testid ticket-side-pane-open-documents — hand-off to Documents view
 * @testid ticket-side-pane-back-to-ticket — overlay return control (narrow only)
 * @testid ticket-side-pane-pill — reading pill while pane hidden
 * @testid ticket-side-pane-scroll — pane scroll region
 */
export const sidePaneSelectors = {
  header: '[data-testid="ticket-side-pane-header"]',
  paneSwitch: '[data-testid="reader-pane-switch"]',
  referenceSwitch: '[data-testid="reader-reference-switch"]',
  useAsMain: '[data-testid="reader-use-reference-main"]',
  pickerTrigger: '[data-testid="ref-doc-picker-trigger"]',
  pickerPanel: '[data-testid="ref-doc-picker-panel"]',
  pickerSearch: '[data-testid="ref-doc-picker-search"]',
  pickerRow: '[data-testid="ref-doc-picker-row"]',
  pickerOpposite: '[data-testid="ref-doc-picker-beside"]',
  /** The pane aside element (visible states only) */
  pane: '[data-testid="ticket-side-pane"]',
  /** Document title in the pane header */
  title: '[data-testid="ticket-side-pane-title"]',
  /** Document path in the pane header */
  path: '[data-testid="ticket-side-pane-path"]',
  /** History back control */
  back: '[data-testid="ticket-side-pane-back"]',
  /** History forward control */
  forward: '[data-testid="ticket-side-pane-forward"]',
  /** Floating history chip over the pane body */
  nav: '[data-testid="ticket-side-pane-nav"]',
  /** Right-click history menu (on back/forward) */
  menu: '[data-testid="ticket-side-pane-menu"]',
  /** One history entry inside that menu */
  menuItem: '[data-testid="ticket-side-pane-menu-item"]',
  /** Close (discard session) control */
  close: '[data-testid="ticket-side-pane-close"]',
  /** Open in Documents hand-off control */
  openDocuments: '[data-testid="ticket-side-pane-open-documents"]',
  /** Overlay-variant return-to-ticket control */
  backToTicket: '[data-testid="ticket-side-pane-back-to-ticket"]',
/** Reading pill (session kept, pane hidden) */
  pill: '[data-testid="ticket-side-pane-pill"]',
  /** Draggable column divider (split layout only) */
  divider: '[data-testid="ticket-side-pane-divider"]',
  /** Pane scroll region */
  scroll: '[data-testid="ticket-side-pane-scroll"]',
} as const

/**
 * MDT-248 TASK-12a — main pane toolbar + document picker
 *
 * @testid main-pane-toolbar — pinned navigation band (back/forward/picker/copy)
 * @testid main-pane-back / main-pane-forward — main visit history controls
 * @testid main-pane-path — source path in single-pane metadata or the split toolbar
 * @testid main-doc-picker-trigger — All documents navigator
 * @testid main-doc-picker-search — picker filter input
 * @testid main-doc-picker-row — one tree row (data-doc-path / data-doc-name)
 * @testid main-doc-picker-beside — per-row "Open {document} beside" action
 * @testid main-doc-picker-empty — no-results state
 */
export const mainPaneSelectors = {
  ticketReferenceBeside: '[data-testid="ticket-reference-beside"]',
  documentReferenceBeside: '[data-testid="document-reference-beside"]',
  toolbar: '[data-testid="main-pane-toolbar"]',
  path: '[data-testid="main-pane-path"]',
  back: '[data-testid="main-pane-back"]',
  forward: '[data-testid="main-pane-forward"]',
  pickerTrigger: '[data-testid="main-doc-picker-trigger"]',
  pickerPanel: '[data-testid="main-doc-picker-panel"]',
  pickerSearch: '[data-testid="main-doc-picker-search"]',
  pickerRow: '[data-testid="main-doc-picker-row"]',
  pickerBeside: '[data-testid="main-doc-picker-beside"]',
  pickerEmpty: '[data-testid="main-doc-picker-empty"]',
  /** MDT-248 r20: the current main-pane document is the toolbar's current shortcut (All documents keeps its own label). */
  currentDocument: '[data-testid="main-doc-navigation"] [aria-current="page"]',
}

/** Shared file metadata, scoped to its document surface. */
export const documentMetadataSelectors = { block: '[data-testid="document-metadata"]' } as const

/** MDT-248 r20 — shared pinned navigation and focused owner editor. */
export const readerNavigationSelectors = {
  referenceFrontmatter: '[data-testid="ticket-side-pane"] .document-frontmatter',
  settings: '[data-testid="reader-pins-settings"]',
  settingRow: '[data-testid="reader-pin-row"]',
  settingsClose: '[data-testid="settings-close"]',
  mainShortcuts: '[data-testid="main-doc-shortcuts"]',
  referenceShortcuts: '[data-testid="ref-doc-shortcuts"]',
  mainConfigure: '[data-testid="main-doc-configure-pins"]',
  referenceConfigure: '[data-testid="ref-doc-configure-pins"]',
  mainCurrentBeside: '[data-testid="main-doc-current-beside"]',
  referenceCurrentBeside: '[data-testid="ref-doc-current-beside"]',
  navigator: '.reader-doc-navigator[role="dialog"]',
  familyPanel: '[data-testid="reader-family-menu"]',
  familyFile: '[data-testid="reader-family-file"]',
  familyBeside: '[data-testid="reader-family-beside"]',
  familySearch: '[data-testid="reader-family-search"]',
} as const

/** Document-scoped heading navigation in either reader toolbar. */
export const readerOutlineSelectors = {
  trigger: '[data-testid="reader-outline-trigger"]',
  panel: '[data-testid="reader-outline-panel"]',
  search: '[data-testid="reader-outline-search"]',
  heading: '[data-testid="reader-outline-heading"]',
} as const

/** MDT-278 accepted Settings workspace and focused editor controls. */
export const settingsWorkspaceSelectors = {
  search: '[data-testid="settings-search"]',
  close: '[data-testid="settings-close"]',
  category: (id: string) => `[data-testid="settings-category-${id}"]`,
  changeSharing: '[data-testid="settings-change-sharing"]',
  createAccess: '[data-testid="settings-create-access"]',
  configurePins: '[data-testid="settings-configure-pins"]',
  scalar: (selector: string) => `[data-testid="backend-cfg-input-${selector}"]`,
  defaultView: '[data-testid="settings-default-view"]',
  palette: '[data-testid="accent-palette-toggle"]',
  bluePreset: '[data-testid="accent-preset-blue"]',
  hexInput: '[data-testid="accent-custom-hex-input"]',
}
