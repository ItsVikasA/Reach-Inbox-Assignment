import { useEffect, useState } from 'react';
import { authApi } from '../services/authApi';
import type { User } from '../types';

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    authApi
      .me()
      .then(setUser)
      .catch(() => setError('Not authenticated'))
      .finally(() => setLoading(false));
  }, []);

  return { user, loading, error, setUser };
}
