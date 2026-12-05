import { create } from 'zustand';

export interface ShareTarget {
  kind: 'drill' | 'folder' | 'program';
  id: string;
}

/** What the share dialog shows (null = closed). */
export const useShare = create<{ target: ShareTarget | null }>(() => ({ target: null }));

export const openShare = (target: ShareTarget) => useShare.setState({ target });
export const closeShare = () => useShare.setState({ target: null });
