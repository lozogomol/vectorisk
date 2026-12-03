import { createContext, useState, useContext } from 'react';

// Roles: 'SUPER_ADMIN', 'ADMIN', 'USER'
const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [role, setRoleState] = useState(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('vectorisk_role') : null;
    return saved || 'ADMIN';
  });

  const setRole = (newRole) => {
    setRoleState(newRole);
    if (typeof window !== 'undefined') {
      if (newRole) {
        localStorage.setItem('vectorisk_role', newRole);
      } else {
        localStorage.removeItem('vectorisk_role');
      }
    }
  };

  // Permissions logic
  const canViewLogsAndBackups = role === 'SUPER_ADMIN';
  const canEditCreateDelete = role === 'ADMIN';

  return (
    <AuthContext.Provider value={{ role, setRole, canViewLogsAndBackups, canEditCreateDelete }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
