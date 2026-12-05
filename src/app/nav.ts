import { create } from 'zustand';
import type { Search } from '../features/home/search';

/** Full-screen pages shown over the home screen. */
export type Screen = 'home' | 'menu' | 'history' | 'programs';

interface NavState {
  screen: Screen;
  /** Program open in the program editor ('new' for a new one). */
  programEditing: string | null;
  /** The home list is in "reorder" mode (drag handles shown, tap does not play). */
  reordering: boolean;
  intensityOpen: boolean;
  /** Search across all folders (null = not searching). */
  search: Search | null;
}

export const useNav = create<NavState>(() => ({
  screen: 'home',
  programEditing: null,
  reordering: false,
  intensityOpen: false,
  search: null,
}));

export const openScreen = (screen: Screen) => useNav.setState({ screen });
export const openProgramEditor = (id: string | null) => useNav.setState({ programEditing: id });
export const setReordering = (reordering: boolean) => useNav.setState({ reordering });
export const setSearch = (search: Search | null) => useNav.setState({ search });
export const setIntensityOpen = (intensityOpen: boolean) => useNav.setState({ intensityOpen });
