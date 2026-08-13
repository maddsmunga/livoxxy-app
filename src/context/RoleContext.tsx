import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';

export type Role = 'admin' | 'supervisor';

interface RoleContextValue {
  role: Role;
  setRole: (r: Role) => void;
  isAdmin: boolean;
  isSupervisor: boolean;
}

const RoleContext = createContext<RoleContextValue | null>(null);

const STORAGE_KEY = 'livoxxy-role';

export function RoleProvider({ children }: { children: ReactNode }) {
  const [role, setRoleState] = useState<Role>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'supervisor' ? 'supervisor' : 'admin';
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, role);
  }, [role]);

  const setRole = (r: Role) => setRoleState(r);

  return (
    <RoleContext.Provider value={{ role, setRole, isAdmin: role === 'admin', isSupervisor: role === 'supervisor' }}>
      {children}
    </RoleContext.Provider>
  );
}

export function useRole() {
  const ctx = useContext(RoleContext);
  if (!ctx) throw new Error('useRole must be used within RoleProvider');
  return ctx;
}
