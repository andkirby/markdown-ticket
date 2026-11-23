# Document metadata

Shared file metadata above the rendered document, used by both ticket-reader panes and Documents view. Runtime owner: `frontend/src/components/shared/DocumentMetadata.tsx`; timestamp control: `RelativeTimestamp.tsx`; styles: `relative-timestamp.css`.

## Contract

- Render one compact, right-aligned metadata block in normal flow above document content. It scrolls with its document; it is not another toolbar and cannot float over headings/tables.
- Display Updated by default when known; otherwise Created. Existing click-to-toggle behavior remains when both are available. Native fixed/table-cell mode remains non-interactive.
- Tooltip names the active meaning and full localized date/time: Updated at {date/time} or Created at {date/time}. Clicking between dates updates the label as well as the value. Native title uses the same wording.
- Dates belong to the exact displayed project/file. Ticket Main uses its own metadata; ticket subdocuments use their own file metadata, with no fallback to parent-ticket dates. Reference timestamps do not change when main changes ticket. Failed replacement retains the displayed file's metadata alongside its content.
- Repository dates reuse the project-qualified document index already used for document discovery/existence; do not fetch a separate tree per pane/document. Unknown metadata is omitted without blocking content. Never guess dates by parsing rendered frontmatter in the viewer, using current time or borrowing from the other pane; use the existing read metadata.
- Documents view retains its Updated/Syncing indicator in this same block. Existing density, theme, relative-time format and shared tooltip style remain.
- A document-source change resets the timestamp selection to the normal Updated/Created default, even when two files happen to share date values.

## Executable cases

The production reader styleguide matrix mounts DocumentMetadata in every sample body. Runtime verification: document_metadata_follows_displayed_source plus shared RelativeTimestamp, Documents viewer and project-index tests. This contract refines MDT-248 BR-1.15; metadata source ownership remains C8/Edge-8. Human acceptance is separate from automated verification.

## Single-pane reader path option (r22)

The single-pane main reader places a muted mono path and copy icon at the start of the row, with the timestamp at the end. The copy target follows the text width and truncates as space runs out. It has a 24px minimum hit area, an accessible name with the full path, keyboard focus, and copied feedback. Hover leaves the text and background unchanged and opens no copy tooltip. The date retains its own tooltip. Unknown dates keep the path. Split reader paths remain in their pinned toolbars, and the Documents workspace keeps its existing metadata presentation.
