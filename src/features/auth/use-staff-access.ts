import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/auth-context";
import { getStaffAccess, NO_STAFF_ACCESS, type StaffAccess } from "./staff-access.functions";

/**
 * Which staff areas the signed-in account may open. Used only to show or hide
 * entry points such as "Manage cases"; each staff route re-checks on the
 * server in `beforeLoad`, and each staff operation re-checks again.
 */
export function useStaffAccess(): StaffAccess {
  const { user } = useAuth();
  const query = useQuery({
    // Not under ["auth"]: the shell invalidates that every 30 seconds.
    queryKey: ["staff-access", user?.id ?? null],
    queryFn: () => getStaffAccess(),
    enabled: !!user,
    staleTime: 5 * 60_000,
  });
  return query.data ?? NO_STAFF_ACCESS;
}
