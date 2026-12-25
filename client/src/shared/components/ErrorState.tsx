import type { ReactElement } from "react";
import { TriangleAlert } from "lucide-react";
import Button from "./Button";
import EmptyState from "./EmptyState";

type ErrorStateProps = {
  message: string;
  onRetry?: () => void;
};

export default function ErrorState({ message, onRetry }: ErrorStateProps): ReactElement {
  return (
    <EmptyState
      icon={TriangleAlert}
      title="Something went wrong"
      description={message}
      action={
        onRetry && (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Try again
          </Button>
        )
      }
    />
  );
}
