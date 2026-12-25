import type { ReactElement } from "react";
import Select from "../../../shared/components/Select";
import { useCompetitors } from "../../competitors/hooks/useCompetitors";

type CompetitorFilterProps = {
  /** Empty for all competitors. */
  value: string;
  onChange: (competitorId: string) => void;
};

export default function CompetitorFilter({ value, onChange }: CompetitorFilterProps): ReactElement {
  const { competitors } = useCompetitors();
  return (
    <Select
      label="Competitor"
      value={value}
      onChange={onChange}
      options={[
        { value: "", label: "All competitors" },
        ...competitors.map(({ id, name }) => ({ value: id, label: name })),
      ]}
    />
  );
}
