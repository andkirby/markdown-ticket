import type { ProjectSharingModeValue } from '@mdt/shared/models/Project'

export const sharingModeLabels: Record<ProjectSharingModeValue, string> = {
  'private': 'Private',
  'unlisted-readonly': 'Unlisted read-only',
  'public-readonly': 'Public read-only',
}
