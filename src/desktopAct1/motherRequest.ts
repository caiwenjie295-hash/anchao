import { createContext } from 'react';

// One-shot UI request. The conversation still owns visibility and read receipts.
export const MotherRequest = createContext<{ consume: () => void } | null>(null);
