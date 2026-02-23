'use client';

import { createContext, useContext, useState, useEffect } from 'react';

interface SidebarContextType {
  open: boolean;
  expanded: boolean;
  setOpen: (v: boolean) => void;
  toggleOpen: () => void;
  toggleExpanded: () => void;
}

const SidebarContext = createContext<SidebarContextType>({
  open: false,
  expanded: true,
  setOpen: () => {},
  toggleOpen: () => {},
  toggleExpanded: () => {},
});

export function SidebarProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem('sidebarExpanded');
    if (stored !== null) setExpanded(stored === 'true');
    // default is collapsed; only restore if user explicitly pinned it
  }, []);

  const toggleExpanded = () => {
    setExpanded(prev => {
      localStorage.setItem('sidebarExpanded', String(!prev));
      return !prev;
    });
  };

  const toggleOpen = () => setOpen(prev => !prev);

  return (
    <SidebarContext.Provider value={{ open, expanded, setOpen, toggleOpen, toggleExpanded }}>
      {children}
    </SidebarContext.Provider>
  );
}

export const useSidebar = () => useContext(SidebarContext);
