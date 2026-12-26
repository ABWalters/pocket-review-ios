// Your GitHub login, read once per token. Empty until it is known.
import { useQuery } from "@tanstack/react-query";
import { useApp } from "../state/app.tsx";

export function useViewer(): string {
  const app = useApp();
  const { data } = useQuery({
    queryKey: ["viewer", app.session],
    queryFn: () => app.source.viewer(),
    staleTime: Infinity,
  });
  return data ?? "";
}
