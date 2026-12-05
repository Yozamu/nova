import { create } from 'zustand';

/** Which drill the share dialog shows (null = closed). Steps can override the saved drill (editor). */
export const useShare = create<{ drillId: string | null }>(() => ({ drillId: null }));

export const openShare = (drillId: string) => useShare.setState({ drillId });
export const closeShare = () => useShare.setState({ drillId: null });
