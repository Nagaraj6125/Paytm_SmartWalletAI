import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { profilesApi, profileStore } from "../services/api";
import type { UserSummary } from "../types/api";

interface AuthContextValue {
  user: UserSummary | null;
  isLoading: boolean;
  selectProfile: (profile: UserSummary) => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserSummary | null>(() => profileStore.getProfile());
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const queryClient = useQueryClient();

  const refreshUser = useCallback(async () => {
    const stored = profileStore.getProfile();
    if (!stored?.id) {
      setUser(null);
      setIsLoading(false);
      return;
    }
    try {
      const me = await profilesApi.me();
      setUser(me);
      profileStore.setProfile(me);
    } catch {
      profileStore.clear();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const selectProfile = useCallback(
    (profile: UserSummary) => {
      queryClient.clear();
      profileStore.setProfile(profile);
      setUser(profile);
      setIsLoading(false);
    },
    [queryClient]
  );

  const logout = useCallback(async () => {
    profileStore.clear();
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  return (
    <AuthContext.Provider value={{ user, isLoading, selectProfile, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
