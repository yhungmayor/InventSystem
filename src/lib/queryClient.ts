import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 2 * 60 * 1000,       // 2 min fresh
      gcTime: 10 * 60 * 1000,          // 10 min in memory
      retry: (failureCount, error) => {
        if (error instanceof Error && error.message.includes('JWT')) return false
        if (error instanceof Error && error.message.includes('permission')) return false
        return failureCount < 2
      },
      refetchOnWindowFocus: true,
    },
    mutations: { retry: false },
  },
})
