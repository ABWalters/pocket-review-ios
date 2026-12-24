// Says when what is on screen is being read again, or could not be.
import { Text } from "react-native";
import { describeError } from "../../github/source.ts";
import { type } from "../../ui/common.tsx";

export function Freshness({ loading, error }: { loading: boolean; error: unknown }) {
  if (!loading && !error) return null;
  return (
    <Text aria-live="polite" style={type.meta}>
      {loading ? "refreshing…" : `Could not refresh, showing the saved copy. ${describeError(error)}`}
    </Text>
  );
}
