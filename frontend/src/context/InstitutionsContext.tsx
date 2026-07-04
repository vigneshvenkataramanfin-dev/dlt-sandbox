import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { listInstitutions } from "../api/client";
import type { Account, InstitutionWithAccounts } from "../types";

interface AccountInfo extends Account {
  institutionName: string;
}

interface InstitutionsContextValue {
  institutions: InstitutionWithAccounts[];
  accountsById: Map<number, AccountInfo>;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

const InstitutionsContext = createContext<InstitutionsContextValue | null>(null);

export function InstitutionsProvider({ children }: { children: ReactNode }) {
  const [institutions, setInstitutions] = useState<InstitutionWithAccounts[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listInstitutions();
      setInstitutions(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load institutions");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const accountsById = useMemo(() => {
    const map = new Map<number, AccountInfo>();
    for (const institution of institutions) {
      for (const account of institution.accounts) {
        map.set(account.id, { ...account, institutionName: institution.name });
      }
    }
    return map;
  }, [institutions]);

  return (
    <InstitutionsContext.Provider value={{ institutions, accountsById, loading, error, refresh }}>
      {children}
    </InstitutionsContext.Provider>
  );
}

export function useInstitutions() {
  const ctx = useContext(InstitutionsContext);
  if (!ctx) throw new Error("useInstitutions must be used within an InstitutionsProvider");
  return ctx;
}

export function accountLabel(accountsById: Map<number, AccountInfo>, accountId: number): string {
  const account = accountsById.get(accountId);
  if (!account) return `Account #${accountId}`;
  return `${account.institutionName} — #${account.id} (${account.currency})`;
}
