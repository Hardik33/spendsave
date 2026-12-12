import { createContext, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext.jsx';

// Remembers a half-finished transaction while the user visits other pages
// The draft is { form, editingId }, or null when there is nothing to restore
const TransactionDraftContext = createContext(null);

export function TransactionDraftProvider({ children }) {
  const { user } = useAuth();
  const [draft, setDraft] = useState(null);

  // Don't leave one user's draft behind for the next person who logs in
  useEffect(() => {
    if (!user) setDraft(null);
  }, [user]);

  return (
    <TransactionDraftContext.Provider value={{ draft, setDraft }}>
      {children}
    </TransactionDraftContext.Provider>
  );
}

export function useTransactionDraft() {
  return useContext(TransactionDraftContext);
}
